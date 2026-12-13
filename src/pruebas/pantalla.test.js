/**
 * pantalla.test.js — Barras del sistema y teclado, con la app completa.
 *
 * Simula un celular Android con navegación de tres botones (48 dp abajo) y la
 * barra de estado (32 dp arriba): nada que se toque puede quedar debajo de ellas.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, StyleSheet } from 'react-native';

import App from '../../App';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import { fijarMargenes } from './areaSegura';
import { ADMIN, ANA, crearProducto } from './datos';
import { vaciarBases } from './sqliteDeNode';

jest.mock('../services/tienda');
jest.mock('../services/sesion');
jest.mock('../services/notificaciones');
jest.mock('expo-sqlite', () => jest.requireActual('./sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('./redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  Camera: { getCameraPermissionsAsync: async () => ({ granted: true, status: 'granted' }) },
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => {},
}));

const estilo = (elemento) => StyleSheet.flatten(elemento.props.style) || {};
// Primer contenedor (hacia arriba) que define ese margen
function conMargen(elemento, propiedad) {
  for (let nodo = elemento; nodo; nodo = nodo.parent) {
    // El de un ScrollView puede estar en el estilo de su contenido
    const contenido = StyleSheet.flatten(nodo.props.contentContainerStyle) || {};
    const valor = estilo(nodo)[propiedad] ?? contenido[propiedad];
    if (valor !== undefined) return valor;
  }
  return undefined;
}
const menu = () => conMargen(screen.getAllByRole('tab')[0], 'paddingBottom');
const contenedoresTeclado = () => screen.queryAllByTestId('contenedor-teclado');

async function abrirComo(usuario) {
  sesion.restaurarSesion.mockResolvedValue(usuario);
  tienda.listarProductos.mockResolvedValue([crearProducto()]);
  tienda.listarSolicitudes.mockResolvedValue([]);
  tienda.listarPagos.mockResolvedValue([]);
  tienda.listarClientes.mockResolvedValue([]);
  tienda.obtenerMiCuenta.mockResolvedValue(null);
  await render(<App />);
}

beforeEach(() => {
  jest.resetAllMocks();
  vaciarBases();
  AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
  fijarMargenes({ top: 32, bottom: 48 });
});
afterAll(() => fijarMargenes());

it('el menú deja el alto de los botones del sistema y la barra superior el de la barra de estado', async () => {
  await abrirComo(ANA);
  expect(menu()).toBe(48);
  expect(conMargen(screen.getByRole('header', { name: 'MANO PODEROSA' }), 'paddingTop')).toBe(32 + 8);
});

it('con gestos (barra casi nula) o en web, el menú conserva un mínimo de aire', async () => {
  fijarMargenes({ top: 0, bottom: 0 });
  await abrirComo(ANA);
  expect(menu()).toBe(12);
});

it('la pantalla de carga deja los márgenes ella misma', async () => {
  sesion.restaurarSesion.mockReturnValue(new Promise(() => {}));
  await render(<App />);
  expect(conMargen(screen.getByText('Cargando…'), 'paddingTop')).toBe(40);
  expect(conMargen(screen.getByText('Cargando…'), 'paddingBottom')).toBe(48);
});

it('el login deja los márgenes y tiene su contenedor de teclado', async () => {
  await abrirComo(null);
  const titulo = screen.getByRole('header', { name: 'Mano Poderosa' });
  expect(conMargen(titulo, 'paddingTop')).toBe(32 + 8);
  // Desde afuera del contenedor del teclado, que usa su propio paddingBottom
  expect(conMargen(contenedoresTeclado()[0].parent, 'paddingBottom')).toBe(48);
  expect(contenedoresTeclado()).toHaveLength(1);
});

it('un solo contenedor de teclado, también con el formulario de producto abierto', async () => {
  await abrirComo(ADMIN);
  expect(contenedoresTeclado()).toHaveLength(1);

  await fireEvent.press(screen.getByRole('tab', { name: 'Inventario' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Agregar producto nuevo' }));
  expect(screen.getByRole('header', { name: 'Nuevo producto' })).toBeOnTheScreen();
  expect(contenedoresTeclado()).toHaveLength(1);
});

it('el escáner tiene su propio contenedor y oculta la cámara mientras se escribe el código', async () => {
  await abrirComo(ADMIN);
  await fireEvent.press(screen.getByRole('tab', { name: 'Inventario' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Escanear código de barras' }));
  expect(contenedoresTeclado()).toHaveLength(2);
  expect(screen.getByText('Pon el código dentro del recuadro')).toBeOnTheScreen();

  await fireEvent(screen.getByLabelText('O escribe el código'), 'focus');
  expect(screen.queryByText('Pon el código dentro del recuadro')).toBeNull();
  await fireEvent(screen.getByLabelText('O escribe el código'), 'blur');
  expect(screen.getByText('Pon el código dentro del recuadro')).toBeOnTheScreen();
});
