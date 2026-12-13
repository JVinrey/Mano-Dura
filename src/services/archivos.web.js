/**
 * archivos.web.js — Versión para el navegador de archivos.js (mismas funciones, sobre Blob).
 */
import { ErrorNegocio } from './errores';

export function tipoDeImagen(uri) {
  const limpia = String(uri).split('?')[0].toLowerCase();
  if (limpia.endsWith('.png')) return 'image/png';
  if (limpia.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

// La URI es blob: o data:. Se usa el File del selector o se convierte a Blob.
export async function adjuntarArchivo(formulario, { uri, nombre, archivoWeb = null }) {
  let blob = archivoWeb;
  if (!blob) {
    try {
      blob = await (await fetch(uri)).blob();
    } catch {
      throw new ErrorNegocio('ARCHIVO_ILEGIBLE', 'No se pudo leer la imagen. Elígela de nuevo');
    }
  }
  formulario.append('archivo', blob, nombre);
}

// En el navegador las fotos son URLs blob: o data:, sin archivo que borrar
export function borrarArchivoPropio() {
  return false;
}

// "encabezados" se ignora: el navegador no deja cambiar el User-Agent
export async function descargarImagen(url, { signal }) {
  const respuesta = await fetch(url, { signal, credentials: 'omit' });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  const blob = await respuesta.blob();
  if (!blob.type.startsWith('image/')) throw new Error('No es una imagen');
  return { uri: URL.createObjectURL(blob), bytes: blob.size };
}
