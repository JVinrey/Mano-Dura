/**
 * sesion.js — Inicio y cierre de sesión contra el servidor de Mano Poderosa.
 *
 * - iniciarSesion: POST /auth/login y guarda el token y el usuario. El token es un
 *   token opaco de Laravel Sanctum (no un JWT): no lleva datos adentro y el servidor
 *   puede revocarlo cuando quiera.
 * - restaurarSesion: al abrir la app entra con el token y el usuario guardados, sin esperar al servidor.
 * - confirmarSesion: comprueba ese token con GET /auth/yo y trae el usuario actualizado.
 * - cerrarSesion: POST /auth/logout revoca el token en el servidor y da de baja el
 *   celular para avisos push; si no se puede avisar, invalida el registro push aquí
 *   y deja la revocación pendiente.
 * - reintentarCierresPendientes: vuelve a enviar esas revocaciones con el token que
 *   había que revocar. Se llama al abrir la app, al entrar y cuando vuelve la red.
 *
 * Dónde se guarda: con expo-secure-store en Android/iOS. En web (o si el
 * almacén seguro no está disponible) queda solo en memoria de esta ejecución:
 * al recargar la página hay que entrar de nuevo.
 *
 * Registro push (nunca bloquea la entrada): al iniciar sesión, crear cuenta o
 * recuperar la sesión se pide el permiso de notificaciones (solo si todavía no
 * se decidió) y el ExpoPushToken se envía al servidor para recibir sus avisos.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { fijarToken, obtenerToken, pedir } from './api';
import { usuarioDesdeServidor } from './mapeos';
import { olvidarRegistroPush, registrarParaPush } from './notificaciones';

// El login los usa para despertar el servidor y elegir el texto de espera
export { despertarServidor, servidorDespierto } from './api';

const CLAVE_TOKEN = 'mano_dura_sesion_token';
const CLAVE_USUARIO = 'mano_dura_sesion_usuario';
// Último token push registrado a nombre de la sesión: sirve para darlo de baja al
// salir aunque la app se haya cerrado y abierto en el medio
const CLAVE_PUSH = 'mano_dura_sesion_push';
// Cierres de sesión que el servidor todavía no recibió: [{ token, pushToken, fecha }]
const CLAVE_PENDIENTES = 'mano_dura_cierres_pendientes';
// Pocos y chicos: el almacén seguro puede rechazar valores grandes (unos 2 KB en iOS)
const MAX_PENDIENTES = 10;
// Sanctum vence los tokens a los 7 días de crearlos: pasado ese plazo ya no sirven
const VIDA_TOKEN = 7 * 24 * 60 * 60 * 1000;

// Respaldo en memoria (web o sin almacén seguro)
let memoria = { token: null, usuario: null, push: null };
// Token push registrado en el servidor durante esta sesión (para darlo de baja)
let tokenPushRegistrado = null;
// El que quedó guardado de una ejecución anterior de la app (se lee al restaurar)
let tokenPushGuardado = null;
// Cierres pendientes en web o sin almacén seguro (se pierden al recargar)
let pendientesEnMemoria = [];
// Tokens cuyo cierre se está enviando ahora: no se mandan dos veces a la vez
const enviando = new Set();
// Reintento en curso: si se pide otro mientras tanto, se espera el mismo
let reintento = null;
// Las escrituras de la lista van de a una, para no pisar lo que agregó otra
let turnoLista = Promise.resolve();

async function almacenDisponible() {
  if (Platform.OS === 'web') return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

async function guardar(token, usuario) {
  if (await almacenDisponible()) {
    await SecureStore.setItemAsync(CLAVE_TOKEN, token);
    await SecureStore.setItemAsync(CLAVE_USUARIO, JSON.stringify(usuario));
    memoria = { token: null, usuario: null, push: null };
    return;
  }
  memoria = { ...memoria, token, usuario };
}

async function guardarPush(token) {
  if (!(await almacenDisponible())) {
    memoria = { ...memoria, push: token };
    return;
  }
  try {
    await SecureStore.setItemAsync(CLAVE_PUSH, token);
  } catch (e) {
    console.log('No se pudo guardar el token push:', e);
  }
}

async function leerPushGuardado() {
  if (!(await almacenDisponible())) return memoria.push;
  try {
    return await SecureStore.getItemAsync(CLAVE_PUSH);
  } catch {
    return null;
  }
}

async function leerTokenGuardado() {
  if (await almacenDisponible()) {
    try {
      return await SecureStore.getItemAsync(CLAVE_TOKEN);
    } catch {
      return memoria.token;
    }
  }
  return memoria.token;
}

// Usuario guardado, o null si falta o no se puede leer
async function leerUsuarioGuardado() {
  if (!(await almacenDisponible())) return memoria.usuario;
  try {
    const usuario = JSON.parse(await SecureStore.getItemAsync(CLAVE_USUARIO));
    return usuario?.id && usuario?.rol ? usuario : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Cierres de sesión pendientes
// ---------------------------------------------------------------------------

const vigente = (cierre) =>
  typeof cierre?.token === 'string' && typeof cierre.fecha === 'number' && Date.now() - cierre.fecha < VIDA_TOKEN;

async function leerPendientes() {
  if (!(await almacenDisponible())) return pendientesEnMemoria;
  try {
    const lista = JSON.parse(await SecureStore.getItemAsync(CLAVE_PENDIENTES));
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

async function escribirPendientes(lista) {
  if (!(await almacenDisponible())) {
    pendientesEnMemoria = lista;
    return;
  }
  if (lista.length === 0) await SecureStore.deleteItemAsync(CLAVE_PENDIENTES);
  else await SecureStore.setItemAsync(CLAVE_PENDIENTES, JSON.stringify(lista));
}

// Cambia la lista (sin los vencidos y con un tope de tamaño). Nunca lanza.
function cambiarPendientes(cambio) {
  turnoLista = turnoLista.then(async () => {
    try {
      const lista = cambio((await leerPendientes()).filter(vigente));
      await escribirPendientes(lista.slice(-MAX_PENDIENTES));
    } catch (e) {
      // Sin detalles: el error podría incluir el valor, y con él los tokens
      console.log('No se pudo actualizar los cierres de sesión pendientes:', e?.name);
    }
  });
  return turnoLista;
}

const anotarPendiente = (cierre) =>
  cambiarPendientes((lista) => [...lista.filter((c) => c.token !== cierre.token), cierre]);

const quitarPendientes = (tokens) => cambiarPendientes((lista) => lista.filter((c) => !tokens.includes(c.token)));

/**
 * POST /auth/logout con un token concreto. Devuelve true si el servidor ya no lo
 * acepta (204, o 401 porque ya no servía) y false si hay que reintentar.
 */
