/**
 * datos-entrega.js — Lee docs/entrega/datos.json y calcula los valores derivados.
 *
 * Lo usan actualizar-datos.js (Markdown) y generar-informe.js (PDF). Así cada cifra
 * se escribe una sola vez: al cambiar el número de pruebas o un endpoint, se edita el
 * JSON y se vuelven a correr los dos scripts.
 */
/* global __dirname */
const fs = require('fs');
const path = require('path');

const ARCHIVO = path.join(__dirname, '../docs/entrega/datos.json');

function leerDatos() {
  const datos = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
  const integrados = datos.endpoints.filter((e) => e.estado === 'integrado');
  datos.derivados = {
    endpointsIntegrados: integrados.length,
    endpointsEnIntegracion: datos.endpoints.length - integrados.length,
    endpointsTotal: datos.endpoints.length,
    integrantes: datos.equipo.integrantes.join(', '),
  };
  return datos;
}

/** Valor de una clave con puntos ("cifras.pruebasApp"). Lanza si no existe. */
function valor(datos, clave) {
  const resultado = clave.split('.').reduce((objeto, parte) => (objeto == null ? undefined : objeto[parte]), datos);
  if (resultado === undefined) throw new Error(`La clave "${clave}" no está en datos.json`);
  return resultado;
}

const porCompletar = (texto) => typeof texto === 'string' && texto.startsWith('[COMPLETAR');

module.exports = { leerDatos, valor, porCompletar };
