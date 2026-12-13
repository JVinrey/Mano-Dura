/**
 * navegador.js — Lo común de los scripts de documentación: abrir Microsoft Edge sin
 * ventana y servir una carpeta por HTTP.
 *
 * puppeteer-core no es una dependencia de la app: se instala en una carpeta aparte y
 * se indica con PUPPETEER_DIR. Ejemplo:
 *   npm install --prefix ../herramientas puppeteer-core
 *   PUPPETEER_DIR=../herramientas node scripts/generar-informe.js
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { createRequire } = require('module');

const RUTAS_EDGE = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/microsoft-edge',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

function cargarPuppeteer() {
  const base = path.resolve(process.env.PUPPETEER_DIR || process.cwd(), 'package.json');
  try {
    return createRequire(base)('puppeteer-core');
  } catch {
    throw new Error('No se encontró puppeteer-core. Instálalo en una carpeta aparte e indícala con PUPPETEER_DIR.');
  }
}

async function abrirEdge(args = []) {
  const executablePath = RUTAS_EDGE.find((ruta) => ruta && fs.existsSync(ruta));
  if (!executablePath) throw new Error('No se encontró Microsoft Edge. Indica su ruta con EDGE_PATH.');
  return cargarPuppeteer().launch({ executablePath, headless: true, args });
}

/** Sirve una carpeta en 127.0.0.1 (puerto libre). Devuelve { url, cerrar }. */
function servirCarpeta(carpeta) {
  const raiz = path.resolve(carpeta);
  const servidor = http.createServer((peticion, respuesta) => {
    const ruta = decodeURIComponent(new URL(peticion.url, 'http://local').pathname);
    const archivo = path.join(raiz, ruta === '/' ? 'index.html' : ruta);
    if (!archivo.startsWith(raiz) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
      respuesta.writeHead(404).end();
      return;
    }
    respuesta.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
    fs.createReadStream(archivo).pipe(respuesta);
  });
  return new Promise((resolver) => {
    servidor.listen(0, '127.0.0.1', () => {
      resolver({ url: `http://127.0.0.1:${servidor.address().port}`, cerrar: () => servidor.close() });
    });
  });
}

module.exports = { abrirEdge, servirCarpeta };