async function avisarCierre({ token, pushToken }) {
  try {
    await pedir('/auth/logout', { metodo: 'POST', cuerpo: pushToken ? { pushToken } : {}, token });
    return true;
  } catch (e) {
    if (e.codigo === 'SESION_EXPIRADA') return true;
    console.log('No se pudo avisar al servidor del cierre de sesión:', e.codigo);
    return false;
  }
}

/**
 * Reenvía los cierres de sesión que el servidor no recibió, cada uno con su propio
 * token (nunca con el de la sesión actual). Los vencidos se descartan sin enviarlos.
 * Si ya hay un reintento en curso devuelve ese mismo. Nunca lanza.
 */
export function reintentarCierresPendientes() {
  if (reintento) return reintento;
  reintento = (async () => {
    await cambiarPendientes((lista) => lista); // descarta los vencidos
    const lista = (await leerPendientes()).filter((c) => vigente(c) && !enviando.has(c.token));
    if (lista.length === 0) return;
    lista.forEach((c) => enviando.add(c.token));
    try {
      const resultados = await Promise.all(lista.map(avisarCierre));
      const resueltos = lista.filter((_, i) => resultados[i]).map((c) => c.token);
      if (resueltos.length > 0) await quitarPendientes(resueltos);
    } finally {
      lista.forEach((c) => enviando.delete(c.token));
    }
  })()
    .catch(() => {})
    .finally(() => {
      reintento = null;
    });
  return reintento;
}

