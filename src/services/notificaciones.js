/**
 * notificaciones.js — Todo lo relacionado con notificaciones (locales y push).
 *
 * Se separa de las pantallas para que cualquier parte de la app pueda avisar
 * algo (por ejemplo, useSolicitudesCliente al confirmar una solicitud) sin repetir código.
 *
 * Dos conceptos distintos:
 * - Notificación LOCAL: la propia app la programa en el celular. No necesita servidor.
 * - Notificación PUSH: un servidor la envía a Expo Push Service → Firebase (FCM) → el celular.
 *   Para recibirla se necesita el ExpoPushToken del dispositivo y una development build
 *   (en Expo Go para Android las push remotas no funcionan desde el SDK 53).
 *
 * En web no hay notificaciones nativas: cada función devuelve un resultado
 * "no soportado" sin llamar a las APIs nativas, así la app no se rompe en el navegador.
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const ES_WEB = Platform.OS === 'web';
const CANAL = 'default'; // El servidor envía sus avisos a este mismo canal
const NO_SOPORTADO = 'Las notificaciones solo funcionan en un celular Android';

// Qué hacer cuando llega una notificación con la app ABIERTA (primer plano).
// Sin este handler la notificación llega, pero no se muestra.
if (!ES_WEB) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, // Mostrar el aviso arriba de la pantalla
      shouldShowList: true, // Dejarlo en el centro de notificaciones
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Crea el canal de Android donde se publican los avisos.
 * En Android 13+ el permiso solo se puede pedir si ya existe al menos un canal,
 * por eso se llama ANTES de pedir permisos.
 */
export async function crearCanalAndroid() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CANAL, {
    name: 'Avisos de Mano Poderosa',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
  });
}

/**
 * Pide permisos y obtiene el ExpoPushToken del dispositivo.
 * Devuelve { ok, token, mensaje } en lugar de lanzar errores, para que la
 * pantalla solo tenga que mostrar el mensaje.
 */
export async function registrarParaPush() {
  if (ES_WEB) return { ok: false, mensaje: NO_SOPORTADO };

  try {
    // 1. Canal primero (requisito de Android 13+)
    await crearCanalAndroid();

    // 2. Revisamos el permiso actual y solo lo pedimos si todavía no se concedió
    const actual = await Notifications.getPermissionsAsync();
    let concedido = actual.granted;
    let puedePreguntar = actual.canAskAgain !== false;
    if (!concedido && puedePreguntar) {
      const nuevo = await Notifications.requestPermissionsAsync();
      concedido = nuevo.granted;
      puedePreguntar = nuevo.canAskAgain !== false;
    }
    if (!concedido) {
      // bloqueado: el sistema ya no vuelve a preguntar (solo se cambia en los ajustes)
      return { ok: false, bloqueado: !puedePreguntar, mensaje: 'Permiso denegado; actívalo en los ajustes del teléfono' };
    }

    // 3. El projectId lo asigna EAS (eas init) y se guarda en app.json → extra.eas.projectId
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      return { ok: false, mensaje: 'Falta extra.eas.projectId: ejecuta eas init' };
    }

    // 4. Pedimos el token a Expo (necesita Internet y los servicios de Google: un
    //    emulador también los puede tener)
    const resultado = await Notifications.getExpoPushTokenAsync({ projectId });
    return { ok: true, token: resultado.data, mensaje: 'Token obtenido correctamente' };
  } catch (e) {
    console.log('Error al registrar para push:', e);
    return { ok: false, mensaje: `Error: ${e.message}` };
  }
}

/** true si la persona ya permitió los avisos. No pregunta nada. */
export async function avisosPermitidos() {
  if (ES_WEB) return false;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Invalida el registro push de este celular (borra su token de Firebase): el
 * ExpoPushToken anterior deja de recibir avisos. Se usa al cerrar sesión sin poder
 * avisarle al servidor. Nunca lanza: sin Firebase configurado solo lo registra.
 */
export async function olvidarRegistroPush() {
  if (ES_WEB) return;
  try {
    await Notifications.unregisterForNotificationsAsync();
  } catch (e) {
    console.log('No se pudo invalidar el registro push:', e);
  }
}

/**
 * Muestra una notificación local inmediata. En Android el trigger lleva solo el canal:
 * con null saldría por un canal genérico, sin el nombre ni la importancia del nuestro.
 */
export async function notificarLocal({ title, body, data = {} }) {
  if (ES_WEB) return { ok: false, mensaje: NO_SOPORTADO };

  try {
    await crearCanalAndroid();
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data },
      trigger: Platform.OS === 'android' ? { channelId: CANAL } : null,
    });
    return { ok: true, mensaje: 'Notificación local enviada' };
  } catch (e) {
    console.log('Error en notificación local:', e);
    return { ok: false, mensaje: `Error: ${e.message}` };
  }
}

/**
 * Avisa que una solicitud se registró con éxito.
 * Solo se llama DESPUÉS de guardar la solicitud. No pide permiso en medio del
 * flujo: si el usuario todavía no lo concedió (pantalla Avisos), no hace nada.
 */
export async function notificarSolicitudRegistrada(codigo) {
  if (ES_WEB) return;

  try {
    const permiso = await Notifications.getPermissionsAsync();
    if (!permiso.granted) return;

    await notificarLocal({
      title: 'Solicitud registrada',
      body: `Tu código de retiro es ${codigo}. Retira tu pedido en la tienda.`,
      data: { pantalla: 'misSolicitudes', tipo: 'solicitud_registrada' },
    });
  } catch (e) {
    // Un fallo del aviso nunca debe romper la solicitud, solo lo registramos
    console.log('No se pudo notificar la solicitud:', e);
  }
}

/**
 * Oculta la parte central del token para poder sacar capturas sin exponerlo.
 * "ExponentPushToken[abcdefghijklmnop]" → "ExponentPushToken[abcd…mnop]"
 */
export function ocultarToken(token) {
  if (!token) return '';
  const coincide = token.match(/^(.*\[)(.*)(\])$/);
  if (!coincide) return `${token.slice(0, 6)}…${token.slice(-4)}`;
  const [, inicio, valor, fin] = coincide;
  if (valor.length <= 8) return `${inicio}…${fin}`;
  return `${inicio}${valor.slice(0, 4)}…${valor.slice(-4)}${fin}`;
}
