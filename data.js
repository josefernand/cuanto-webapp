// Catálogo de monedas: nombre en español, símbolo y decimales a mostrar.
window.CURRENCIES = {
  BRL: { name: 'Real brasileño', symbol: 'R$', dec: 2 },
  ARS: { name: 'Peso argentino', symbol: '$', dec: 0 },
  USD: { name: 'Dólar estadounidense', symbol: 'US$', dec: 2 },
  PYG: { name: 'Guaraní paraguayo', symbol: '₲', dec: 0 },
  UYU: { name: 'Peso uruguayo', symbol: '$U', dec: 0 },
  EUR: { name: 'Euro', symbol: '€', dec: 2 },
  CLP: { name: 'Peso chileno', symbol: 'CLP$', dec: 0 },
  BOB: { name: 'Boliviano', symbol: 'Bs', dec: 2 },
  PEN: { name: 'Sol peruano', symbol: 'S/', dec: 2 },
  COP: { name: 'Peso colombiano', symbol: 'COL$', dec: 0 },
  MXN: { name: 'Peso mexicano', symbol: 'MX$', dec: 2 },
  GBP: { name: 'Libra esterlina', symbol: '£', dec: 2 },
  CHF: { name: 'Franco suizo', symbol: 'CHF', dec: 2 },
  CAD: { name: 'Dólar canadiense', symbol: 'CA$', dec: 2 },
  AUD: { name: 'Dólar australiano', symbol: 'AU$', dec: 2 },
  NZD: { name: 'Dólar neozelandés', symbol: 'NZ$', dec: 2 },
  JPY: { name: 'Yen japonés', symbol: '¥', dec: 0 },
  CNY: { name: 'Yuan chino', symbol: 'CN¥', dec: 2 },
  KRW: { name: 'Won surcoreano', symbol: '₩', dec: 0 },
  INR: { name: 'Rupia india', symbol: '₹', dec: 0 },
  THB: { name: 'Baht tailandés', symbol: '฿', dec: 0 },
  IDR: { name: 'Rupia indonesia', symbol: 'Rp', dec: 0 },
  VND: { name: 'Dong vietnamita', symbol: '₫', dec: 0 },
  ILS: { name: 'Nuevo séquel israelí', symbol: '₪', dec: 2 },
  TRY: { name: 'Lira turca', symbol: '₺', dec: 2 },
  ZAR: { name: 'Rand sudafricano', symbol: 'R', dec: 2 },
  MAD: { name: 'Dírham marroquí', symbol: 'MAD', dec: 2 },
  EGP: { name: 'Libra egipcia', symbol: 'E£', dec: 2 },
  AED: { name: 'Dírham de EAU', symbol: 'AED', dec: 2 },
  SEK: { name: 'Corona sueca', symbol: 'kr', dec: 2 },
  NOK: { name: 'Corona noruega', symbol: 'kr', dec: 2 },
  DKK: { name: 'Corona danesa', symbol: 'kr', dec: 2 },
  PLN: { name: 'Esloti polaco', symbol: 'zł', dec: 2 },
  CZK: { name: 'Corona checa', symbol: 'Kč', dec: 0 },
  HUF: { name: 'Forinto húngaro', symbol: 'Ft', dec: 0 },
  CRC: { name: 'Colón costarricense', symbol: '₡', dec: 0 },
  DOP: { name: 'Peso dominicano', symbol: 'RD$', dec: 0 },
  GTQ: { name: 'Quetzal guatemalteco', symbol: 'Q', dec: 2 },
  VES: { name: 'Bolívar venezolano', symbol: 'Bs.', dec: 2 },
  CUP: { name: 'Peso cubano', symbol: '$MN', dec: 0 }
};

// Banderas disponibles (archivo en flags/<código>.svg)
window.FLAGS = ['BRL', 'ARS', 'USD', 'PYG', 'EUR', 'UYU'];

// Lugares predefinidos: moneda local + lista inicial
window.PLACES = [
  { id: 'BR', name: 'Brasil', local: 'BRL', list: ['ARS', 'USD'] },
  { id: 'PY', name: 'Paraguay', local: 'PYG', list: ['ARS', 'USD', 'BRL'] },
  { id: 'AR', name: 'Argentina', local: 'ARS', list: ['USD', 'BRL', 'PYG'] },
  { id: 'UY', name: 'Uruguay', local: 'UYU', list: ['ARS', 'USD', 'BRL'] },
  { id: 'US', name: 'EE. UU.', local: 'USD', list: ['ARS', 'BRL'] },
  { id: 'EU', name: 'Europa', local: 'EUR', list: ['ARS', 'USD'] }
];

// Nombre del lugar para cada moneda (al agregar un lugar)
window.PLACE_NAMES = {
  BRL: 'Brasil', PYG: 'Paraguay', ARS: 'Argentina', UYU: 'Uruguay', USD: 'EE. UU.', EUR: 'Europa',
  CLP: 'Chile', BOB: 'Bolivia', PEN: 'Perú', COP: 'Colombia', MXN: 'México', GBP: 'Reino Unido',
  CHF: 'Suiza', CAD: 'Canadá', AUD: 'Australia', NZD: 'Nueva Zelanda', JPY: 'Japón', CNY: 'China',
  KRW: 'Corea del Sur', INR: 'India', THB: 'Tailandia', IDR: 'Indonesia', VND: 'Vietnam', ILS: 'Israel',
  TRY: 'Turquía', ZAR: 'Sudáfrica', MAD: 'Marruecos', EGP: 'Egipto', AED: 'Emiratos', SEK: 'Suecia',
  NOK: 'Noruega', DKK: 'Dinamarca', PLN: 'Polonia', CZK: 'Chequia', HUF: 'Hungría', CRC: 'Costa Rica',
  DOP: 'Rep. Dominicana', GTQ: 'Guatemala', VES: 'Venezuela', CUP: 'Cuba'
};
