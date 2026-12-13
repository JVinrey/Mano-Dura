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

// Tipo de imagen según la extensión de la URI (el servidor valida tipo y contenido)
export function tipoDeImagen(uri) {
  const limpia = String(uri).split('?')[0].toLowerCase();
  if (limpia.endsWith('.png')) return 'image/png';
  if (limpia.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Agrega un archivo del celular al FormData en el campo "archivo".
 * Los bytes se leen recién al enviar: si el archivo ya no existe, falla el envío.
 */
export async function adjuntarArchivo(formulario, { uri, nombre, tipo = null }) {
  const tipoFinal = tipo || tipoDeImagen(uri);
  const extension = (tipoFinal.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
  formulario.append('archivo', {
    name: `${nombre}.${extension}`,
    type: tipoFinal,
    bytes: () => new File(uri).bytes(),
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
 * Descarga una foto a la carpeta temporal y devuelve { uri, bytes } (bytes = tamaño).
 * signal permite cancelarla.
 */
export async function descargarImagen(url, { nombre, encabezados = {}, signal }) {
  const extension = tipoDeImagen(url).split('/')[1].replace('jpeg', 'jpg');
  const destino = new File(Paths.cache, `${nombre}.${extension}`);
  const archivo = await File.downloadFileAsync(url, destino, { headers: encabezados, signal, idempotent: true });
  return { uri: archivo.uri, bytes: archivo.size };
}
