/**
 * openFoodFacts.js — Datos de un producto a partir de su código de barras.
 *
 * Open Food Facts es una base abierta y colaborativa de alimentos. Aquí solo se LEE
 * (GET /api/v3/product/{codigo}, sin clave) para proponer el nombre y la foto al dar
 * de alta un producto. Documentación: https://openfoodfacts.github.io/openfoodfacts-server/api/
 *
 * - Nunca usa api.js: el token de la tienda no puede llegar a un tercero.
 * - Espera máxima corta (8 s) y cancelable: es una ayuda, no un requisito.
 * - Su límite es 15 consultas por minuto por IP; aquí se cortan en 10 para no llegar.
 *   Lo ya consultado se recuerda mientras la app está abierta y no vuelve a contar.
 * - Los datos los carga el público: pueden faltar o estar mal. La persona los revisa.
 *
 * Licencias: datos ODbL, imágenes CC BY-SA. Ver components/AtribucionOpenFoodFacts.jsx.
 */
import { Platform } from 'react-native';

import { esCodigoInterno } from '../utils/codigoBarras';
import { NOMBRE_MAXIMO } from '../utils/productos';
import { descargarImagen } from './archivos';
import { ErrorNegocio } from './errores';

const URL_BASE = 'https://world.openfoodfacts.org';
const CAMPOS = 'code,product_name,product_name_es,brands,quantity,image_front_url';
export const ESPERA_MAXIMA = 8000; // milisegundos
export const MAXIMO_POR_MINUTO = 10;
const MINUTO = 60000;
const FOTO_MAXIMA = 5 * 1024 * 1024; // el mismo tope del servidor

// Identifica a la app sin datos personales. El navegador no deja cambiarlo: en web no se envía.
const ENCABEZADOS = Platform.OS === 'web' ? {} : { 'User-Agent': 'ManoPoderosa/1.0' };

const recordados = new Map(); // codigo -> sugerencia, o null si no existe
let consultas = []; // momento de cada consulta del último minuto

/** Solo para pruebas: como abrir la app de nuevo. */
export function olvidarConsultas() {
  recordados.clear();
  consultas = [];
}

// ---------------------------------------------------------------------------
// Nombre sugerido
// ---------------------------------------------------------------------------

const limpiar = (texto) => (typeof texto === 'string' ? texto.replace(/\s+/g, ' ').trim() : '');
const palabras = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((palabra) => palabra.length > 2);

// La primera marca, si el nombre todavía no menciona ninguna
function marcaQueAporta(nombre, marcas) {
  const delNombre = new Set(palabras(nombre));
  if (palabras(marcas).some((palabra) => delNombre.has(palabra))) return '';
  const primera = limpiar(marcas.split(',')[0]);
  return primera.length <= 30 ? primera : ''; // Más larga suele ser una razón social
}

// "400 g e" -> "400 g"; "2 liter (2 QT…)" -> "2 L". Un texto sin medida no sirve.
function contenidoQueAporta(nombre, cantidad) {
  const medida = /^((?:\d+\s*[x×]\s*)?\d+(?:[.,]\d+)?)\s*(kg|g|mg|ml|cl|dl|litros?|liters?|litres?|lt|l|oz|lb)\b/i.exec(cantidad);
  if (!medida) return '';
  const numero = medida[1].replace(/[.,]0+$/, '');
  const unidad = /^l/i.test(medida[2]) && !/^lb/i.test(medida[2]) ? 'L' : medida[2].toLowerCase();
  const contenido = `${numero} ${unidad}`;
  const junto = (texto) => texto.replace(/\s/g, '').toLowerCase();
  return junto(nombre).includes(junto(contenido)) ? '' : contenido;
}

/** "Marca Nombre Contenido", sin repetir lo que el nombre ya dice. '' si no hay nombre. */
export function armarNombre({ product_name_es, product_name, brands, quantity } = {}) {
  const nombre = limpiar(product_name_es) || limpiar(product_name);
  if (!nombre) return '';
  const partes = [marcaQueAporta(nombre, limpiar(brands)), nombre, contenidoQueAporta(nombre, limpiar(quantity))];
  return partes.filter(Boolean).join(' ').slice(0, NOMBRE_MAXIMO).trim();
}

