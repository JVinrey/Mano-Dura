/**
 * api.js — Cliente HTTP pequeño para el servidor de Mano Poderosa.
 *
 * Todas las llamadas al backend pasan por aquí:
 * - Arma la URL con el prefijo /api/v1.
 * - Agrega "Authorization: Bearer <token>" si hay sesión.
 * - Corta la espera a los 70 s: el plan gratuito de Render "duerme" el servidor
 *   y la primera petición puede tardar 30–60 s en despertarlo.
 * - Convierte cualquier falla (error del servidor, sin internet, tiempo agotado)
 *   en un ErrorNegocio con un mensaje claro en español.
 * - Si el servidor responde 401 con una sesión abierta, avisa para cerrarla.
 *
 * La URL se puede cambiar con la variable EXPO_PUBLIC_API_URL (archivo .env, ver .env.example).
 */
import { ErrorNegocio } from './errores';

const URL_POR_DEFECTO = 'https://mano-dura-api-laravel.onrender.com';
// Sin barra final, para poder concatenar rutas que empiezan con "/"
export const URL_SERVIDOR = (process.env.EXPO_PUBLIC_API_URL || URL_POR_DEFECTO).replace(/\/+$/, '');
const PREFIJO = '/api/v1';
export const TIEMPO_MAXIMO = 70000; // milisegundos

// true cuando el servidor ya respondió algo en esta ejecución (no está dormido)
let despierto = false;
// Pedido a /salud en curso: si se pide otro mientras tanto, se espera el mismo
let despertando = null;

// Token de la sesión actual (solo en memoria; sesion.js lo persiste)
let tokenActual = null;
// Función que se llama cuando el servidor rechaza el token (401)
let alExpirarSesion = null;

export function fijarToken(token) {
  tokenActual = token || null;
}

export function obtenerToken() {
  return tokenActual;
}

/**
 * Registra quién se entera cuando la sesión deja de ser válida.
 * Devuelve una función para quitar el registro.
 */
export function alSesionExpirada(funcion) {
  alExpirarSesion = funcion;
  return () => {
    if (alExpirarSesion === funcion) alExpirarSesion = null;
  };
}

/**
 * Convierte la ruta de una imagen del servidor en una URL completa.
 * "/api/v1/archivos/7" -> "https://servidor/api/v1/archivos/7".
 * Las URLs externas (http/https) se devuelven igual; vacío -> null.
 */
export function urlAbsoluta(ruta) {
  if (!ruta) return null;
  if (/^https?:\/\//i.test(ruta)) return ruta;
  return `${URL_SERVIDOR}${ruta.startsWith('/') ? '' : '/'}${ruta}`;
}

/**
 * Encabezado para leer archivos privados (comprobantes) con la sesión actual.
 * En Android/iOS se usa en <Image source={{ uri, headers }} />.
 */
export function encabezadosArchivo() {
  return tokenActual ? { Authorization: `Bearer ${tokenActual}` } : {};
}

/**
 * Pide un archivo privado del servidor (URL absoluta) con el token.
 * metodo 'HEAD' solo trae el tipo (Content-Type) sin descargarlo.
 * Devuelve { tipo, blob } (blob = null con HEAD). Lanza ErrorNegocio si falla.
 */
export async function pedirArchivo(url, { metodo = 'GET' } = {}) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_MAXIMO);
  try {
    const respuesta = await fetch(url, { method: metodo, headers: encabezadosArchivo(), signal: control.signal });
    if (!respuesta.ok) throw errorDesdeRespuesta(respuesta.status, null);
    const tipo = (respuesta.headers?.get?.('content-type') || '').split(';')[0].trim().toLowerCase();
    const blob = metodo === 'HEAD' ? null : await respuesta.blob();
    return { tipo: tipo || blob?.type || '', blob };
  } catch (e) {
    if (e instanceof ErrorNegocio) throw e;
    throw new ErrorNegocio('SIN_CONEXION', 'No se pudo cargar el archivo');
  } finally {
    clearTimeout(temporizador);
  }
}

/** ¿El servidor ya respondió en esta ejecución? (si no, puede estar dormido) */
export const servidorDespierto = () => despierto;

/**
 * Despierta el servidor con GET /salud (fuera de /api/v1, sin sesión).
 *
 * El plan gratuito de Render lo duerme y la primera petición tarda 30–60 s. La app
 * lo llama al abrir, en segundo plano, para que al tocar "Ingresar" ya esté listo.
 * Nunca lanza: devuelve true si respondió.
 */
