/**
 * useAvisoRecibido — Relee los datos cuando llega un aviso del servidor con la app abierta.
 *
 * Así la tienda ve el pedido nuevo, y el cliente el cambio de estado, sin deslizar ni
 * cambiar de pestaña. Los avisos que publica la propia app se pasan por alto: no
 * cuentan nada que la pantalla no tenga ya.
 */
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import useFuncionEstable from '../estado/useFuncionEstable';
import { ES_WEB } from '../services/notificaciones';

const TIPOS_LOCALES = ['solicitud_registrada', 'prueba'];

export default function useAvisoRecibido(recargar) {
  const releer = useFuncionEstable(recargar);

  useEffect(() => {
    if (ES_WEB) return undefined;
    const suscripcion = Notifications.addNotificationReceivedListener((aviso) => {
      const { tipo } = aviso.request.content.data || {};
      if (!tipo || TIPOS_LOCALES.includes(tipo)) return;
      releer().catch(() => {}); // Sin conexión se ve lo último leído
    });
    return () => suscripcion.remove();
  }, [releer]);
}
