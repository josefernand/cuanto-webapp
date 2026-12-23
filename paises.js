// Países para buscar: código ISO (bandera), nombre en español, moneda y nombres alternativos.
// Formato de cada línea: iso|Nombre|MONEDA|alias;alias
window.PAISES = `
ar|Argentina|ARS|
br|Brasil|BRL|brazil;brasilia
uy|Uruguay|UYU|
cl|Chile|CLP|
py|Paraguay|PYG|
bo|Bolivia|BOB|
pe|Perú|PEN|peru
co|Colombia|COP|
ec|Ecuador|USD|galapagos
ve|Venezuela|VES|
mx|México|MXN|mexico;cancun
cr|Costa Rica|CRC|
pa|Panamá|USD|panama
do|República Dominicana|DOP|rep dominicana;punta cana;santo domingo
cu|Cuba|CUP|
gt|Guatemala|GTQ|
hn|Honduras|HNL|
sv|El Salvador|USD|salvador
ni|Nicaragua|NIO|
bz|Belice|BZD|belize
jm|Jamaica|JMD|
ht|Haití|HTG|haiti
pr|Puerto Rico|USD|
bs|Bahamas|BSD|
bb|Barbados|BBD|
tt|Trinidad y Tobago|TTD|trinidad;tobago
aw|Aruba|AWG|
cw|Curazao|ANG|curacao
gy|Guyana|GYD|
sr|Surinam|SRD|suriname
gf|Guayana Francesa|EUR|
gp|Guadalupe|EUR|guadeloupe
mq|Martinica|EUR|martinique
ky|Islas Caimán|KYD|caiman;cayman
us|Estados Unidos|USD|ee uu;eeuu;usa;eua;miami;nueva york;new york;orlando;las vegas;california;florida;hawaii
ca|Canadá|CAD|canada
es|España|EUR|spain;madrid;barcelona
it|Italia|EUR|italy;roma
fr|Francia|EUR|france;paris
de|Alemania|EUR|germany;berlin
pt|Portugal|EUR|lisboa
nl|Países Bajos|EUR|holanda;netherlands;amsterdam
be|Bélgica|EUR|belgica
at|Austria|EUR|viena
ie|Irlanda|EUR|ireland;dublin
gr|Grecia|EUR|greece;atenas
fi|Finlandia|EUR|finland
lu|Luxemburgo|EUR|
mt|Malta|EUR|
cy|Chipre|EUR|cyprus
ee|Estonia|EUR|
lv|Letonia|EUR|latvia
lt|Lituania|EUR|lithuania
sk|Eslovaquia|EUR|slovakia
si|Eslovenia|EUR|slovenia
hr|Croacia|EUR|croatia
mc|Mónaco|EUR|monaco
ad|Andorra|EUR|
sm|San Marino|EUR|
va|Ciudad del Vaticano|EUR|vaticano
me|Montenegro|EUR|
xk|Kosovo|EUR|
eu|Europa|EUR|union europea;zona euro
gb|Reino Unido|GBP|inglaterra;londres;london;uk;escocia;gales;gran bretaña
ch|Suiza|CHF|switzerland;zurich;ginebra
li|Liechtenstein|CHF|
se|Suecia|SEK|sweden;estocolmo
no|Noruega|NOK|norway;oslo
dk|Dinamarca|DKK|denmark;copenhague
is|Islandia|ISK|iceland
pl|Polonia|PLN|poland;varsovia
cz|Chequia|CZK|republica checa;praga;czech
hu|Hungría|HUF|hungria;budapest
ro|Rumania|RON|rumania;romania
bg|Bulgaria|BGN|
rs|Serbia|RSD|
ba|Bosnia y Herzegovina|BAM|bosnia
mk|Macedonia del Norte|MKD|macedonia
al|Albania|ALL|
md|Moldavia|MDL|moldova
ua|Ucrania|UAH|ukraine
by|Bielorrusia|BYN|belarus
ru|Rusia|RUB|russia;moscu
ge|Georgia|GEL|
am|Armenia|AMD|
az|Azerbaiyán|AZN|azerbaiyan
tr|Turquía|TRY|turquia;turkey;estambul
il|Israel|ILS|tel aviv;jerusalen
ps|Palestina|ILS|
jo|Jordania|JOD|jordan;petra
lb|Líbano|LBP|libano
sy|Siria|SYP|
iq|Irak|IQD|iraq
ir|Irán|IRR|iran
sa|Arabia Saudita|SAR|arabia saudi
ae|Emiratos Árabes Unidos|AED|emiratos;dubai;abu dabi
qa|Catar|QAR|qatar;doha
kw|Kuwait|KWD|
bh|Baréin|BHD|bahrein;bahrain
om|Omán|OMR|oman
ye|Yemen|YER|
eg|Egipto|EGP|egypt;el cairo
ma|Marruecos|MAD|morocco;marrakech
dz|Argelia|DZD|algeria
tn|Túnez|TND|tunez;tunisia
ly|Libia|LYD|
sd|Sudán|SDG|sudan
et|Etiopía|ETB|etiopia
ke|Kenia|KES|kenya
tz|Tanzania|TZS|zanzibar
ug|Uganda|UGX|
rw|Ruanda|RWF|rwanda
za|Sudáfrica|ZAR|sudafrica;south africa;ciudad del cabo
na|Namibia|NAD|
bw|Botsuana|BWP|botswana
zw|Zimbabue|USD|zimbabwe
zm|Zambia|ZMW|
mz|Mozambique|MZN|
mg|Madagascar|MGA|
mu|Mauricio|MUR|mauritius
sc|Seychelles|SCR|
ng|Nigeria|NGN|
gh|Ghana|GHS|
sn|Senegal|XOF|
ci|Costa de Marfil|XOF|
cm|Camerún|XAF|camerun
ao|Angola|AOA|
cv|Cabo Verde|CVE|
in|India|INR|
pk|Pakistán|PKR|pakistan
bd|Bangladés|BDT|bangladesh
lk|Sri Lanka|LKR|
np|Nepal|NPR|
mv|Maldivas|MVR|maldives
cn|China|CNY|pekin;shanghai
hk|Hong Kong|HKD|
mo|Macao|MOP|macau
tw|Taiwán|TWD|taiwan
jp|Japón|JPY|japon;japan;tokio;tokyo
kr|Corea del Sur|KRW|corea;seul;korea
mn|Mongolia|MNT|
th|Tailandia|THB|thailand;bangkok;phuket
vn|Vietnam|VND|viet nam;hanoi
kh|Camboya|KHR|cambodia
la|Laos|LAK|
mm|Birmania|MMK|myanmar
my|Malasia|MYR|malaysia;kuala lumpur
sg|Singapur|SGD|singapore
id|Indonesia|IDR|bali;yakarta
ph|Filipinas|PHP|philippines;manila
kz|Kazajistán|KZT|kazajstan
uz|Uzbekistán|UZS|uzbekistan
au|Australia|AUD|sidney;sydney;melbourne
nz|Nueva Zelanda|NZD|new zealand
fj|Fiyi|FJD|fiji
pf|Polinesia Francesa|XPF|tahiti;bora bora
`.trim().split('\n').map((l) => { const [iso, name, cur, alias] = l.split('|'); return { iso, name, cur, alias: alias ? alias.split(';') : [] }; });