export function despertarServidor() {
  if (despierto) return Promise.resolve(true);
  if (despertando) return despertando;
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_MAXIMO);
  despertando = fetch(`${URL_SERVIDOR}/salud`, { headers: { Accept: 'application/json' }, signal: control.signal })
    .then((respuesta) => {
      // Cualquier respuesta, aunque sea 503 (sin base de datos), dice que ya despertó
      despierto = despierto || Boolean(respuesta);
      return despierto;
    })
    .catch(() => false)
    .finally(() => {
      clearTimeout(temporizador);
      despertando = null;
    });
  return despertando;
}

/**
 * Traduce una respuesta con error del servidor a un ErrorNegocio.
 * El backend responde { error: { codigo, mensaje, detalles } }.
 */
export function errorDesdeRespuesta(status, cuerpo) {
  const datos = cuerpo && typeof cuerpo === 'object' ? cuerpo.error : null;
  if (datos && datos.codigo) {
    const error = new ErrorNegocio(datos.codigo, datos.mensaje || 'El servidor rechazó la operación');
    error.status = status;
    error.detalles = datos.detalles ?? null;
    return error;
  }
  // Respuesta sin el formato esperado (por ejemplo, una página de error del proxy)
  const error = new ErrorNegocio('ERROR_SERVIDOR', `El servidor respondió con un error (HTTP ${status}). Intenta de nuevo`);
  error.status = status;
  return error;
}

async function leerCuerpo(respuesta) {
  if (respuesta.status === 204) return null;
  try {
    return await respuesta.json();
  } catch {
    return null;
  }
}

/**
 * Hace una petición al servidor y devuelve el JSON de la respuesta.
 *
 * opciones:
 * - metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
 * - cuerpo: objeto que se envía como JSON
 * - formulario: FormData (subida de archivos; tiene prioridad sobre "cuerpo")
 * - autenticado: false para rutas públicas (login)
 * - token: usa este token en lugar del de la sesión (revocar uno que quedó pendiente);
 *   si el servidor lo rechaza (401), la sesión actual no se cierra
 */
export async function pedir(ruta, { metodo = 'GET', cuerpo, formulario, autenticado = true, token } = {}) {
  const encabezados = { Accept: 'application/json' };
  let body;
  if (formulario) {
    body = formulario; // fetch arma solo el Content-Type con su "boundary"
  } else if (cuerpo !== undefined) {
    encabezados['Content-Type'] = 'application/json';
    body = JSON.stringify(cuerpo);
  }
  const tokenUsado = autenticado ? token || tokenActual : null;
  if (tokenUsado) encabezados.Authorization = `Bearer ${tokenUsado}`;

  // AbortController permite cortar la petición si tarda demasiado
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_MAXIMO);

  let respuesta;
  let datos;
  try {
    respuesta = await fetch(`${URL_SERVIDOR}${PREFIJO}${ruta}`, {
      method: metodo,
      headers: encabezados,
      body,
      signal: control.signal,
    });
    despierto = true;
    datos = await leerCuerpo(respuesta); // dentro del tiempo máximo: el cuerpo también puede demorarse
  } catch (e) {
    // Un error propio (por ejemplo, no se pudo leer la foto que se sube) no es falta de red
    if (e instanceof ErrorNegocio) throw e;
    // Se pregunta a la señal y no al error: en el celular el fetch de Expo rechaza con
    // un error propio que no se llama AbortError
    if (control.signal.aborted || e?.name === 'AbortError') {
      throw new ErrorNegocio('TIEMPO_AGOTADO', 'El servidor tardó demasiado en responder. Intenta de nuevo');
    }
    throw new ErrorNegocio('SIN_CONEXION', 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo');
  } finally {
    clearTimeout(temporizador);
  }

  if (!respuesta.ok) {
    // Token vencido o inválido: la sesión ya no sirve
    if (respuesta.status === 401 && tokenUsado) {
      // Puede ser la respuesta tardía de una cuenta anterior: no cierra la sesión actual
      if (tokenUsado === tokenActual) {
        tokenActual = null;
        if (alExpirarSesion) alExpirarSesion();
      }
      throw new ErrorNegocio('SESION_EXPIRADA', 'Tu sesión expiró. Inicia sesión de nuevo');
    }
    throw errorDesdeRespuesta(respuesta.status, datos);
  }
  // Un "200" que no es JSON no viene de la tienda (por ejemplo, la página de
  // acceso de un Wi-Fi público) o llegó cortado: no se puede dar por hecho nada
  if (datos === null && respuesta.status !== 204) {
    throw new ErrorNegocio('RESPUESTA_INVALIDA', 'No se entendió la respuesta del servidor. Revisa tu internet e intenta de nuevo');
  }
  return datos;
}