// Solo fotos de su propio servidor de imágenes
function fotoConfiable(url) {
  return /^https:\/\/images\.openfoodfacts\.org\/[^\s]+\.(jpe?g|png|webp)$/i.test(url || '') ? url : null;
}

// ---------------------------------------------------------------------------
// Red
// ---------------------------------------------------------------------------

const cancelada = () => new ErrorNegocio('CONSULTA_CANCELADA', 'Consulta cancelada');

/** Corre tarea(signal) con tiempo máximo. "senal" permite cancelarla desde afuera. */
async function conEsperaMaxima(senal, tarea) {
  if (senal?.aborted) throw cancelada();
  const control = new AbortController();
  const cortar = () => control.abort();
  const temporizador = setTimeout(cortar, ESPERA_MAXIMA);
  senal?.addEventListener('abort', cortar);
  try {
    return await tarea(control.signal);
  } catch (e) {
    if (senal?.aborted) throw cancelada();
    if (e instanceof ErrorNegocio) throw e;
    if (control.signal.aborted) {
      throw new ErrorNegocio('OFF_TIEMPO_AGOTADO', 'Open Food Facts tardó demasiado en responder');
    }
    throw new ErrorNegocio('OFF_SIN_CONEXION', 'No se pudo consultar Open Food Facts. Revisa tu internet');
  } finally {
    clearTimeout(temporizador);
    senal?.removeEventListener('abort', cortar);
  }
}

const demasiadas = () => new ErrorNegocio('OFF_LIMITE', 'Hiciste muchas consultas seguidas. Espera un minuto');

function anotarConsulta() {
  const ahora = Date.now();
  consultas = consultas.filter((momento) => ahora - momento < MINUTO);
  if (consultas.length >= MAXIMO_POR_MINUTO) throw demasiadas();
  consultas.push(ahora);
}

/**
 * Busca un código ya normalizado. Devuelve { codigo, nombre, fotoUrl } (nombre '' y
 * fotoUrl null si no los tiene) o null si el producto no está.
 *
 * Lanza ErrorNegocio: OFF_TIEMPO_AGOTADO, OFF_SIN_CONEXION, OFF_LIMITE (429 o límite
 * propio), OFF_NO_DISPONIBLE (error o algo que no es JSON) o CONSULTA_CANCELADA.
 */
export async function consultarProducto(codigo, { senal } = {}) {
  if (esCodigoInterno(codigo)) return null;
  if (recordados.has(codigo)) return recordados.get(codigo);
  anotarConsulta();

  return conEsperaMaxima(senal, async (signal) => {
    const respuesta = await fetch(`${URL_BASE}/api/v3/product/${codigo}.json?fields=${CAMPOS}&lc=es`, {
      headers: { Accept: 'application/json', ...ENCABEZADOS },
      credentials: 'omit',
      signal,
    });
    if (respuesta.status === 429) throw demasiadas();

    // Bajo carga puede responder una página HTML, incluso con estado 200
    const texto = await respuesta.text();
    let datos = null;
    try {
      datos = JSON.parse(texto);
    } catch {
      // datos queda en null
    }
    if (!datos || typeof datos !== 'object' || (!respuesta.ok && respuesta.status !== 404)) {
      throw new ErrorNegocio('OFF_NO_DISPONIBLE', 'Open Food Facts no está disponible en este momento');
    }

    const { product } = datos;
    const sugerencia =
      respuesta.status === 404 || !product
        ? null
        : { codigo, nombre: armarNombre(product), fotoUrl: fotoConfiable(product.image_front_url) };
    recordados.set(codigo, sugerencia);
    return sugerencia;
  });
}

/**
 * Baja la foto sugerida y devuelve su URI local: desde ahí sigue el mismo camino que
 * una foto de la cámara (la sube tienda.js y la valida el servidor).
 */
export async function descargarFoto({ codigo, fotoUrl }, { senal } = {}) {
  return conEsperaMaxima(senal, async (signal) => {
    const { uri, bytes } = await descargarImagen(fotoUrl, { nombre: `off-${codigo}`, encabezados: ENCABEZADOS, signal });
    if (!bytes || bytes > FOTO_MAXIMA) throw new ErrorNegocio('OFF_FOTO_INVALIDA', 'La foto sugerida no se puede usar');
    return uri;
  });
}