// Monedas que no están en el catálogo principal: nombre en español y decimales
window.MONEDAS_EXTRA = {
  VES: ['Bolívar', 2], HNL: ['Lempira', 2], BZD: ['Dólar beliceño', 2], JMD: ['Dólar jamaiquino', 0], HTG: ['Gourde', 0],
  BSD: ['Dólar bahameño', 2], BBD: ['Dólar de Barbados', 2], TTD: ['Dólar de Trinidad y Tobago', 2], AWG: ['Florín arubeño', 2],
  ANG: ['Florín antillano', 2], GYD: ['Dólar guyanés', 0], SRD: ['Dólar surinamés', 2], KYD: ['Dólar de las Islas Caimán', 2],
  ISK: ['Corona islandesa', 0], RON: ['Leu rumano', 2], BGN: ['Lev búlgaro', 2], RSD: ['Dinar serbio', 0], BAM: ['Marco bosnio', 2],
  MKD: ['Denar macedonio', 0], ALL: ['Lek albanés', 0], MDL: ['Leu moldavo', 2], UAH: ['Grivna', 2], BYN: ['Rublo bielorruso', 2],
  RUB: ['Rublo ruso', 0], GEL: ['Lari', 2], AMD: ['Dram armenio', 0], AZN: ['Manat azerí', 2], JOD: ['Dinar jordano', 2],
  LBP: ['Libra libanesa', 0], SYP: ['Libra siria', 0], IQD: ['Dinar iraquí', 0], IRR: ['Rial iraní', 0], SAR: ['Riyal saudí', 2],
  QAR: ['Riyal catarí', 2], KWD: ['Dinar kuwaití', 2], BHD: ['Dinar bareiní', 2], OMR: ['Rial omaní', 2], YER: ['Rial yemení', 0],
  DZD: ['Dinar argelino', 0], TND: ['Dinar tunecino', 2], LYD: ['Dinar libio', 2], SDG: ['Libra sudanesa', 0], ETB: ['Birr etíope', 2],
  KES: ['Chelín keniano', 0], TZS: ['Chelín tanzano', 0], UGX: ['Chelín ugandés', 0], RWF: ['Franco ruandés', 0], NAD: ['Dólar namibio', 2],
  BWP: ['Pula', 2], ZMW: ['Kwacha zambiano', 2], MZN: ['Metical', 2], MGA: ['Ariary', 0], MUR: ['Rupia mauriciana', 0],
  SCR: ['Rupia de Seychelles', 2], NGN: ['Naira', 0], GHS: ['Cedi', 2], XOF: ['Franco CFA de África Occidental', 0],
  XAF: ['Franco CFA de África Central', 0], AOA: ['Kwanza', 0], CVE: ['Escudo caboverdiano', 0], PKR: ['Rupia pakistaní', 0],
  BDT: ['Taka', 0], LKR: ['Rupia de Sri Lanka', 0], NPR: ['Rupia nepalí', 0], MVR: ['Rufiyaa', 2], HKD: ['Dólar de Hong Kong', 2],
  MOP: ['Pataca', 2], TWD: ['Nuevo dólar taiwanés', 0], MNT: ['Tugrik', 0], KHR: ['Riel camboyano', 0], LAK: ['Kip', 0],
  MMK: ['Kyat', 0], MYR: ['Ringgit', 2], SGD: ['Dólar de Singapur', 2], PHP: ['Peso filipino', 2], KZT: ['Tenge', 0],
  UZS: ['Som uzbeko', 0], FJD: ['Dólar fiyiano', 2], XPF: ['Franco CFP', 0], HUF: ['Forinto húngaro', 0], CUP: ['Peso cubano', 2],
  GTQ: ['Quetzal', 2], NIO: ['Córdoba', 2], VND: ['Dong vietnamita', 0], IDR: ['Rupia indonesia', 0], KRW: ['Won surcoreano', 0]
};
