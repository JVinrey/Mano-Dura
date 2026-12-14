/**
 * AvisosScreen.test.js — Pantalla Avisos del administrador: estado de los avisos en
 * este celular, qué avisos recibe y los que llegaron (tocarlos lleva a su pantalla).
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

import App from '../../App';
import { ADMIN, crearProducto } from '../pruebas/datos';
import { vaciarBases } from '../pruebas/sqliteDeNode';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import AvisosScreen from './AvisosScreen';

const mockOyentes = { recibida: [], tocada: [] };
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: (oyente) => {
    mockOyentes.recibida.push(oyente);
    return { remove: () => mockOyentes.recibida.splice(mockOyentes.recibida.indexOf(oyente), 1) };
  },
  addNotificationResponseReceivedListener: (oyente) => {
    mockOyentes.tocada.push(oyente);
    return { remove: () => mockOyentes.tocada.splice(mockOyentes.tocada.indexOf(oyente), 1) };
  },
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => {},
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  AndroidImportance: { MAX: 5 },
}));
jest.mock('expo-constants', () => ({ expoConfig: { extra: { eas: { projectId: 'p1' }, pushConfigurado: true } } }));
jest.mock('../services/tienda');
jest.mock('../services/sesion');
jest.mock('expo-sqlite', () => jest.requireActual('../pruebas/sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('../pruebas/redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

// El primer dibujo de la pantalla carga muchos módulos: en una máquina lenta pasa de 5 s
jest.setTimeout(30000);

const permiso = (granted, canAskAgain = true) => ({ granted, canAskAgain, status: granted ? 'granted' : 'denied' });
const notificacion = (id, title, body, data) => ({ date: Date.now(), request: { identifier: id, content: { title, body, data } } });
const llegar = (n) => act(async () => mockOyentes.recibida.forEach((oyente) => oyente(n)));

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockOyentes.recibida.length = 0;
  mockOyentes.tocada.length = 0;
  Notifications.getPermissionsAsync.mockReset();
  Notifications.requestPermissionsAsync.mockReset();
  Notifications.getExpoPushTokenAsync.mockReset();
});
afterEach(() => jest.restoreAllMocks());

describe('estado en este celular', () => {
  it('con permiso y celular registrado: activos, sin token a la vista ni pruebas', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(true));
    await render(<AvisosScreen tokenInicial="ExponentPushToken[abcdefghijklmnop]" />);
    expect(await screen.findByText('Activos')).toBeOnTheScreen();
    expect(screen.getByText('Te llegan aunque la app esté cerrada.')).toBeOnTheScreen();
    expect(screen.queryByText(/ExponentPushToken/)).toBeNull();
    expect(screen.queryByText(/Mostrar completo|Probar notificación|token/i)).toBeNull();
  });

  it('sin permiso ofrece activarlos y entrega el token para registrarlo en el servidor', async () => {
    const onTokenObtenido = jest.fn();
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(false));
    Notifications.requestPermissionsAsync.mockResolvedValue(permiso(true));
    Notifications.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[nuevo]' });
    await render(<AvisosScreen onTokenObtenido={onTokenObtenido} />);
    expect(await screen.findByText('Desactivados')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Activar avisos' }));
    expect(onTokenObtenido).toHaveBeenCalledWith('ExponentPushToken[nuevo]');
    expect(screen.getByText('Activos')).toBeOnTheScreen();
  });

  it('bloqueados para siempre: ofrece abrir los ajustes', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(false, false));
    await render(<AvisosScreen />);
    await screen.findByText('Desactivados');
    await fireEvent.press(screen.getByRole('button', { name: 'Activar avisos' }));
    expect(screen.getByText('Bloqueados')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Abrir ajustes' })).toBeOnTheScreen();
  });

  it('permitidos pero sin registrar en la tienda: ofrece registrar este celular', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(true));
    await render(<AvisosScreen tokenInicial="" />);
    expect(await screen.findByText('Sin registrar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Registrar este celular' })).toBeOnTheScreen();
  });

  it('un error técnico al activar se cuenta en palabras simples', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(true));
    Notifications.getExpoPushTokenAsync.mockRejectedValue(new Error('SERVICE_NOT_AVAILABLE'));
    await render(<AvisosScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar este celular' }));
    expect(screen.getByText('No se pudieron activar los avisos. Revisa tu conexión e intenta de nuevo.')).toBeOnTheScreen();
    expect(screen.queryByText(/SERVICE_NOT_AVAILABLE/)).toBeNull();
  });

  it('una respuesta tardía de la lectura inicial no pisa lo que dijo Activar', async () => {
    let responderLectura;
    Notifications.getPermissionsAsync
      .mockReturnValueOnce(new Promise((resolver) => (responderLectura = resolver)))
      .mockResolvedValueOnce(permiso(false, false));
    await render(<AvisosScreen />);
    await act(async () => {});
    // Mientras tanto se ve "Revisando": todavía no se sabe
    expect(screen.getByText('Revisando')).toBeOnTheScreen();
    await act(async () => responderLectura(permiso(false)));
    await fireEvent.press(screen.getByRole('button', { name: 'Activar avisos' }));
    expect(screen.getByText('Bloqueados')).toBeOnTheScreen();
  });
});

it('dice qué avisos recibe el administrador', async () => {
  Notifications.getPermissionsAsync.mockResolvedValue(permiso(true));
  await render(<AvisosScreen tokenInicial="t" />);
  expect(screen.getByText('Pedidos nuevos')).toBeOnTheScreen();
  expect(screen.getByText('Comprobantes por revisar')).toBeOnTheScreen();
  expect(screen.getByText('Productos por vencer')).toBeOnTheScreen();
  expect(screen.getByText('Todavía no llegaron avisos desde que abriste la sesión.')).toBeOnTheScreen();
  await act(async () => {});
});

describe('con la app completa', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    vaciarBases();
    AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
    Notifications.getPermissionsAsync.mockResolvedValue(permiso(true));
    sesion.restaurarSesion.mockResolvedValue(ADMIN);
    sesion.tokenPushActual.mockReturnValue('ExponentPushToken[x]');
    tienda.listarProductos.mockResolvedValue([crearProducto({ fechaVencimiento: '2020-01-01' })]);
    tienda.listarSolicitudes.mockResolvedValue([]);
    tienda.listarPagos.mockResolvedValue([]);
    tienda.listarClientes.mockResolvedValue([]);
  });

  it('anota los avisos que llegan aunque se mire otra pestaña; tocar uno lleva a su pantalla', async () => {
    await render(<App />);
    await llegar(notificacion('a1', 'Pedido nuevo', 'Ana pidió 2 productos', { tipo: 'reserva_nueva', reservaId: 7 }));
    await llegar(notificacion('a2', 'Productos por vencer', '1 producto vence pronto', { tipo: 'productos_por_vencer', cantidad: 1 }));
    // Los que publica la propia app no son avisos de la tienda
    await llegar(notificacion('a3', 'Solicitud registrada', 'x', { tipo: 'solicitud_registrada' }));
    // El mismo aviso no se anota dos veces
    await llegar(notificacion('a1', 'Pedido nuevo', 'Ana pidió 2 productos', { tipo: 'reserva_nueva', reservaId: 7 }));

    await fireEvent.press(screen.getByRole('tab', { name: /Avisos/ }));
    expect(screen.getByText('Recibidos · 2')).toBeOnTheScreen();
    expect(screen.queryByText('Solicitud registrada')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: /^Productos por vencer\. 1 producto vence pronto/ }));
    expect(screen.getByRole('radio', { name: 'Por vencer, 1' }).props.accessibilityState.selected).toBe(true);

    await fireEvent.press(screen.getByRole('tab', { name: /Avisos/ }));
    await fireEvent.press(screen.getByRole('button', { name: /^Pedido nuevo\./ }));
    expect(screen.getByRole('tab', { name: /Solicitudes/, selected: true })).toBeOnTheScreen();
  });
});
