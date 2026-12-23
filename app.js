(() => {
  'use strict';

  const C = window.CURRENCIES, PAISES = window.PAISES;
  // Monedas de todos los países de la lista: se suman al catálogo con nombre en español
  Object.keys(window.MONEDAS_EXTRA).forEach((k) => {
    if (!C[k]) C[k] = { name: window.MONEDAS_EXTRA[k][0], symbol: k, dec: window.MONEDAS_EXTRA[k][1] };
  });
  const $ = (id) => document.getElementById(id);
  const KEY = 'cuanto:v1', RKEY = 'cuanto:rates:v1';
  const STALE_MS = 30 * 60 * 1000;
  // Hay que pedir tasas si no hay, si son viejas o si las guardó una versión sin Pix ni dólar oficial
  const due = () => !R || Date.now() - R.fetchedAt > STALE_MS || !R.oficial || !R.pix;

  // ---------- almacenamiento ----------
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };

  // Sin lugares guardados, la app arranca preguntando "¿Dónde estás?"
  const defaults = () => ({ pv: 2, placeId: null, placeList: [], places: {}, manual: {}, src: null, amount: '' });
  const saved = load(KEY, {});
  const S = Object.assign(defaults(), saved);
  if (!Array.isArray(S.placeList)) S.placeList = [];
  if (!S.places) S.places = {};
  // Monedas que agregó la persona con "Otro lugar": se suman al catálogo
  if (!S.custom) S.custom = {};
  Object.keys(S.custom).forEach((k) => { if (!C[k]) C[k] = S.custom[k]; });
  S.placeList.forEach((p) => {
    if (!S.places[p.id]) S.places[p.id] = ['ARS', 'USD'].filter((c) => c !== p.local).map((code) => ({ code, on: true }));
    // Lugares guardados antes de que existiera la búsqueda: se les busca la bandera
    if (p.iso === undefined) {
      const main = { USD: 'us', EUR: 'eu', GBP: 'gb', AUD: 'au', CHF: 'ch' }[p.local];
      const m = PAISES.find((x) => x.name === p.name) || (main && { iso: main }) || PAISES.find((x) => x.cur === p.local);
      p.iso = m ? m.iso : null;
    }
  });
  if (!S.wallet) S.wallet = 'mercadopago';
  let R = load(RKEY, null); // { rates, sourceTime, fetchedAt, source, ars, arsTime, arsSource, pix, oficial }
  let online = navigator.onLine, refreshing = false, lastError = false;
  const persist = () => save(KEY, S);

  // ---------- utilidades ----------
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nf = (v, d) => v.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const place = () => S.placeList.find((p) => p.id === S.placeId) || S.placeList[0];
  // Banderas circulares de circle-flags (MIT), con versión fija; el service worker las guarda
  const FLAG_CDN = 'https://cdn.jsdelivr.net/npm/circle-flags@2.8.3/flags/';
  const CUR_ISO = { USD: 'us', EUR: 'eu', GBP: 'gb', AUD: 'au', CHF: 'ch', DKK: 'dk', ILS: 'il', XOF: 'sn', XAF: 'cm', XPF: 'pf', ANG: 'cw' };
  PAISES.forEach((p) => { if (!CUR_ISO[p.cur]) CUR_ISO[p.cur] = p.iso; });
  const isoFlag = (iso) => iso ? FLAG_CDN + iso + '.svg' : null;
  const flag = (code) => isoFlag(CUR_ISO[code]);
  const flagImg = (code, cls) => { const f = flag(code); return f ? '<img class="' + cls + '" src="' + f + '" alt="">' : ''; };
  const placeFlagUrl = (p) => p.iso ? isoFlag(p.iso) : (p.iso === null ? null : flag(p.local));
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Billeteras para pagar con Pix (datos de CriptoYa): nombre que se muestra
  const WALLETS = { mercadopago: 'Mercado Pago', fiwind: 'Fiwind', belopix: 'Belo', lemoncashpix: 'Lemon', ripiopix: 'Ripio',
    cocos: 'Cocos', prex: 'Prex', personalpay: 'Personal Pay', satoshitango: 'SatoshiTango', dolarapp: 'DolarApp',
    global66: 'Global66', wayni: 'Wayni', caipi: 'Caipi', decrypto: 'Decrypto', saldo: 'Saldo', astropay: 'AstroPay', pluscrypto: 'Plus' };
  const inBrazil = () => place().local === 'BRL';
  // En el conversor alcanza con la primera palabra (Real, Peso, Dólar): el código y la bandera dicen el resto
  const shortName = (name) => name.replace(/^Nuevo /, '').split(' ')[0].replace(/^./, (ch) => ch.toUpperCase());
  // Pesos por real pagando con Pix en la billetera elegida (null si no hay dato reciente)
  const pixRate = () => {
    const w = R && R.pix && R.pix[S.wallet];
    return w && w.ask > 0 ? w.ask : null;
  };
  const autoPerUsd = (code) => {
    if (code === 'USD') return 1;
    if (!R || !R.rates) return null;
    if (code === 'ARS') {
      // En Brasil, los pesos salen de pagar con tarjeta y saldar el resumen con dólares oficiales
      if (inBrazil() && R.oficial > 0) return R.oficial;
      if (R.ars > 0) return R.ars;
    }
    return R.rates[code] ?? null;
  };
  const manualFor = (code) => {
    const m = S.manual[code];
    if (!m) return null;
    if (m.until && m.until !== today()) { delete S.manual[code]; persist(); return null; }
    return m;
  };
  const perUsd = (code) => { const m = manualFor(code); return m ? m.perUsd : autoPerUsd(code); };

  const visible = () => {
    const p = place();
    return [p.local].concat(S.places[p.id].filter((i) => i.on && i.code !== p.local).map((i) => i.code));
  };

  const decFor = (code, v) => {
    const d = C[code] ? C[code].dec : 2;
    if (d === 0 && Math.abs(v) < 100) return 2;
    return d;
  };
  const fmtAmount = (code, v) => (v === 0 ? '0' : nf(v, decFor(code, v)));
  const fmtRate = (x) => {
    if (x >= 100) return x.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: x >= 1000 ? 0 : 1 });
    if (x >= 1) return nf(x, 2);
    return x.toLocaleString('es-AR', { maximumSignificantDigits: 3 });
  };
  const typedDisplay = (a) => {
    if (!a) return '0';
    const [i, d] = a.split(',');
    const int = (parseInt(i || '0', 10) || 0).toLocaleString('es-AR');
    return d !== undefined ? int + ',' + d : int;
  };
  const whenLabel = (ms) => {
    const d = new Date(ms), now = new Date();
    const hm = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
    const day = (x) => x.toDateString();
    if (day(d) === day(now)) return 'Hoy, ' + hm;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (day(d) === day(y)) return 'Ayer, ' + hm;
    return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '') + ', ' + hm;
  };
  const ago = (ms) => {
    const m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return 'recién';
    if (m < 60) return 'hace ' + m + ' min';
    const h = Math.round(m / 60);
    if (h < 48) return 'hace ' + h + ' h';
    return 'hace ' + Math.round(h / 24) + ' días';
  };
  let toastT;
  const toast = (msg) => { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); };

  // ---------- tasas ----------
  const withTimeout = (url, ms) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    return fetch(url, { signal: ctl.signal, cache: 'no-store' }).then((r) => { clearTimeout(t); if (!r.ok) throw new Error(r.status); return r.json(); });
  };
  const SOURCES = [
    { name: 'open.er-api.com', url: 'https://open.er-api.com/v6/latest/USD',
      parse: (j) => { if (j.result !== 'success') throw new Error('er'); return { rates: j.rates, time: j.time_last_update_unix * 1000 }; } },
    { name: 'currency-api', url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
      parse: (j) => fawaz(j) },
    { name: 'currency-api', url: 'https://latest.currency-api.pages.dev/v1/currencies/usd.json',
      parse: (j) => fawaz(j) }
  ];
  function fawaz(j) {
    const rates = {};
    Object.keys(j.usd || {}).forEach((k) => { rates[k.toUpperCase()] = j.usd[k]; });
    if (!rates.BRL) throw new Error('fz');
    return { rates, time: new Date(j.date + 'T12:00:00Z').getTime() };
  }

  async function refresh(manual) {
    if (refreshing) return;
    refreshing = true; render();
    let got = null, src = null;
    for (const s of SOURCES) {
      try { got = s.parse(await withTimeout(s.url, 8000)); src = s.name; break; } catch (e) { /* probar la siguiente */ }
    }
    // Peso argentino: dólar cripto (USDT) de CriptoYa, similar a lo que cobran las billeteras con Pix.
    // Respaldo: dólar cripto de dolarapi.com. Si ambos fallan, la tasa general.
    let ars = null, arsTime = null, arsSource = null, oficial = null;
    try {
      const j = await withTimeout('https://criptoya.com/api/dolar', 8000);
      const u = j && j.cripto && j.cripto.usdt;
      if (u && u.ask > 0) { ars = u.ask; arsTime = u.timestamp * 1000; arsSource = 'CriptoYa'; }
      // Dólar oficial (venta): para calcular cuánto sale pagar el resumen de la tarjeta con dólares
      if (j && j.oficial && (j.oficial.ask || j.oficial.price) > 0) oficial = j.oficial.ask || j.oficial.price;
    } catch (e) { /* probar respaldo */ }
    // Pix: pesos por real en cada billetera. Se descartan los datos de más de 3 días.
    let pix = null;
    try {
      const j = await withTimeout('https://criptoya.com/api/pix', 8000);
      const limit = Date.now() / 1000 - 3 * 86400;
      Object.keys(j || {}).forEach((k) => {
        const q = j[k] && j[k]['BRL-ARS'];
        if (q && q.ask > 0 && q.time > limit) { pix = pix || {}; pix[k] = { ask: q.ask, time: q.time * 1000 }; }
      });
    } catch (e) { /* sin Pix: los pesos usan el dólar cripto */ }
    if (!ars) {
      try {
        const list = await withTimeout('https://dolarapi.com/v1/dolares/cripto', 8000);
        if (list && list.venta > 0) { ars = list.venta; arsTime = Date.parse(list.fechaActualizacion); arsSource = 'dolarapi.com'; }
      } catch (e) { /* se usa la tasa general */ }
    }

    if (got) {
      const keep = !ars && R && typeof R.ars === 'number';
      R = { rates: got.rates, sourceTime: got.time, fetchedAt: Date.now(), source: src,
        ars: ars || (keep ? R.ars : null), arsTime: ars ? arsTime : (keep ? R.arsTime : null), arsSource: ars ? arsSource : (keep ? R.arsSource : null),
        pix: pix || (R && R.pix) || null, oficial: oficial || (R && R.oficial) || null };
      save(RKEY, R);
      lastError = false;
      if (manual) toast('Tasas actualizadas');
    } else {
      lastError = true;
      if (manual) toast(R ? 'Sin conexión: seguís con las tasas guardadas' : 'No se pudieron cargar las tasas');
    }
    refreshing = false;
    render();
  }

  // ---------- conversor ----------
  function current() {
    const vis = visible();
    if (!S.src || !vis.includes(S.src)) S.src = vis[0];
    return { vis, src: S.src };
  }

  // Cada monto se achica lo justo para entrar: así la tasa de al lado se lee completa
  function fitAmounts() {
    document.querySelectorAll('#rows .amount').forEach((el) => {
      el.style.fontSize = '';
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth && size > 15) { size -= 1; el.style.fontSize = size + 'px'; }
    });
  }
  window.addEventListener('resize', () => fitAmounts());

  function renderRows() {
    $('resetBtn').hidden = !S.amount;
    const { vis, src } = current();
    const n = parseFloat((S.amount || '0').replace(',', '.')) || 0;
    const ps = perUsd(src);
    const usd = ps ? n / ps : null;
    const data = vis.map((code) => {
      const c = C[code] || { name: code, symbol: code, dec: 2 };
      const active = code === src;
      const p = perUsd(code);
      const manual = !!manualFor(code);
      let amount, sub, extra = '';
      if (active) {
        amount = typedDisplay(S.amount);
        sub = '';
      } else if (usd === null || !p) {
        amount = '—'; sub = '<span>sin tasa todavía</span>';
      } else {
        const v = usd * p;
        amount = fmtAmount(code, v);
        const x = p / ps;
        const pa = perUsd('ARS');
        if (code === 'USD' && vis.includes('ARS') && src !== 'ARS' && pa) {
          // El dólar siempre se muestra contra los pesos
          sub = '<span>1 USD = ' + fmtRate(pa) + ' ARS</span>';
        } else {
          sub = '<span>' + (x >= 1 ? '1 ' + src + ' = ' + fmtRate(x) + ' ' + code : '1 ' + code + ' = ' + fmtRate(1 / x) + ' ' + src) + '</span>';
        }
        // Pesos con Pix en la billetera elegida: se calcula desde el monto en reales
        if (code === 'ARS' && inBrazil() && pixRate() && perUsd('BRL')) {
          extra = '<span class="card-alt">Pix $ ' + fmtAmount('ARS', usd * perUsd('BRL') * pixRate()) + '</span>';
        }
      }
      return {
        code, active,
        cls: 'row' + (active ? ' active' : ''),
        label: c.name + ': ' + c.symbol + ' ' + amount + (active ? '. Estás escribiendo en esta moneda' : '. Tocá para escribir en esta moneda'),
        sub: (manual ? '<span class="tag-manual">manual</span>' : '') + sub,
        right: '<span class="amount' + (active && !S.amount ? ' empty' : '') + '">' + c.symbol + ' ' + amount + (active ? '<span class="caret"></span>' : '') + '</span>' +
          extra,
        chip: '<span class="chip">' + code + flagImg(code, 'flag') + '</span>',
        name: shortName(c.name)
      };
    });
    // Si las filas son las mismas, solo se cambian los textos: las banderas no se vuelven a cargar
    const box = $('rows');
    const key = vis.join(',');
    if (box.dataset.key === key && box.children.length === data.length) {
      data.forEach((d, i) => {
        const row = box.children[i];
        if (row.className !== d.cls) row.className = d.cls;
        const btn = row.querySelector('.row-main');
        btn.setAttribute('aria-pressed', d.active); btn.setAttribute('aria-label', d.label);
        const subEl = row.querySelector('.sub'), rightEl = row.querySelector('.right');
        if (subEl.innerHTML !== d.sub) subEl.innerHTML = d.sub;
        if (rightEl.innerHTML !== d.right) rightEl.innerHTML = d.right;
      });
      fitAmounts();
      return;
    }
    box.dataset.key = key;
    box.innerHTML = data.map((d) =>
      '<div class="' + d.cls + '">' +
        '<button class="row-main" data-code="' + d.code + '" aria-pressed="' + d.active + '" aria-label="' + d.label + '"></button>' +
        '<span class="row-body">' + d.chip +
        '<span class="mid"><span class="name">' + d.name + '</span><span class="sub">' + d.sub + '</span></span>' +
        '<span class="right">' + d.right + '</span></span></div>'
    ).join('');
    fitAmounts();
  }

  function renderHeader() {
    const p = place();
    $('placeName').textContent = p.name;
    const f = placeFlagUrl(p);
    $('placeFlag').hidden = !f;
    if (f && $('placeFlag').getAttribute('src') !== f) $('placeFlag').src = f;

    const st = $('status'), dot = $('statusDot');
    const nManual = Object.keys(S.manual).filter((k) => manualFor(k)).length;
    $('statusManual').hidden = !nManual;
    $('statusManual').textContent = nManual + (nManual === 1 ? ' manual' : ' manuales');
    const off = !online || lastError;
    st.classList.toggle('off', !!(off && R));
    dot.className = 'dot' + (refreshing && !R ? ' load' : off ? ' off' : '');
    let txt;
    if (!R) txt = refreshing ? 'Cargando tasas…' : 'Sin tasas: tocá para reintentar';
    else if (off) txt = 'Sin conexión · tasas de ' + whenLabel(R.sourceTime).toLowerCase();
    else txt = refreshing ? 'Actualizando tasas…' : 'Tasas de ' + whenLabel(R.sourceTime).toLowerCase();
    $('statusText').textContent = txt;
  }

  function press(k) {
    let a = S.amount || '';
    if (k === 'clear') a = '';
    else if (k === 'del') a = a.slice(0, -1);
    else if (k === ',') { if (!a.includes(',')) a = (a || '0') + ','; }
    else {
      const d = a.split(',')[1];
      if (d !== undefined && d.length >= 2) return;
      if (a.replace(',', '').length >= 12) return;
      a = (a === '0' ? '' : a) + k;
    }
    S.amount = a; persist(); renderRows();
  }

  // Pasa un monto ya convertido al formato del teclado ("8,08"), sin decimales vacíos
  const toInput = (code, v) => {
    if (!(v > 0)) return '';
    let s = v.toFixed(Math.min(decFor(code, v), 2));
    s = s.replace(/\.0+$/, '');
    return s.replace('.', ',');
  };

  // Tocar otra moneda la vuelve la de origen y conserva el monto, convertido
  $('rows').addEventListener('click', (e) => {
    const b = e.target.closest('.row-main');
    if (!b) return;
    const to = b.dataset.code, { src } = current();
    if (to === src) return;
    const n = parseFloat((S.amount || '0').replace(',', '.')) || 0;
    const ps = perUsd(src), pt = perUsd(to);
    S.amount = n && ps && pt ? toInput(to, n / ps * pt) : '';
    S.src = to; persist(); renderRows();
  });

  $('resetBtn').addEventListener('click', () => { press('clear'); haptic(); });

  // Vibración corta al volver a cero (solo donde el navegador lo permite, como Android)
  const haptic = () => { if (navigator.vibrate) navigator.vibrate(15); };

  let holdT = null, held = false;
  $('keypad').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.k !== 'del') return;
    held = false;
    holdT = setTimeout(() => { held = true; press('clear'); haptic(); }, 550);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => $('keypad').addEventListener(ev, () => clearTimeout(holdT)));
  $('keypad').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.k === 'del' && held) { held = false; return; }
    press(b.dataset.k);
  });
  $('keypad').addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('keydown', (e) => {
    if (view !== 'conv' || !$('sheet').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === ',' || e.key === '.') press(',');
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Escape' || e.key === 'Delete') press('clear');
    else return;
    e.preventDefault();
  });

  // ---------- vista tasas ----------
  function rateCodes() {
    const set = [];
    const add = (c) => { if (c !== 'USD' && !set.includes(c)) set.push(c); };
    visible().forEach(add);
    Object.keys(S.manual).forEach((c) => { if (manualFor(c)) add(c); });
    return set;
  }

  function renderTasas() {
    const off = !online || lastError;
    $('statusCard').classList.toggle('off', !!(off && R));
    $('cardDot').className = 'dot' + (off ? ' off' : '');
    $('cardState').textContent = refreshing ? 'Actualizando…' : off ? 'Sin conexión' : 'En línea';
    $('cardWhen').textContent = R ? whenLabel(R.sourceTime) : 'Sin datos';
    $('cardDetail').textContent = R ? 'Fecha de las tasas · consultadas ' + ago(R.fetchedAt) + ' · fuente: ' + R.source + (R.arsSource ? ' y ' + R.arsSource + ' (peso argentino)' : '') : 'Todavía no se cargaron tasas.';
    $('cardNote').textContent = off && R ? 'Usando las últimas tasas guardadas. Se actualizan solas cuando vuelva la conexión.' : 'Las fuentes publican tasas una o varias veces por día. Sin conexión se usan las últimas guardadas.';
    const btn = $('refreshBtn');
    btn.disabled = refreshing; btn.classList.toggle('spin', refreshing);

    renderWallets();
    $('rateList').innerHTML = rateCodes().map((code) => {
      const c = C[code] || { name: code };
      const m = manualFor(code);
      const a = autoPerUsd(code);
      const v = perUsd(code);
      const state = m
        ? '<span class="tag-manual">manual' + (m.until ? ' · hoy' : '') + '</span>' + (a ? '<span class="auto">auto: ' + fmtRate(a) + '</span>' : '')
        : 'Automática' + (code === 'ARS' ? (inBrazil() && R && R.oficial > 0 ? ' · tarjeta, dólar oficial' : (R && R.ars > 0 ? ' · dólar cripto' : '')) : '');
      return '<button class="rate-row" data-code="' + code + '"><span class="chip">' + code + flagImg(code, 'flag') + '</span>' +
        '<span class="mid"><span class="name">' + c.name + '</span><span class="state">' + state + '</span></span>' +
        '<span class="val">' + (v ? fmtRate(v) : '—') + '</span></button>';
    }).join('');
  }

  // Billetera para Pix: solo las que tienen cotización reciente, más la elegida
  function renderWallets() {
    const ids = Object.keys(WALLETS).filter((k) => (R && R.pix && R.pix[k]) || k === S.wallet)
      .sort((x, y) => WALLETS[x].localeCompare(WALLETS[y], 'es'));
    const sel = $('walletSel');
    const html = ids.map((k) => '<option value="' + k + '"' + (k === S.wallet ? ' selected' : '') + '>' + WALLETS[k] + '</option>').join('');
    if (sel.innerHTML !== html) sel.innerHTML = html;
  }
  $('walletSel').addEventListener('change', (e) => { S.wallet = e.target.value; persist(); render(); });

  $('refreshBtn').addEventListener('click', () => refresh(true));
  $('status').addEventListener('click', () => { if (!R && !refreshing) refresh(true); });
  $('rateList').addEventListener('click', (e) => {
    const b = e.target.closest('.rate-row'); if (!b) return;
    const code = b.dataset.code, loc = place().local;
    if (code !== loc) openSheet(loc, code);
    else openSheet(code, visible().find((c) => c !== code && c !== 'USD') || 'USD');
  });
  $('resetAll').addEventListener('click', () => {
    if (!Object.keys(S.manual).length) { toast('Ya están todas en automático'); return; }
    S.manual = {}; persist(); render(); toast('Todas las tasas volvieron a automático');
  });

  // ---------- hoja: tasa manual (simple) ----------
  // "1 FROM = x TO". Se guarda como manual la moneda que no es USD (si ambas no lo son, la de destino).
  const sh = { from: null, to: null };
  const target = () => (sh.to === 'USD' ? sh.from : sh.to);
  const parseNum = (v) => {
    v = String(v).trim().replace(/\s/g, '');
    if (v.includes(',')) return parseFloat(v.replace(/\./g, '').replace(',', '.'));
    if (/^\d{1,3}(\.\d{3})+$/.test(v)) return parseFloat(v.replace(/\./g, ''));
    return parseFloat(v);
  };
  const curLbl = (code) => flagImg(code, '') + '<b>' + code + '</b>';

  function openSheet(from, to) {
    sh.from = from; sh.to = to;
    const cur = perUsd(to) && perUsd(from) ? perUsd(to) / perUsd(from) : null;
    $('rateInput').value = cur ? fmtRate(cur).replace(/\./g, '') : '';
    $('fromLbl').innerHTML = curLbl(from);
    $('toLbl').innerHTML = curLbl(to);
    updateSheet();
    $('sheet').hidden = false; syncLock();
    setTimeout(() => { $('rateInput').focus(); $('rateInput').select(); }, 250);
  }
  function updateSheet() {
    const af = autoPerUsd(sh.from), at = autoPerUsd(sh.to);
    const auto = af && at ? at / af : null;
    $('autoRate').textContent = auto ? 'Automática: ' + fmtRate(auto) : 'Sin tasa automática';
    const x = parseNum($('rateInput').value);
    if (auto && x > 0) {
      const d = (x / auto - 1) * 100;
      $('diff').textContent = Math.abs(d) < 0.05 ? 'igual a la automática' : (d >= 0 ? '+' : '') + nf(d, 1) + ' %';
    } else $('diff').textContent = '';
    $('autoRateBtn').hidden = !manualFor(target());
  }
  // Mientras haya una hoja abierta, el contenido de atrás no se mueve
  const syncLock = () => document.documentElement.classList.toggle('sheet-open', !$('sheet').hidden);
  const closeSheet = (id) => { $(id).hidden = true; syncLock(); };
  $('rateInput').addEventListener('input', updateSheet);
  $('rateInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('useRate').click(); });
  $('useRate').addEventListener('click', () => {
    const x = parseNum($('rateInput').value);
    if (!(x > 0)) { toast('Escribí un valor mayor a 0'); $('rateInput').focus(); return; }
    const t = target();
    const pf = perUsd(sh.from), pt = perUsd(sh.to);
    let val;
    if (t === sh.to) { if (!pf) { toast('Falta la tasa de ' + sh.from); return; } val = x * pf; }
    else { if (!pt) { toast('Falta la tasa de ' + sh.to); return; } val = pt / x; }
    S.manual[t] = { perUsd: val, until: null };
    persist(); closeSheet('sheet'); render();
    toast('Tasa guardada: 1 ' + sh.from + ' = ' + fmtRate(x) + ' ' + sh.to);
  });
  $('autoRateBtn').addEventListener('click', () => {
    delete S.manual[target()]; persist(); closeSheet('sheet'); render(); toast('Volvió a la tasa automática');
  });

  document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', () => closeSheet(el.closest('.sheet-wrap').id)));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('sheet').hidden) closeSheet('sheet');
  });

  // ---------- vista monedas ----------
  function renderMonedas() {
    const p = place();
    const canRemove = S.placeList.length > 1;
    $('editPlaces').textContent = editPlaces ? 'Listo' : 'Editar';
    $('editPlaces').setAttribute('aria-pressed', String(editPlaces));
    $('places').classList.toggle('editing', editPlaces);
    const PLUS = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    const MINUS = '<span class="minus" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg></span>';
    $('places').innerHTML = S.placeList.map((x) => {
      const pic = editPlaces && canRemove ? MINUS : (placeFlagUrl(x) ? '<img src="' + placeFlagUrl(x) + '" alt="">' : '<b class="code">' + x.local + '</b>');
      return '<button class="place' + (x.id === p.id ? ' sel' : '') + '" ' + (editPlaces ? '' : 'role="radio" aria-checked="' + (x.id === p.id) + '" ') + 'data-id="' + x.id + '"' +
        (editPlaces ? ' aria-label="Quitar ' + x.name + '"' + (canRemove ? '' : ' disabled') : '') + '>' + pic + '<span>' + x.name + '</span></button>';
    }).join('') + '<button class="place add" id="addPlace"><span class="plus">' + PLUS + '</span><span>Agregar</span></button>';
    $('placesNote').innerHTML = editPlaces
      ? (canRemove ? 'Tocá <span class="neg">–</span> para quitar un lugar.' : 'Tiene que quedar al menos un lugar.')
      : 'La moneda local queda primera y lista para escribir. Cada lugar recuerda su propia lista.';
    $('visibleTitle').textContent = 'Monedas en ' + p.name;
    const items = S.places[p.id].filter((i) => i.code !== p.local);
    const handle = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="color: var(--handle)" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
    $('editCurs').textContent = editCurs ? 'Listo' : 'Editar';
    $('editCurs').setAttribute('aria-pressed', String(editCurs));
    $('curList').classList.toggle('editing', editCurs);
    $('cursNote').innerHTML = editCurs
      ? 'Arrastrá ⠿ para ordenar. Tocá <span class="neg">–</span> para quitarla de la lista de ' + p.name + '.'
      : 'Apagá las que no quieras ver ahora. Con Editar las ordenás o las quitás.';
    const slot = editCurs ? '<span class="handle" aria-hidden="true"></span>' : '';
    const addRows = adding
      ? '<div class="cur-row add-search">' + slot + '<span class="chip ic"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></span>' +
        '<input id="search" type="search" placeholder="Nombre o código" autocomplete="off" aria-label="Buscar moneda para agregar"><button class="link-btn" id="closeAdd">Cerrar</button></div><div id="results"></div>'
      : '<button class="cur-row add-cur" id="addCur">' + slot + '<span class="chip ic plus">' + PLUS + '</span><span class="mid"><span class="name">Agregar moneda</span></span></button>';
    $('curList').innerHTML =
      '<div class="cur-row local">' + (editCurs ? '<span class="handle" aria-hidden="true"></span>' : '') + '<span class="chip">' + p.local + flagImg(p.local, 'flag') + '</span><span class="mid"><span class="name">' + C[p.local].name + '</span><span class="local-note">Moneda local · de origen</span></span>' +
      '<span class="lock"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Fija"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span></div>' +
      items.map((i) =>
        '<div class="cur-row' + (i.on || editCurs ? '' : ' off') + '" data-code="' + i.code + '">' +
        (editCurs ? '<button class="handle" aria-label="Mover ' + C[i.code].name + ' (usá las flechas)">' + handle + '</button>' : '') +
        '<span class="chip">' + i.code + flagImg(i.code, 'flag') + '</span>' +
        '<span class="mid"><span class="name">' + C[i.code].name + '</span></span>' +
        (editCurs
          ? '<button class="remove" aria-label="Quitar ' + C[i.code].name + '">' + MINUS + '</button>'
          : '<button class="switch" role="switch" aria-checked="' + i.on + '" aria-label="Mostrar ' + C[i.code].name + '"><span></span></button>') +
        '</div>'
      ).join('') + addRows;
    renderResults();
  }

  function renderResults() {
    if (!adding) return;
    const raw = $('search').value.trim(), q = norm(raw);
    const p = place();
    if (!q) { $('results').innerHTML = ''; return; }
    const hl = (t) => { const i = norm(t).indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
    const have = new Set([p.local].concat(S.places[p.id].map((i) => i.code)));
    const hits = Object.keys(C).filter((code) => !have.has(code) && (!R || !R.rates || R.rates[code] || code === 'USD') &&
      (norm(code).includes(q) || norm(C[code].name).includes(q))).slice(0, 8);
    $('results').innerHTML = hits.length
      ? hits.map((code) => '<button class="cur-row result" data-code="' + code + '">' + (editCurs ? '<span class="handle" aria-hidden="true"></span>' : '') + '<span class="chip">' + code + '</span><span class="mid"><span class="name">' + hl(C[code].name) + '</span></span><span class="add-txt">Agregar</span></button>').join('')
      : '<div class="cur-row result muted">No hay más monedas con ese nombre</div>';
  }

  let editPlaces = false, editCurs = false, adding = false;
  $('editPlaces').addEventListener('click', () => { editPlaces = !editPlaces; renderMonedas(); });
  $('editCurs').addEventListener('click', () => { editCurs = !editCurs; adding = false; renderMonedas(); });
  $('places').addEventListener('click', (e) => {
    if (e.target.closest('#addPlace')) { navInApp = true; location.hash = '#lugar'; return; }
    const b = e.target.closest('.place'); if (!b || b.disabled) return;
    if (editPlaces) {
      if (S.placeList.length <= 1) { toast('Tiene que quedar al menos un lugar'); return; }
      const gone = S.placeList.find((x) => x.id === b.dataset.id);
      S.placeList = S.placeList.filter((x) => x.id !== b.dataset.id);
      delete S.places[b.dataset.id];
      if (S.placeId === b.dataset.id) { S.placeId = S.placeList[0].id; S.src = null; S.amount = ''; }
      persist(); render(); toast(gone.name + ' quitado');
      return;
    }
    S.placeId = b.dataset.id; S.src = place().local; S.amount = ''; persist(); render();
  });
  $('curList').addEventListener('click', (e) => {
    if (e.target.closest('#addCur')) { adding = true; renderMonedas(); $('search').focus(); return; }
    if (e.target.closest('#closeAdd')) { adding = false; renderMonedas(); return; }
    const add = e.target.closest('.result[data-code]');
    if (add) {
      S.places[S.placeId].push({ code: add.dataset.code, on: true });
      adding = false; persist(); render();
      toast(C[add.dataset.code].name + ' agregada');
      return;
    }
    const rm = e.target.closest('.remove');
    if (rm) {
      const code = rm.closest('.cur-row').dataset.code;
      S.places[S.placeId] = S.places[S.placeId].filter((i) => i.code !== code);
      persist(); render(); toast(C[code].name + ' quitada de ' + place().name);
      return;
    }
    const sw = e.target.closest('.switch'); if (!sw) return;
    const code = sw.closest('.cur-row').dataset.code;
    const it = S.places[S.placeId].find((i) => i.code === code);
    it.on = !it.on; persist(); render();
  });
  $('curList').addEventListener('input', (e) => { if (e.target.id === 'search') renderResults(); });
  $('curList').addEventListener('keydown', (e) => { if (e.target.id === 'search' && e.key === 'Escape') { adding = false; renderMonedas(); } });

  // reordenar: arrastrar desde la manija, o flechas con el teclado
  const moveItem = (code, delta) => {
    const list = S.places[S.placeId];
    const i = list.findIndex((x) => x.code === code), j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return false;
    const [it] = list.splice(i, 1); list.splice(j, 0, it);
    return true;
  };
  $('curList').addEventListener('keydown', (e) => {
    const h = e.target.closest('.handle'); if (!h || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const code = h.closest('.cur-row').dataset.code;
    if (moveItem(code, e.key === 'ArrowUp' ? -1 : 1)) { persist(); render(); document.querySelector('.cur-row[data-code="' + code + '"] .handle').focus(); }
  });
  let drag = null;
  $('curList').addEventListener('pointerdown', (e) => {
    const h = e.target.closest('button.handle'); if (!h) return;
    const row = h.closest('.cur-row');
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    drag = { row, code: row.dataset.code, y0: e.clientY, h: row.offsetHeight, moved: 0 };
    row.classList.add('dragging');
  });
  $('curList').addEventListener('pointermove', (e) => {
    if (!drag) return;
    let dy = e.clientY - drag.y0;
    const steps = Math.trunc(dy / drag.h) - drag.moved;
    if (steps) {
      const dir = Math.sign(steps);
      for (let k = 0; k < Math.abs(steps); k++) {
        if (!moveItem(drag.code, dir)) break;
        const rows = drag.row;
        if (dir > 0 && rows.nextElementSibling) rows.parentNode.insertBefore(rows.nextElementSibling, rows);
        else if (dir < 0 && rows.previousElementSibling && !rows.previousElementSibling.classList.contains('local')) rows.parentNode.insertBefore(rows, rows.previousElementSibling);
        drag.moved += dir;
      }
    }
    dy = e.clientY - drag.y0 - drag.moved * drag.h;
    drag.row.style.transform = 'translateY(' + dy + 'px)';
  });
  const endDrag = () => {
    if (!drag) return;
    drag.row.style.transform = ''; drag.row.classList.remove('dragging');
    drag = null; persist(); render();
  };
  $('curList').addEventListener('pointerup', endDrag);
  $('curList').addEventListener('pointercancel', endDrag);

  // ---------- elegir lugar: primer uso y "Agregar lugar" ----------
  // El nombre de la marca en la vista de bienvenida es el mismo dibujo que el del conversor
  $('lugarWord').outerHTML = document.querySelector('#view-conv .word').outerHTML.replace('class="word"', 'class="word" id="lugarWord"');
  const PRESETS = ['br', 'uy', 'cl', 'py'];
  // El teléfono sabe su zona horaria sin pedir permiso: sirve para sugerir el primer atajo
  const TZ_ISO = (() => {
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* sin zona horaria */ }
    if (/^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Maceio|Araguaina|Santarem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Noronha|Eirunepe)$/.test(tz)) return 'br';
    if (tz === 'America/Montevideo') return 'uy';
    if (tz === 'America/Santiago' || tz === 'America/Punta_Arenas') return 'cl';
    if (tz === 'America/Asuncion') return 'py';
    return null;
  })();
  const byIso = (iso) => PAISES.find((p) => p.iso === iso);
  let lugarMode = 'inicio', pending = null;

  function lev(s, t) {
    const d = Array.from({ length: t.length + 1 }, (_, i) => i);
    for (let i = 1; i <= s.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= t.length; j++) {
        const tmp = d[j];
        d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (s[i - 1] === t[j - 1] ? 0 : 1));
        prev = tmp;
      }
    }
    return d[t.length];
  }
  // Encuentra aunque falten tildes, esté a medias o tenga un error de tipeo
  function searchCountries(q) {
    const used = new Set(S.placeList.map((p) => p.iso).filter(Boolean));
    const hits = [];
    PAISES.forEach((p) => {
      if (used.has(p.iso)) return;
      const n = norm(p.name);
      let s = 0;
      if (n.startsWith(q)) s = 100;
      else if (n.split(/[\s-]+/).some((w) => w.startsWith(q))) s = 85;
      else if (p.alias.some((x) => x.startsWith(q) || x.split(' ').some((w) => w.startsWith(q)))) s = 75;
      else if (q.length >= 3 && n.includes(q)) s = 60;
      else if (q.length === 3 && norm(p.cur) === q) s = 55;
      else if (q.length >= 3 && p.alias.some((x) => x.includes(q))) s = 50;
      else if ((q.length >= 4 && lev(q, n.slice(0, q.length)) <= 1) || (q.length >= 5 && p.alias.some((x) => lev(q, x.slice(0, q.length)) <= 1))) s = 30;
      if (s) hits.push({ p, s });
    });
    return hits.sort((x, y) => y.s - x.s || x.p.name.localeCompare(y.p.name, 'es')).slice(0, 8).map((h) => h.p);
  }
  const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function highlight(name, q) {
    const i = norm(name).indexOf(q);
    if (i < 0 || !q) return esc(name);
    return esc(name.slice(0, i)) + '<mark>' + esc(name.slice(i, i + q.length)) + '</mark>' + esc(name.slice(i + q.length));
  }
  const curLine = (code) => (C[code] ? C[code].name : code) + ' · ' + code;

  function renderLugar() {
    const inicio = lugarMode === 'inicio';
    $('lugarBack').hidden = inicio && !pending; $('lugarBrand').hidden = !inicio || !!pending;
    $('lugarTitle').textContent = inicio ? '¿Dónde estás?' : 'Agregar lugar';
    $('lugarSub').hidden = !inicio;
    $('lugarPick').hidden = !!pending; $('lugarRate').hidden = !pending;
    if (pending) return;
    const used = new Set(S.placeList.map((p) => p.iso));
    let presets = PRESETS.filter((iso) => !used.has(iso));
    if (TZ_ISO && presets.includes(TZ_ISO)) presets = [TZ_ISO].concat(presets.filter((x) => x !== TZ_ISO));
    $('presets').classList.toggle('chips', !inicio);
    $('presets').innerHTML = presets.map((iso) => {
      const p = byIso(iso), sug = inicio && iso === TZ_ISO;
      return '<button class="preset' + (sug ? ' sug' : '') + '" data-iso="' + iso + '">' +
        (sug ? '<span class="badge">Por tu hora</span>' : '') +
        '<img src="' + isoFlag(iso) + '" alt="">' +
        '<span class="pn"><b>' + p.name + '</b>' + (inicio ? '<span>' + curLine(p.cur) + '</span>' : '') + '</span></button>';
    }).join('');
    renderPlaceResults();
  }
  function renderPlaceResults() {
    const raw = $('placeSearch').value.trim(), q = norm(raw);
    $('presets').hidden = !!q;
    if (!q) { $('placeResults').hidden = true; $('notFound').hidden = true; return; }
    const hits = searchCountries(q);
    $('placeResults').hidden = !hits.length; $('notFound').hidden = !!hits.length;
    if (hits.length) {
      $('placeResults').innerHTML = hits.map((p) =>
        '<button class="pick-row result-row" data-iso="' + p.iso + '"><img src="' + isoFlag(p.iso) + '" alt="">' +
        '<span class="rn"><b>' + highlight(p.name, q) + '</b><span>' + (C[p.cur] ? C[p.cur].name : p.cur) + '</span></span><b class="rc">' + p.cur + '</b></button>'
      ).join('');
    } else {
      $('nfText').textContent = 'No encontramos “' + raw + '”.';
      $('nfTitle').textContent = 'Agregar “' + raw + '” a mano';
      $('nfSave').textContent = lugarMode === 'inicio' ? 'Empezar' : 'Agregar';
    }
  }
  // Agrega el lugar y abre el conversor en su moneda
  function addPlace(name, code, iso, rate) {
    let id = 'P' + (iso || code).toUpperCase(), n = 2;
    while (S.placeList.some((p) => p.id === id)) id = 'P' + (iso || code).toUpperCase() + (n++);
    S.placeList.push({ id, name, local: code, iso: iso || null });
    S.places[id] = ['ARS', 'USD'].filter((c) => c !== code).map((c) => ({ code: c, on: true }));
    if (rate > 0) S.manual[code] = { perUsd: rate, until: null };
    const first = lugarMode === 'inicio';
    S.placeId = id; S.src = code; S.amount = '';
    persist(); pending = null; $('placeSearch').value = '';
    navInApp = false;
    history.replaceState(null, '', location.pathname + location.search); route();
    if (!first) toast(name + ' agregado');
  }
  function choose(p) {
    // Sin tasas todavía (primer uso sin conexión): se agrega igual y la tasa llega después
    if (!R || !R.rates || autoPerUsd(p.cur)) { addPlace(p.name, p.cur, p.iso); return; }
    pending = p;
    $('lrFlag').src = isoFlag(p.iso); $('lrName').textContent = p.name; $('lrCur').textContent = curLine(p.cur);
    $('lrCode').textContent = p.cur; $('lrRate').value = '';
    $('lrSave').textContent = lugarMode === 'inicio' ? 'Empezar' : 'Agregar';
    renderLugar(); window.scrollTo(0, 0);
    setTimeout(() => $('lrRate').focus(), 60);
  }
  $('presets').addEventListener('click', (e) => { const b = e.target.closest('.preset'); if (b) choose(byIso(b.dataset.iso)); });
  $('placeResults').addEventListener('click', (e) => { const b = e.target.closest('.result-row'); if (b) choose(byIso(b.dataset.iso)); });
  $('placeSearch').addEventListener('input', renderPlaceResults);
  $('lrSave').addEventListener('click', () => {
    const x = parseNum($('lrRate').value);
    if (!(x > 0)) { toast('Escribí cuánto vale 1 USD en ' + pending.cur); $('lrRate').focus(); return; }
    addPlace(pending.name, pending.cur, pending.iso, x);
  });
  $('lrRate').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('lrSave').click(); });
  // No lo encontramos: nombre como lo escribió, moneda opcional y tasa
  $('nfSave').addEventListener('click', () => {
    const name = $('placeSearch').value.trim().replace(/^./, (ch) => ch.toUpperCase());
    const curName = $('nfCur').value.trim();
    const x = parseNum($('nfRate').value);
    if (!(x > 0)) { toast('Escribí cuánto vale 1 USD allá'); $('nfRate').focus(); return; }
    const base = norm(curName || name).toUpperCase().replace(/[^A-Z]/g, '').padEnd(3, 'X').slice(0, 3);
    let code = base, n = 1;
    while (C[code]) code = base.slice(0, 2) + (n++);
    S.custom[code] = { name: curName ? curName.replace(/^./, (ch) => ch.toUpperCase()) : 'Moneda de ' + name, symbol: code, dec: 2 };
    C[code] = S.custom[code];
    $('nfCur').value = ''; $('nfRate').value = '';
    addPlace(name, code, null, x);
  });
  $('nfRate').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('nfSave').click(); });
  // Volver: desde la tasa manual vuelve a la búsqueda; si no, a Ajustes
  $('lugarBack').addEventListener('click', (e) => {
    if (pending) { e.preventDefault(); e.stopPropagation(); pending = null; renderLugar(); return; }
    $('placeSearch').value = '';
  });

  // ---------- navegación ----------
  let view = 'conv', navInApp = false;
  const VIEWS = { '': 'conv', '#ajustes': 'ajustes', '#tasas': 'ajustes', '#monedas': 'ajustes', '#lugar': 'lugar' };
  function route() {
    view = VIEWS[location.hash] || 'conv';
    // Sin lugares todavía: primero hay que elegir dónde estás
    if (!S.placeList.length) { view = 'lugar'; lugarMode = 'inicio'; }
    else if (view === 'lugar' && lugarMode === 'inicio') { lugarMode = 'agregar'; pending = null; }
    if (view !== 'lugar') pending = null;
    editPlaces = false; editCurs = false; adding = false;
    ['conv', 'ajustes', 'lugar'].forEach((v) => { $('view-' + v).hidden = v !== view; });
    $('sheet').hidden = true; syncLock();
    window.scrollTo(0, 0);
    render();
    if (location.hash === '#tasas') $('secTasas').scrollIntoView();
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    e.preventDefault();
    const h = a.getAttribute('href');
    if (h === '#' || a.classList.contains('back')) {
      if (navInApp && history.length > 1) { navInApp = false; history.back(); }
      else history.replaceState(null, '', location.pathname + location.search), route();
    } else {
      navInApp = true; location.hash = h;
    }
  });
  window.addEventListener('hashchange', route);

  try { localStorage.removeItem('cuanto:theme'); } catch (e) { /* sin almacenamiento */ }

  // ---------- render general ----------
  function render() {
    if (view === 'lugar') renderLugar();
    else if (view === 'conv') { renderHeader(); renderRows(); }
    else { renderMonedas(); renderTasas(); }
  }

  window.addEventListener('online', () => { online = true; refresh(false); });
  window.addEventListener('offline', () => { online = false; render(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (due()) refresh(false); else render(); }
  });
  setInterval(() => { if (document.visibilityState === 'visible') render(); }, 60000);

  route();
  if (due()) refresh(false);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    // Si llega una versión nueva de la app, recargar una vez para no mezclar archivos viejos y nuevos.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloaded) { reloaded = true; location.reload(); }
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then((reg) => { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); }); })
      .catch(() => {});
  }
})();
