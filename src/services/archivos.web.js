/**
 * archivos.web.js — Versión para el navegador de archivos.js (mismas funciones, sobre Blob).
 */
import { pedirArchivo } from './api';
import { ErrorNegocio } from './errores';

// Tiempo que vive la URL blob: del PDF (la pestaña ya lo cargó)
const VIDA_URL_PDF = 60000;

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

/**
 * Descarga el PDF con la sesión (fetch con el token) y lo abre en otra pestaña.
 * La pestaña se abre ANTES de esperar la descarga: si se abriera después, el
 * navegador la bloquearía porque ya no viene directo del toque.
 */
export async function abrirPdf(url, { nombre = 'comprobante' } = {}) {
  const ventana = typeof window !== 'undefined' && window.open ? window.open('', '_blank') : null;
  let enlace;
  try {
    const { blob } = await pedirArchivo(url);
    const pdf = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
    enlace = URL.createObjectURL(pdf);
  } catch (e) {
    ventana?.close();
    console.log('No se pudo descargar el PDF:', e);
    throw new ErrorNegocio('DESCARGA_FALLIDA', 'No se pudo descargar el PDF. Revisa tu conexión e intenta de nuevo');
  }
  if (ventana) {
    ventana.location.href = enlace;
  } else {
    // Ventanas emergentes bloqueadas: se descarga (salir de la página cerraría la sesión)
    const descarga = document.createElement('a');
    descarga.href = enlace;
    descarga.download = `${nombre}.pdf`;
    descarga.click();
  }
  setTimeout(() => URL.revokeObjectURL(enlace), VIDA_URL_PDF);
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
