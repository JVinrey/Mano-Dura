import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import NotificacionesPush from './NotificacionesPush';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));

// El primer dibujo de la pantalla carga muchos módulos: en una máquina lenta pasa de 5 s
jest.setTimeout(30000);

const PERMITIDOS = 'Los avisos están permitidos en este celular';
const permiso = (granted, canAskAgain = true) => ({ granted, canAskAgain, status: granted ? 'granted' : 'denied' });

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('Avisos', () => {
  it('si el permiso ya estaba concedido, lo dice al abrir', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(true));
    await render(<NotificacionesPush />);
    expect(await screen.findByText(PERMITIDOS)).toBeOnTheScreen();
    expect(screen.getByText('Activo')).toBeOnTheScreen();
  });

  it('muestra el token que la app ya registró al entrar, oculto', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(true));
    await render(<NotificacionesPush tokenInicial="ExponentPushToken[abcdefghijklmnop]" />);
    expect(await screen.findByText(PERMITIDOS)).toBeOnTheScreen();
    expect(screen.getByText(/ExponentPushToken\[abcd…mnop\]/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Volver a obtener token' })).toBeOnTheScreen();
  });

  it('sin permiso sigue diciendo que todavía no se permitieron', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(false));
    await render(<NotificacionesPush />);
    await act(async () => {});
    expect(screen.getByText('Todavía no se permitieron los avisos')).toBeOnTheScreen();
    expect(screen.getByText('Pendiente')).toBeOnTheScreen();
  });

  it('una respuesta tardía de la lectura inicial no pisa lo que dijo Registrar', async () => {
    let responderLectura;
    Notifications.getPermissionsAsync
      .mockReturnValueOnce(new Promise((resolver) => (responderLectura = resolver)))
      .mockResolvedValueOnce(permiso(false, false));
    await render(<NotificacionesPush />);

    await fireEvent.press(screen.getByRole('button', { name: 'Solicitar permisos y obtener token' }));
    expect(screen.getByText('Permiso denegado; actívalo en los ajustes del teléfono')).toBeOnTheScreen();

    await act(async () => responderLectura(permiso(true)));
    expect(screen.getByText('Permiso denegado; actívalo en los ajustes del teléfono')).toBeOnTheScreen();
    expect(screen.getByText('Error')).toBeOnTheScreen();
    expect(screen.queryByText(PERMITIDOS)).toBeNull();
  });
});
