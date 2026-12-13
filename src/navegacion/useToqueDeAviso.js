/**
 * useToqueDeAviso — Lleva a la pantalla correcta al tocar una notificación.
 *
 * alTocar recibe los datos del aviso ({ tipo, pantalla }). Cada navegador decide
 * qué avisos le corresponden y pasa por alto los del otro rol.
 *
 * Si la app estaba cerrada, el toque ocurre antes de que exista esta pantalla:
 * por eso también se revisa el último aviso tocado, y se borra para no repetirlo.
 */
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import useFuncionEstable from '../estado/useFuncionEstable';
import { ES_WEB } from '../services/notificaciones';

export default function useToqueDeAviso(alTocar) {
  const atender = useFuncionEstable(alTocar);

  useEffect(() => {
    if (ES_WEB) return undefined;
    const procesar = (respuesta) => {
      Notifications.clearLastNotificationResponse();
      atender(respuesta.notification.request.content.data || {});
    };
    const pendiente = Notifications.getLastNotificationResponse();
    if (pendiente) procesar(pendiente);
    const suscripcion = Notifications.addNotificationResponseReceivedListener(procesar);
    return () => suscripcion.remove();
  }, [atender]);
}
