/**
 * archivos.js — Archivos del celular: leerlos para subirlos y descargar fotos (Android e iOS).
 *
 * En web se usa archivos.web.js, con las mismas funciones sobre Blob.
 *
 * Por qué hace falta: desde el SDK 57 el fetch global es el de Expo, que NO acepta
 * la forma clásica de React Native ({ uri, name, type }) dentro de un FormData: falla
 * con "Unsupported FormDataPart implementation" antes de enviar nada. Pide un objeto
 * con bytes(), como el File de expo-file-system.
 */
import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';

import { ErrorNegocio } from './errores';

// Intent.FLAG_GRANT_READ_URI_PERMISSION: el visor puede leer el archivo de la app
const PERMISO_LECTURA = 1;

const FOTO_ILEGIBLE = 'No se pudo leer la foto en el celular. Elígela o tómala de nuevo';
const fotoIlegible = () => new ErrorNegocio('ARCHIVO_ILEGIBLE', FOTO_ILEGIBLE);

// Tipo de imagen según la extensión de la URI (el servidor valida tipo y contenido)
export function tipoDeImagen(uri) {
  const limpia = String(uri).split('?')[0].toLowerCase();
  if (limpia.endsWith('.png')) return 'image/png';
  if (limpia.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Agrega un archivo del celular al FormData en el campo "archivo".
 * Si el archivo ya no existe o no se puede leer, lanza ARCHIVO_ILEGIBLE (y no
 * "sin conexión": reintentar no lo arregla, hay que elegir la foto de nuevo).
 */
export async function adjuntarArchivo(formulario, { uri, nombre, tipo = null }) {
  let archivo;
  try {
    archivo = new File(uri);
  } catch {
    throw fotoIlegible();
  }
  if (!archivo.exists) throw fotoIlegible();
  const tipoFinal = tipo || tipoDeImagen(uri);
  const extension = (tipoFinal.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
  formulario.append('archivo', {
    name: `${nombre}.${extension}`,
    type: tipoFinal,
    // Los bytes se leen recién al enviar
    bytes: async () => {
      try {
        return await archivo.bytes();
      } catch {
        throw fotoIlegible();
      }
    },
  });
}

/**
 * Borra un archivo de la app (caché o documentos), por ejemplo la foto del perfil al
 * cerrar sesión. Una URI de otro lado (servidor, galería) no se toca.
 * Devuelve true si el archivo era de la app.
 */
export function borrarArchivoPropio(uri) {
  if (typeof uri !== 'string' || !uri.startsWith('file:')) return false;
  const propio = [Paths.cache, Paths.document].some((carpeta) => uri.startsWith(carpeta.uri));
  if (!propio) return false;
  const archivo = new File(uri);
  if (archivo.exists) archivo.delete();
  return true;
}

/**
 * Descarga un PDF privado con la sesión (encabezados) y lo abre con el visor del sistema.
 *
 * Se guarda en la caché de la app (Android la limpia cuando hace falta) y se le pasa al
 * visor una URI content:// con permiso de lectura: una file:// no se puede compartir.
 * Lanza ErrorNegocio: DESCARGA_FALLIDA si no se pudo bajar (sin red, sesión vencida,
 * ya no existe) o SIN_VISOR si no hay una app que abra PDF.
 */
export async function abrirPdf(url, { nombre, encabezados = {} }) {
  let archivo;
  try {
    const destino = new File(Paths.cache, `${nombre}.pdf`);
    archivo = await File.downloadFileAsync(url, destino, { headers: encabezados, idempotent: true });
  } catch (e) {
    console.log('No se pudo descargar el PDF:', e);
    throw new ErrorNegocio('DESCARGA_FALLIDA', 'No se pudo descargar el PDF. Revisa tu conexión e intenta de nuevo');
  }
  if (Platform.OS !== 'android') {
    throw new ErrorNegocio('SIN_VISOR', 'En este dispositivo no se puede abrir el PDF');
  }
  try {
    // Se resuelve cuando la persona vuelve a la app
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: archivo.contentUri,
      type: 'application/pdf',
      flags: PERMISO_LECTURA,
    });
  } catch (e) {
    console.log('No se pudo abrir el PDF:', e);
    throw new ErrorNegocio('SIN_VISOR', 'No hay una app para ver PDF en este celular. Instala un lector de PDF e intenta de nuevo');
  }
}

/**
 * Descarga una foto a la carpeta temporal y devuelve { uri, bytes } (bytes = tamaño).
 * signal permite cancelarla.
 */
export async function descargarImagen(url, { nombre, encabezados = {}, signal }) {
  const extension = tipoDeImagen(url).split('/')[1].replace('jpeg', 'jpg');
  const destino = new File(Paths.cache, `${nombre}.${extension}`);
  const archivo = await File.downloadFileAsync(url, destino, { headers: encabezados, signal, idempotent: true });
  return { uri: archivo.uri, bytes: archivo.size };
}
