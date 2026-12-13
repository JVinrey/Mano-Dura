import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { notificarLocal } from './notificaciones';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { MAX: 5 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

describe('notificarLocal', () => {
  const sistema = Platform.OS;
  afterEach(() => {
    Platform.OS = sistema;
  });

  it('en Android publica el aviso en el canal de la app, que crea antes', async () => {
    Platform.OS = 'android';
    const aviso = { title: 'Solicitud registrada', body: 'Código 1001', data: { pantalla: 'misSolicitudes' } };

    await expect(notificarLocal(aviso)).resolves.toMatchObject({ ok: true });

    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith('default', expect.any(Object));
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: aviso,
      trigger: { channelId: 'default' },
    });
  });
});
