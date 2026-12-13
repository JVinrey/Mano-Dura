/**
 * graficos-tienda.js — Gráfico destacado (1024 × 500) e ícono (512 × 512) de la ficha
 * simulada de Google Play, hechos con el ícono de la app y dos capturas reales.
 *
 * Uso: PUPPETEER_DIR=<carpeta con puppeteer-core> node scripts/graficos-tienda.js
 * Salida: docs/entrega/tienda/. No pasar estos archivos por optimizar-png.py: Google Play pide el
 * gráfico en PNG de 24 bits y el ícono en PNG de 32 bits (con canal alfa); el ícono se convierte aparte.
 */
/* global __dirname */
const fs = require('fs');
const path = require('path');

const { abrirEdge } = require('./navegador');

const RAIZ = path.join(__dirname, '..');
const SALIDA = path.join(RAIZ, 'docs/entrega/tienda');
const enDatos = (archivo) => `data:image/png;base64,${fs.readFileSync(path.join(RAIZ, archivo)).toString('base64')}`;

const ICONO = enDatos('assets/icon.png');
const CAPTURAS = ['docs/entrega/capturas/05-catalogo.png', 'docs/entrega/capturas/21-admin-inventario.png'].map(enDatos);

const DESTACADO = `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1024px; height: 500px; overflow: hidden; background: #0A0A0A; color: #fff;
         font-family: 'Segoe UI', system-ui, sans-serif; display: flex; align-items: center; }
  .texto { padding-left: 72px; width: 520px; }
  .icono { width: 88px; height: 88px; border-radius: 22px; border: 1px solid #333; }
  h1 { font-size: 56px; font-weight: 800; letter-spacing: -1.5px; margin-top: 28px; line-height: 1; }
  p { font-size: 24px; color: #A3A3A3; margin-top: 16px; line-height: 1.35; }
  .telefonos { position: relative; flex: 1; height: 100%; }
  .telefono { position: absolute; width: 230px; border-radius: 28px; border: 6px solid #2A2A2A; overflow: hidden; }
  .telefono img { display: block; width: 100%; }
  .uno { left: 0; top: 70px; }
  .dos { left: 180px; top: 36px; }
</style></head><body>
  <div class="texto">
    <img class="icono" src="${ICONO}" alt="">
    <h1>Mano Poderosa</h1>
    <p>Pide en tu tienda de barrio, retira con un código y revisa tu cuenta.</p>
  </div>
  <div class="telefonos">
    <div class="telefono uno"><img src="${CAPTURAS[0]}" alt=""></div>
    <div class="telefono dos"><img src="${CAPTURAS[1]}" alt=""></div>
  </div>
</body></html>`;

const ICONO_512 = `<!doctype html><html><body style="margin:0"><img src="${ICONO}" style="display:block;width:512px;height:512px"></body></html>`;

async function principal() {
  fs.mkdirSync(SALIDA, { recursive: true });
  const navegador = await abrirEdge();
  try {
    const pagina = await navegador.newPage();
    for (const [html, nombre, width, height] of [
      [DESTACADO, 'grafico-destacado-1024x500.png', 1024, 500],
      [ICONO_512, 'icono-512.png', 512, 512],
    ]) {
      await pagina.setViewport({ width, height, deviceScaleFactor: 1 });
      await pagina.setContent(html, { waitUntil: 'load' });
      await pagina.screenshot({ path: path.join(SALIDA, nombre) });
      console.log(nombre);
    }
  } finally {
    await navegador.close();
  }
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
