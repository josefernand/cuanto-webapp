# cuánto

Conversor de monedas para viajeros: escribís un precio y lo ves en todas tus monedas a la vez (reales, pesos argentinos, dólares, guaraníes y más).

- Tasas automáticas desde [open.er-api.com](https://www.exchangerate-api.com/docs/free) con respaldo en [currency-api](https://github.com/fawazahmed0/exchange-api), y el peso argentino con el dólar cripto de [CriptoYa](https://criptoya.com) (respaldo: [dolarapi.com](https://dolarapi.com)), parecido a lo que cobran las billeteras al pagar con Pix.
- Tasas manuales ("1 real = 300 pesos") por si el comercio usa otra.
- Lugares (Brasil, Paraguay, Argentina…) con su propia lista de monedas.
- Funciona sin conexión con las últimas tasas guardadas y se puede instalar en el celular.

Es un sitio estático: no necesita compilación. Para publicarlo, servir la carpeta tal cual (Cloudflare Pages, Netlify, GitHub Pages).

Al cambiar archivos, subir la versión en `sw.js` (`VERSION`) para que los teléfonos reciban la actualización.
