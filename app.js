(() => {
  'use strict';

  const C = window.CURRENCIES, FLAGS = window.FLAGS, PLACES = window.PLACES;
  const $ = (id) => document.getElementById(id);
  const KEY = 'cuanto:v1', RKEY = 'cuanto:rates:v1';
  const STALE_MS = 30 * 60 * 1000;

  // ---------- almacenamiento ----------
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };

  const defaults = () => {
    const places = {};
    PLACES.forEach((p) => { places[p.id] = p.list.map((code) => ({ code, on: true })); });
    return { placeId: 'BR', places, manual: {}, src: null, amount: '' };
  };
  const S = Object.assign(defaults(), load(KEY, {}));
  PLACES.forEach((p) => { if (!S.places[p.id]) S.places[p.id] = p.list.map((code) => ({ code, on: true })); });
  let R = load(RKEY, null); // { rates, sourceTime, fetchedAt, source, ars, arsTime, arsSource }
  let online = navigator.onLine, refreshing = false, lastError = false;
  const persist = () => save(KEY, S);

  // ---------- utilidades ----------
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nf = (v, d) => v.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const place = () => PLACES.find((p) => p.id === S.placeId) || PLACES[0];
  const flag = (code) => FLAGS.includes(code) ? 'flags/' + code + '.svg' : null;
  const flagImg = (code, cls) => { const f = flag(code); return f ? '<img class="' + cls + '" src="' + f + '" alt="">' : ''; };
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const autoPerUsd = (code) => {
    if (code === 'USD') return 1;
    if (!R || !R.rates) return null;
    if (code === 'ARS' && R.ars > 0) return R.ars;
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
    if (x >= 100) return nf(x, x >= 1000 ? 0 : 1);
    if (x >= 1) return nf(x, 2);
    return x.toLocaleString('es-AR', { maximumSignificantDigits: 3 });
  };
  const compact = (v) => {
    if (v >= 1e9) return '≈ ' + nf(v / 1e9, 1) + ' mil millones';
    if (v >= 1e6) return '≈ ' + nf(v / 1e6, v >= 1e8 ? 0 : 1) + ' millones';
    if (v >= 1000) return '≈ ' + nf(v / 1000, v >= 100000 ? 0 : 1) + ' mil';
    return '';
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
    let ars = null, arsTime = null, arsSource = null;
    try {
      const j = await withTimeout('https://criptoya.com/api/dolar', 8000);
      const u = j && j.cripto && j.cripto.usdt;
      if (u && u.ask > 0) { ars = u.ask; arsTime = u.timestamp * 1000; arsSource = 'CriptoYa'; }
    } catch (e) { /* probar respaldo */ }
    if (!ars) {
      try {
        const list = await withTimeout('https://dolarapi.com/v1/dolares/cripto', 8000);
        if (list && list.venta > 0) { ars = list.venta; arsTime = Date.parse(list.fechaActualizacion); arsSource = 'dolarapi.com'; }
      } catch (e) { /* se usa la tasa general */ }
    }

    if (got) {
      const keep = !ars && R && typeof R.ars === 'number';
      R = { rates: got.rates, sourceTime: got.time, fetchedAt: Date.now(), source: src,
        ars: ars || (keep ? R.ars : null), arsTime: ars ? arsTime : (keep ? R.arsTime : null), arsSource: ars ? arsSource : (keep ? R.arsSource : null) };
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

  function renderRows() {
    const { vis, src } = current();
    const n = parseFloat((S.amount || '0').replace(',', '.')) || 0;
    const ps = perUsd(src);
    const usd = ps ? n / ps : null;
    $('rows').innerHTML = vis.map((code) => {
      const c = C[code] || { name: code, symbol: code, dec: 2 };
      const active = code === src;
      const p = perUsd(code);
      const manual = !!manualFor(code);
      let amount, compactTxt, sub;
      if (active) {
        amount = typedDisplay(S.amount);
        compactTxt = S.amount ? 'precio que ves' : 'escribí el precio';
        sub = 'tocá para volver a 0';
      } else if (usd === null || !p) {
        amount = '—'; compactTxt = ''; sub = 'sin tasa todavía';
      } else {
        const v = usd * p;
        amount = fmtAmount(code, v);
        compactTxt = compact(v);
        const x = p / ps;
        sub = x >= 1 ? '1 ' + src + ' = ' + fmtRate(x) + ' ' + code : '1 ' + code + ' = ' + fmtRate(1 / x) + ' ' + src;
      }
      const long = (c.symbol + amount).length > 12;
      return '<button class="row' + (active ? ' active' : '') + (long ? ' long' : '') + '" data-code="' + code + '" aria-pressed="' + active + '" aria-label="' + c.name + ': ' + c.symbol + ' ' + amount + (active ? '. Tocá para volver a cero' : '. Tocá para escribir en esta moneda') + '">' +
        '<span class="chip">' + code + flagImg(code, 'flag') + '</span>' +
        '<span class="mid"><span class="name">' + c.name + '</span><span class="sub">' + (manual ? '<span class="tag-manual">manual</span>' : '') + '<span>' + sub + '</span></span></span>' +
        '<span class="right"><span class="amount' + (active && !S.amount ? ' empty' : '') + '">' + c.symbol + ' ' + amount + (active ? '<span class="caret"></span>' : '') + '</span>' +
        '<span class="compact">' + compactTxt + '</span></span></button>';
    }).join('');
  }

  function renderHeader() {
    const p = place();
    $('placeName').textContent = p.name;
    const f = flag(p.local);
    $('placeFlag').hidden = !f;
    if (f) $('placeFlag').src = f;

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
    else txt = 'Tasas de ' + whenLabel(R.sourceTime).toLowerCase() + ' · ' + (refreshing ? 'actualizando…' : ago(R.fetchedAt));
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

  $('rows').addEventListener('click', (e) => {
    const b = e.target.closest('.row');
    if (!b) return;
    S.src = b.dataset.code; S.amount = ''; persist(); renderRows();
  });

  let holdT = null, held = false;
  $('keypad').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.k !== 'del') return;
    held = false;
    holdT = setTimeout(() => { held = true; press('clear'); if (navigator.vibrate) navigator.vibrate(15); }, 550);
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
    if (view !== 'conv' || !$('sheet').hidden || !$('picker').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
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

    $('rateList').innerHTML = rateCodes().map((code) => {
      const c = C[code] || { name: code };
      const m = manualFor(code);
      const a = autoPerUsd(code);
      const v = perUsd(code);
      const state = m
        ? '<span class="tag-manual">manual' + (m.until ? ' · hoy' : '') + '</span>' + (a ? '<span class="auto">auto: ' + fmtRate(a) + '</span>' : '')
        : 'Automática' + (code === 'ARS' && R && R.ars > 0 ? ' · dólar cripto' : '');
      return '<button class="rate-row" data-code="' + code + '"><span class="chip">' + code + flagImg(code, 'flag') + '</span>' +
        '<span class="mid"><span class="name">' + c.name + '</span><span class="state">' + state + '</span></span>' +
        '<span class="val">' + (v ? fmtRate(v) : '—') + '</span></button>';
    }).join('');
  }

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

  // ---------- hoja: tasa del comercio ----------
  const sh = { from: null, to: null, dur: 'keep' };
  const pickBtn = (code) => flagImg(code, '') + ' ' + code + ' <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const target = () => (sh.to === 'USD' ? sh.from : sh.to);
  const parseNum = (s) => {
    s = String(s).trim().replace(/\s/g, '');
    if (s.includes(',')) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, ''));
    return parseFloat(s);
  };

  function openSheet(from, to) {
    sh.from = from; sh.to = to;
    const m = manualFor(target());
    sh.dur = m && m.until ? 'today' : 'keep';
    const cur = perUsd(to) && perUsd(from) ? perUsd(to) / perUsd(from) : null;
    $('rateInput').value = cur ? fmtRate(cur).replace(/\./g, '') : '';
    updateSheet();
    $('sheet').hidden = false;
    setTimeout(() => { $('rateInput').focus(); $('rateInput').select(); }, 250);
  }
  function updateSheet() {
    $('pickFrom').innerHTML = pickBtn(sh.from);
    $('pickTo').innerHTML = pickBtn(sh.to);
    $('pickFrom').setAttribute('aria-label', 'Moneda de origen: ' + sh.from);
    $('pickTo').setAttribute('aria-label', 'Moneda de destino: ' + sh.to);
    const af = autoPerUsd(sh.from), at = autoPerUsd(sh.to);
    const auto = af && at ? at / af : null;
    $('autoRate').textContent = auto ? 'Automática: 1 ' + sh.from + ' = ' + fmtRate(auto) + ' ' + sh.to : 'Sin tasa automática';
    const x = parseNum($('rateInput').value);
    if (auto && x > 0) {
      const d = (x / auto - 1) * 100;
      $('diff').textContent = (d >= 0 ? '+' : '') + nf(d, 1) + ' %';
    } else $('diff').textContent = '';
    document.querySelectorAll('#duration button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.d === sh.dur)));
    $('autoRateBtn').hidden = !manualFor(target());
  }
  const closeSheet = (id) => { $(id).hidden = true; };
  $('rateInput').addEventListener('input', updateSheet);
  $('duration').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sh.dur = b.dataset.d; updateSheet(); } });
  $('useRate').addEventListener('click', () => {
    const x = parseNum($('rateInput').value);
    if (!(x > 0)) { toast('Escribí un valor mayor a 0'); $('rateInput').focus(); return; }
    const t = target();
    const pf = perUsd(sh.from), pt = perUsd(sh.to);
    let val;
    if (t === sh.to) { if (!pf) { toast('Falta la tasa de ' + sh.from); return; } val = x * pf; }
    else { if (!pt) { toast('Falta la tasa de ' + sh.to); return; } val = pt / x; }
    S.manual[t] = { perUsd: val, until: sh.dur === 'today' ? today() : null };
    persist(); closeSheet('sheet'); render();
    toast('Tasa manual guardada para ' + t);
  });
  $('autoRateBtn').addEventListener('click', () => {
    delete S.manual[target()]; persist(); closeSheet('sheet'); render(); toast('Volvió a la tasa automática');
  });

  // selector de moneda dentro de la hoja
  let pickWhich = null;
  const pickChoices = () => { const l = visible().slice(); if (!l.includes('USD')) l.push('USD'); return l; };
  function openPicker(which) {
    pickWhich = which;
    $('pickerList').innerHTML = pickChoices().map((code) =>
      '<button class="pick-row" data-code="' + code + '">' + (flag(code) ? flagImg(code, '') : '<span class="ph"></span>') + '<b>' + code + '</b><span>' + (C[code] ? C[code].name : code) + '</span></button>'
    ).join('');
    $('picker').hidden = false;
  }
  $('pickFrom').addEventListener('click', () => openPicker('from'));
  $('pickTo').addEventListener('click', () => openPicker('to'));
  $('pickerList').addEventListener('click', (e) => {
    const b = e.target.closest('.pick-row'); if (!b) return;
    const code = b.dataset.code;
    if (pickWhich === 'from') { if (code === sh.to) sh.to = sh.from; sh.from = code; }
    else { if (code === sh.from) sh.from = sh.to; sh.to = code; }
    const cur = perUsd(sh.to) && perUsd(sh.from) ? perUsd(sh.to) / perUsd(sh.from) : null;
    $('rateInput').value = cur ? fmtRate(cur).replace(/\./g, '') : '';
    closeSheet('picker'); updateSheet();
  });
  document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', () => closeSheet(el.closest('.sheet-wrap').id)));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('picker').hidden) closeSheet('picker');
    else if (!$('sheet').hidden) closeSheet('sheet');
  });

  // ---------- vista monedas ----------
  function renderMonedas() {
    const p = place();
    $('places').innerHTML = PLACES.map((x) =>
      '<button class="place" role="radio" aria-checked="' + (x.id === p.id) + '" data-id="' + x.id + '">' + (flag(x.local) ? flagImg(x.local, '') : '<b>' + x.local + '</b>') + '<span>' + x.name + '</span></button>'
    ).join('');
    $('visibleTitle').textContent = 'Visibles en ' + p.name;
    const items = S.places[p.id].filter((i) => i.code !== p.local);
    const handle = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="color: var(--handle)" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
    $('curList').innerHTML =
      '<div class="cur-row local"><span class="handle" aria-hidden="true"></span><span class="chip">' + p.local + flagImg(p.local, 'flag') + '</span><span class="mid"><span class="name">' + C[p.local].name + '</span><span class="local-note">Moneda local · de origen</span></span>' +
      '<span class="lock"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Fija"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span></div>' +
      items.map((i) =>
        '<div class="cur-row' + (i.on ? '' : ' off') + '" data-code="' + i.code + '">' +
        '<button class="handle" aria-label="Mover ' + C[i.code].name + ' (usá las flechas)">' + handle + '</button>' +
        '<span class="chip">' + i.code + flagImg(i.code, 'flag') + '</span>' +
        '<span class="mid"><span class="name">' + C[i.code].name + '</span></span>' +
        '<button class="switch" role="switch" aria-checked="' + i.on + '" aria-label="Mostrar ' + C[i.code].name + '"><span></span></button></div>'
      ).join('');
    renderResults();
  }

  function renderResults() {
    const q = norm($('search').value.trim());
    const p = place();
    if (!q) { $('results').innerHTML = ''; return; }
    const have = new Set([p.local].concat(S.places[p.id].map((i) => i.code)));
    const hits = Object.keys(C).filter((code) => !have.has(code) && (!R || !R.rates || R.rates[code] || code === 'USD') &&
      (norm(code).includes(q) || norm(C[code].name).includes(q))).slice(0, 8);
    $('results').innerHTML = hits.length
      ? hits.map((code) => '<button class="result" data-code="' + code + '"><b>' + code + '</b><span>' + C[code].name + '</span><span class="plus" aria-hidden="true">+</span></button>').join('')
      : '<div class="result muted">No hay más monedas con ese nombre</div>';
  }

  $('places').addEventListener('click', (e) => {
    const b = e.target.closest('.place'); if (!b) return;
    S.placeId = b.dataset.id; S.src = place().local; S.amount = ''; persist(); render();
  });
  $('curList').addEventListener('click', (e) => {
    const sw = e.target.closest('.switch'); if (!sw) return;
    const code = sw.closest('.cur-row').dataset.code;
    const it = S.places[S.placeId].find((i) => i.code === code);
    it.on = !it.on; persist(); render();
  });
  $('search').addEventListener('input', renderResults);
  $('results').addEventListener('click', (e) => {
    const b = e.target.closest('.result[data-code]'); if (!b) return;
    S.places[S.placeId].push({ code: b.dataset.code, on: true });
    $('search').value = ''; persist(); render();
    toast(C[b.dataset.code].name + ' agregado');
  });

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

  // ---------- navegación ----------
  let view = 'conv', navInApp = false;
  const VIEWS = { '': 'conv', '#tasas': 'tasas', '#monedas': 'monedas' };
  function route() {
    view = VIEWS[location.hash] || 'conv';
    ['conv', 'tasas', 'monedas'].forEach((v) => { $('view-' + v).hidden = v !== view; });
    $('sheet').hidden = true; $('picker').hidden = true;
    window.scrollTo(0, 0);
    render();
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

  // ---------- modo oscuro ----------
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    $('themeBtn').setAttribute('aria-label', t === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'dark' ? '#0E110E' : '#F2F3EE');
  }
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  $('themeBtn').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    try { localStorage.setItem('cuanto:theme', t); } catch (e) { /* sin almacenamiento */ }
  });
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!localStorage.getItem('cuanto:theme')) applyTheme(e.matches ? 'dark' : 'light');
    });
  } catch (e) { /* navegador viejo */ }

  // ---------- render general ----------
  function render() {
    if (view === 'conv') { renderHeader(); renderRows(); }
    else if (view === 'tasas') renderTasas();
    else renderMonedas();
  }

  window.addEventListener('online', () => { online = true; refresh(false); });
  window.addEventListener('offline', () => { online = false; render(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (!R || Date.now() - R.fetchedAt > STALE_MS) refresh(false); else render(); }
  });
  setInterval(() => { if (document.visibilityState === 'visible') render(); }, 60000);

  route();
  if (!R || Date.now() - R.fetchedAt > STALE_MS) refresh(false);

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
