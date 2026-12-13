/**
 * actualizar-datos.js — Copia los valores de docs/entrega/datos.json a los documentos Markdown.
 *
 * En los .md cada dato va entre marcas que no se ven al leerlos en GitHub:
 *   <!--d:cifras.pruebasApp-->327<!--/d-->
 * El script reemplaza lo que hay entre las marcas. Dos marcas especiales arman tablas:
 *   <!--d:tabla.endpoints-->…<!--/d-->   y   <!--d:tabla.aportes-->…<!--/d-->
 *
 * Uso: node scripts/actualizar-datos.js   (con --revisar solo informa si algo está desactualizado)
 */
/* global __dirname */
const fs = require('fs');
const path = require('path');

const { leerDatos, valor } = require('./datos-entrega');

const RAIZ = path.join(__dirname, '..');
const ARCHIVOS = ['README.md', 'DOCUMENTACION.md', 'docs/LOGICA_DE_NEGOCIO.md'];
const CARPETA = 'docs/entrega';
const MARCA = /<!--d:([\w.]+)-->([\s\S]*?)<!--\/d-->/g;

function tablaEndpoints(datos) {
  const filas = datos.endpoints.map(
    (e, i) =>
      `| ${i + 1} | ${e.metodo} | \`${e.ruta}\` | ${e.rol} | ${e.proposito}${e.estado === 'integrado' ? '' : ` (${e.estado})`} |`
  );
  return ['', '| N.º | Método | Ruta (`/api/v1`, salvo `/salud`) | Rol | Propósito |', '|---|---|---|---|---|', ...filas, ''].join('\n');
}

function tablaAportes(datos) {
  const filas = datos.equipo.aportes.map((a) => `| ${a.integrante} | ${a.aporte} |`);
  return ['', '| Integrante | Aporte |', '|---|---|', ...filas, ''].join('\n');
}

function texto(datos, clave) {
  if (clave === 'tabla.endpoints') return tablaEndpoints(datos);
  if (clave === 'tabla.aportes') return tablaAportes(datos);
  const v = valor(datos, clave);
  return Array.isArray(v) ? v.join(', ') : String(v);
}

const datos = leerDatos();
const revisar = process.argv.includes('--revisar');
const archivos = [
  ...ARCHIVOS,
  ...fs.readdirSync(path.join(RAIZ, CARPETA)).filter((f) => f.endsWith('.md')).map((f) => `${CARPETA}/${f}`),
];
let cambiados = 0;
for (const relativo of archivos) {
  const ruta = path.join(RAIZ, relativo);
  if (!fs.existsSync(ruta)) continue;
  const antes = fs.readFileSync(ruta, 'utf8');
  const despues = antes.replace(MARCA, (_, clave) => `<!--d:${clave}-->${texto(datos, clave)}<!--/d-->`);
  if (despues !== antes) {
    cambiados += 1;
    console.log(`${revisar ? 'Desactualizado' : 'Actualizado'}: ${relativo}`);
    if (!revisar) fs.writeFileSync(ruta, despues);
  }
}
console.log(cambiados ? `${cambiados} archivo(s).` : 'Todo al día.');
if (revisar && cambiados) process.exit(1);
