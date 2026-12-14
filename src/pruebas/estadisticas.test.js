/**
 * estadisticas.test.js — Gráfico de los últimos 7 días en el Inicio del administrador.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import App from '../../App';
import GraficoSemana from '../components/GraficoSemana';
import { ErrorNegocio } from '../services/errores';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import { fechaLocal } from '../utils/vencimiento';
import { ADMIN, diferida } from './datos';
import { vaciarBases } from './sqliteDeNode';

jest.mock('../services/tienda');
jest.mock('../services/sesion');
jest.mock('../services/notificaciones');
jest.mock('expo-sqlite', () => jest.requireActual('./sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('./redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => {},
}));

const DIA = 24 * 60 * 60 * 1000;
// Siete días que terminan hoy (calendario del celular)
const semana = (valores) =>
  valores.map(([pedidos, entregados, ventas], i) => ({
    fecha: fechaLocal(new Date(Date.now() - (valores.length - 1 - i) * DIA)),
    pedidos,
    entregados,
    ventas,
  }));
const DIAS = semana([
  [1, 0, 0],
  [0, 0, 0],
  [3, 2, 12.5],
  [0, 0, 0],
  [2, 1, 4],
  [0, 0, 0],
  [4, 3, 20.25],
]);
const DATOS = { dias: DIAS, totales: { pedidos: 10, entregados: 6, ventas: 36.75 } };

const sinConexion = () => new ErrorNegocio('SIN_CONEXION', 'No hay conexión con el servidor');
const reintentar = () => fireEvent.press(screen.getByRole('button', { name: 'Reintentar cargar las estadísticas' }));

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  vaciarBases();
  AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
  sesion.restaurarSesion.mockResolvedValue(ADMIN);
  tienda.listarProductos.mockResolvedValue([]);
  tienda.listarSolicitudes.mockResolvedValue([]);
  tienda.listarPagos.mockResolvedValue([]);
  tienda.listarClientes.mockResolvedValue([]);
});

it('pide 7 días y muestra totales, el detalle de hoy y un resumen para lectores de pantalla', async () => {
  tienda.obtenerEstadisticas.mockResolvedValue(DATOS);
  await render(<App />);
  expect(tienda.obtenerEstadisticas).toHaveBeenCalledWith(7);
  expect(screen.getByText('$36.75 vendido · 10 pedidos · 6 entregados')).toBeOnTheScreen();
  expect(screen.getByText(/4 pedidos, 3 entregados, \$20\.25 vendido/)).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Últimos 7 días: 10 pedidos, 6 entregados, \$36\.75 vendido\. Día en que más se vendió: /)).toBeOnTheScreen();
  // "Vendido" incluye lo fiado y los pagos parciales: no es lo cobrado
  expect(screen.queryByText(/cobrad|ingreso|en ventas/i)).toBeNull();
  expect(screen.getByRole('radio', { name: 'Vendido' })).toBeOnTheScreen();
  // Hoy está elegido y se anuncia como tal
  expect(screen.getByRole('button', { name: /^Hoy, .*4 pedidos/, selected: true })).toBeOnTheScreen();
});

it('tocar otro día muestra sus números; el chip cambia de vendido a pedidos', async () => {
  tienda.obtenerEstadisticas.mockResolvedValue(DATOS);
  await render(<App />);
  await fireEvent.press(screen.getByRole('button', { name: /: 3 pedidos, 2 entregados, \$12\.50 vendido$/ }));
  expect(screen.getByText(/3 pedidos, 2 entregados, \$12\.50 vendido/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Pedidos' }));
  expect(screen.getByRole('radio', { name: 'Pedidos' }).props.accessibilityState.selected).toBe(true);
});

it('una semana sin movimiento lo dice', async () => {
  tienda.obtenerEstadisticas.mockResolvedValue({
    dias: semana(Array(7).fill([0, 0, 0])),
    totales: { pedidos: 0, entregados: 0, ventas: 0 },
  });
  await render(<App />);
  expect(screen.getByText('Sin pedidos ni nada vendido en estos días.')).toBeOnTheScreen();
});

it('mientras carga lo dice; el resto del Inicio no espera al gráfico', async () => {
  const espera = diferida();
  tienda.obtenerEstadisticas.mockReturnValue(espera.promesa);
  await render(<App />);
  expect(screen.getByText('Cargando estadísticas…')).toBeOnTheScreen();
  expect(screen.getByText('Valor del inventario')).toBeOnTheScreen();
  espera.resolver(DATOS);
  expect(await screen.findByText('$36.75 vendido · 10 pedidos · 6 entregados')).toBeOnTheScreen();
});

it('sin conexión ofrece reintentar y después muestra el gráfico', async () => {
  tienda.obtenerEstadisticas.mockRejectedValueOnce(sinConexion()).mockResolvedValueOnce(DATOS);
  await render(<App />);
  expect(screen.getByText('Sin conexión: el gráfico se actualiza cuando vuelva la red.')).toBeOnTheScreen();
  await reintentar();
  expect(await screen.findByText('$36.75 vendido · 10 pedidos · 6 entregados')).toBeOnTheScreen();
});

it('un error del servidor (o un servidor sin /estadisticas) muestra su mensaje sin romper Inicio', async () => {
  tienda.obtenerEstadisticas.mockRejectedValue(
    Object.assign(new ErrorNegocio('ERROR_SERVIDOR', 'El servidor respondió con un error (HTTP 404). Intenta de nuevo'), { status: 404 })
  );
  await render(<App />);
  expect(screen.getByText('El servidor respondió con un error (HTTP 404). Intenta de nuevo')).toBeOnTheScreen();
  expect(screen.getByText('Valor del inventario')).toBeOnTheScreen();
});

it('una respuesta sin días no rompe: se ve como error', async () => {
  tienda.obtenerEstadisticas.mockResolvedValue(undefined);
  await render(<App />);
  expect(screen.getByText('No se entendió la respuesta del servidor')).toBeOnTheScreen();
});

it('si falla una relectura se siguen viendo los datos anteriores', async () => {
  await render(
    <GraficoSemana datos={DATOS} estado="listo" error="No hay conexión con el servidor" sinConexion onReintentar={jest.fn()} />
  );
  expect(screen.getByText('$36.75 vendido · 10 pedidos · 6 entregados')).toBeOnTheScreen();
  expect(screen.getByText('Sin conexión: se ven los últimos datos leídos.')).toBeOnTheScreen();
});