/**
 * Borra el token y el usuario guardados (no llama al servidor).
 * También la usa useSesion cuando el servidor responde 401.
 */
export async function borrarSesionGuardada() {
  memoria = { token: null, usuario: null, push: null };
  tokenPushRegistrado = null;
  tokenPushGuardado = null;
  fijarToken(null);
  if (await almacenDisponible()) {
    try {
      await SecureStore.deleteItemAsync(CLAVE_TOKEN);
      await SecureStore.deleteItemAsync(CLAVE_USUARIO);
      await SecureStore.deleteItemAsync(CLAVE_PUSH);
    } catch (e) {
      console.log('No se pudo borrar la sesión guardada:', e);
    }
  }
}

/**
 * Envía un ExpoPushToken al servidor para que este celular reciba los avisos
 * de la cuenta en sesión. Si ese token ya se registró en esta sesión, no repite.
 * Nunca lanza: si algo falla, solo se registra en consola.
 */
/** Token push de este celular ya registrado para la sesión (o null). Sirve para mostrarlo en Avisos. */
export function tokenPushActual() {
  return tokenPushRegistrado || tokenPushGuardado || null;
}

export async function registrarTokenPush(token) {
  const sesionDelPedido = obtenerToken();
  if (!token || !sesionDelPedido || token === tokenPushRegistrado) return;
  try {
    await pedir('/push-tokens', { metodo: 'POST', cuerpo: { token, plataforma: Platform.OS } });
    // Si mientras tanto se cerró la sesión, la próxima cuenta debe registrarlo a su nombre
    if (obtenerToken() !== sesionDelPedido) return;
    tokenPushRegistrado = token;
    await guardarPush(token);
  } catch (e) {
    console.log('No se pudo registrar el token push en el servidor:', e);
  }
}

// Pide el permiso (solo si todavía no se concedió), obtiene el token y lo registra.
async function registrarPushEnServidor() {
  try {
    const resultado = await registrarParaPush();
    if (resultado.ok) await registrarTokenPush(resultado.token);
  } catch (e) {
    console.log('No se pudo activar los avisos push:', e);
  }
}

/**
 * Inicia sesión con correo y clave. Devuelve el usuario con la forma de la app.
 * Lanza ErrorNegocio (por ejemplo NO_AUTENTICADO) si el servidor la rechaza.
 */
export async function iniciarSesion(correo, clave) {
  const datos = await pedir('/auth/login', {
    metodo: 'POST',
    cuerpo: { correo: correo.trim().toLowerCase(), clave },
    autenticado: false,
  });
  const usuario = usuarioDesdeServidor(datos.usuario);
  fijarToken(datos.token);
  await guardar(datos.token, usuario);
  registrarPushEnServidor(); // en segundo plano: no demora la entrada
  reintentarCierresPendientes(); // hay red: buen momento para avisar los que faltan
  return usuario;
}

/**
 * Crea una cuenta de cliente (POST /auth/registro) y deja la sesión abierta.
 * Si la tienda ya había registrado a esa persona por teléfono (cliente de
 * mostrador), el servidor la vincula y hereda su historial.
 * Devuelve { usuario, clienteVinculado }.
 */
export async function registrarCuenta({ nombre, correo, telefono, clave }) {
  const datos = await pedir('/auth/registro', {
    metodo: 'POST',
    cuerpo: { nombre: nombre.trim(), correo: correo.trim().toLowerCase(), telefono: telefono.trim(), clave },
    autenticado: false,
  });
  const usuario = usuarioDesdeServidor(datos.usuario);
  fijarToken(datos.token);
  await guardar(datos.token, usuario);
  registrarPushEnServidor();
  reintentarCierresPendientes();
  return { usuario, clienteVinculado: Boolean(datos.clienteVinculado) };
}

/**
 * Cambia la contraseña de la cuenta en sesión (POST /auth/clave, responde 204).
 * El servidor cierra las sesiones de los otros dispositivos; esta sigue abierta con
 * el mismo token. Si la actual no coincide responde VALIDACION en "claveActual".
 *
 * También borra los tokens push de la cuenta salvo el que se le envía: va el de este
 * celular (si tiene uno), para que los avisos sigan llegando aquí y no a los otros.
 */
