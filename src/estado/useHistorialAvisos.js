/**
 * useHistorialAvisos — Los avisos de la tienda que llegaron en esta sesión.
 *
 * Junta los que llegan con la app abierta y los que se tocan desde la barra del
 * sistema (aunque hayan llegado con la app cerrada). Vive en el navegador, no en la
 * pantalla Avisos: así no se pierde lo que llegó mientras se miraba otra pestaña.
 * Solo en memoria: al cerrar la sesión se olvida (el centro de notificaciones del
 * celular conserva los suyos).
 *
 * Los avisos que publica la propia app (solicitud registrada) no se anotan.
 *
 * Devuelve la lista, el más nuevo primero:
 * [{ id, titulo, cuerpo, datos, recibidoEn }]
 */
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';

import { ES_WEB } from '../services/notificaciones';

export const MAXIMO_AVISOS = 20;
const TIPOS_LOCALES = ['solicitud_registrada'];

// Notificación de expo-notifications -> aviso de la lista (null si no corresponde)
export function avisoDesdeNotificacion(notificacion, ahora = Date.now()) {
  const contenido = notificacion?.request?.content;
  const datos = contenido?.data || {};
  if (!contenido || !datos.tipo || TIPOS_LOCALES.includes(datos.tipo)) return null;
  return {
    id: notificacion.request.identifier || `${datos.tipo}-${ahora}`,
    titulo: contenido.title || 'Aviso de la tienda',
    cuerpo: contenido.body || '',
    datos,
    recibidoEn: notificacion.date || ahora,
  };
}

// Agrega al principio sin repetir (el mismo aviso puede llegar y después tocarse)
export function agregarAviso(lista, aviso) {
  if (!aviso || lista.some((a) => a.id === aviso.id)) return lista;
  return [aviso, ...lista].slice(0, MAXIMO_AVISOS);
}

export default function useHistorialAvisos() {
  // El que se tocó con la app cerrada: se lee al crear la lista, antes de que
  // useToqueDeAviso lo atienda y lo borre
  const [avisos, setAvisos] = useState(() =>
    ES_WEB ? [] : agregarAviso([], avisoDesdeNotificacion(Notifications.getLastNotificationResponse()?.notification))
  );

  useEffect(() => {
    if (ES_WEB) return undefined;
    const anotar = (notificacion) => setAvisos((lista) => agregarAviso(lista, avisoDesdeNotificacion(notificacion)));
    const recibida = Notifications.addNotificationReceivedListener(anotar);
    const tocada = Notifications.addNotificationResponseReceivedListener((respuesta) => anotar(respuesta.notification));
    return () => {
      recibida.remove();
      tocada.remove();
    };
  }, []);

  return avisos;
}