export async function cambiarClave({ claveActual, claveNueva }) {
  const pushToken = tokenPushActual();
  const cuerpo = pushToken ? { claveActual, claveNueva, pushToken } : { claveActual, claveNueva };
  await pedir('/auth/clave', { metodo: 'POST', cuerpo });
}

/**
 * Recupera la sesión guardada al abrir la app. Devuelve el usuario, o null si no
 * había sesión o el token ya no sirve.
 *
 * Con token y usuario guardados entra en el acto, sin red: después hay que llamar
 * a confirmarSesion(). Si falta el usuario (o está dañado) lo pide al servidor y,
 * si no hay conexión, lanza el error para que la app ofrezca "Reintentar".
 */
export async function restaurarSesion() {
  reintentarCierresPendientes(); // en segundo plano, haya o no sesión guardada
  const token = await leerTokenGuardado();
  if (!token) return null;
  fijarToken(token);
  tokenPushGuardado = await leerPushGuardado();
  const guardado = await leerUsuarioGuardado();
  if (guardado) return guardado;
  try {
    return await confirmarSesion();
  } catch (e) {
    if (e.codigo === 'SESION_EXPIRADA') return null;
    fijarToken(null);
    throw e;
  }
}

/**
 * Comprueba la sesión abierta con el servidor y devuelve el usuario actualizado.
 * Si el token ya no sirve lo borra y lanza SESION_EXPIRADA; con cualquier otra
 * falla la sesión sigue abierta. Devuelve null si mientras tanto se cerró.
 */
export async function confirmarSesion() {
  const token = obtenerToken();
  if (!token) return null;
  let datos;
  try {
    datos = await pedir('/auth/yo');
  } catch (e) {
    // pedir() ya olvidó el token; si entró otra persona, hay uno nuevo que no se toca
    if (e.codigo === 'SESION_EXPIRADA' && !obtenerToken()) await borrarSesionGuardada();
    throw e;
  }
  if (obtenerToken() !== token) return null; // sin esto se volvería a guardar una sesión ya cerrada
  const usuario = usuarioDesdeServidor(datos.usuario);
  await guardar(token, usuario); // por si cambió el nombre o el rol
  registrarPushEnServidor();
  return usuario;
}

/**
 * Cierra la sesión. Nunca falla: aunque el servidor no responda, la sesión local se cierra.
 *
 * 1. El cierre se anota como pendiente antes de enviarlo: si la app se cierra mientras
 *    espera, se reintenta al abrirla.
 * 2. POST /auth/logout con { pushToken } (si este celular registró uno): el servidor
 *    revoca el token de Sanctum y da de baja ese token push (responde 204).
 * 3. La sesión local se borra sin esperar la respuesta (puede tardar hasta 70 s): si se
 *    borrara al final, se llevaría la sesión de quien haya entrado mientras tanto.
 * 4. Con 204 o 401 el cierre deja de estar pendiente. Si el servidor no se enteró (sin
 *    red, sin respuesta, error 5xx) queda para reintentarCierresPendientes y, si nadie
 *    entró mientras tanto, se invalida el registro push del celular: así no llegan
 *    avisos de la cuenta que salió. La próxima cuenta que entre obtiene uno nuevo.
 */
export async function cerrarSesion() {
  const token = obtenerToken();
  if (!token) {
    await borrarSesionGuardada();
    return;
  }
  const cierre = { token, pushToken: tokenPushRegistrado || tokenPushGuardado || null, fecha: Date.now() };
  enviando.add(token);
  let avisado = false;
  try {
    const anotado = anotarPendiente(cierre);
    const aviso = avisarCierre(cierre);
    await borrarSesionGuardada(); // también olvida el token push
    await anotado;
    avisado = await aviso;
    if (avisado) await quitarPendientes([token]);
  } finally {
    enviando.delete(token);
  }
  if (!avisado && !obtenerToken()) await olvidarRegistroPush();
}
