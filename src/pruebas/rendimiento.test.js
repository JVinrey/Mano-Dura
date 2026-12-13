/**
 * rendimiento.test.js — Cuenta cuántas filas se vuelven a dibujar en cada acción.
 *
 * Cada fila de producto dibuja una Miniatura y cada fila de solicitud una
 * Etiqueta con su estado: se cuentan esas piezas. Con listas de 100 elementos,
 * FlatList monta 10 filas al empezar (initialNumToRender), así que "10" significa
 * que se redibujó todo lo visible. Las pruebas fijan el máximo aceptable.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import App from '../../App';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import { ESTADOS } from '../utils/solicitudes';
import { ADMIN, ANA, crearProducto, crearSolicitud } from './datos';

let mockDibujos = 0;
jest.mock('../components/ui/Miniatura', () => () => {
  mockDibujos += 1;
  return null;
});
jest.mock('../components/ui/Etiqueta', () => () => {
  mockDibujos += 1;
  return null;
});
jest.mock('../services/tienda');
jest.mock('../services/sesion');
jest.mock('../services/notificaciones');
jest.mock('expo-sqlite', () => jest.requireActual('./sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('./redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => {},
}));

const CANTIDAD = 100;
const indices = Array.from({ length: CANTIDAD }, (_, i) => String(i + 1));

// Cuenta los dibujos que provoca una acción
async function medir(accion) {
  mockDibujos = 0;
  await accion();
  return mockDibujos;
}

async function abrirComo(usuario) {
  // El servidor devuelve objetos nuevos en cada lectura, como pasa con fetch
  const stock = { 1: 10 };
  tienda.cambiarStock.mockImplementation(async (id, delta) => {
    stock[id] += delta;
  });
  tienda.listarProductos.mockImplementation(async () =>
    indices.map((id) => crearProducto({ id, nombre: `Producto ${id}`, stock: stock[id] ?? 10 }))
  );
  tienda.listarSolicitudes.mockImplementation(async () =>
    indices.map((id) => crearSolicitud({ id: Number(id), estado: ESTADOS.LISTA, creadaEn: 1000 - Number(id) }))
  );
  tienda.listarPagos.mockResolvedValue([]);
  tienda.listarClientes.mockResolvedValue([]);
  tienda.obtenerMiCuenta.mockResolvedValue({ deuda: 0, limiteCredito: 50, movimientos: [] });
  sesion.restaurarSesion.mockResolvedValue(usuario);
  await render(<App />);
}

const pestana = (nombre) => fireEvent.press(screen.getByRole('tab', { name: nombre }));
const resultados = {};
afterAll(() => {
  if (process.env.MEDIR) console.log(JSON.stringify(resultados, null, 2));
});

it('catálogo: agregar un producto redibuja solo su fila', async () => {
  await abrirComo(ANA);
  const dibujos = await medir(() => fireEvent.press(screen.getByLabelText('Agregar Producto 1 a la solicitud')));
  resultados['Agregar al carrito'] = dibujos;
  expect(dibujos).toBeLessThanOrEqual(1);
});

it('inventario: escribir en el formulario no redibuja la lista', async () => {
  await abrirComo(ADMIN);
  await pestana('Inventario');
  await fireEvent.press(screen.getByLabelText('Agregar producto nuevo'));
  const dibujos = await medir(async () => {
    for (const texto of ['P', 'Pa', 'Pan']) await fireEvent.changeText(screen.getByLabelText('Nombre'), texto);
  });
  resultados['Escribir 3 letras en el alta de producto'] = dibujos;
  expect(dibujos).toBe(0);
});

it('inventario: sumar stock y releer del servidor redibuja solo la fila que cambió', async () => {
  await abrirComo(ADMIN);
  await pestana('Inventario');
  const dibujos = await medir(() => fireEvent.press(screen.getByLabelText('Sumar 1 unidad a Producto 1')));
  resultados['Sumar 1 al stock (con recarga)'] = dibujos;
  expect(screen.getByText('11')).toBeOnTheScreen();
  expect(dibujos).toBeLessThanOrEqual(1);
});

it('solicitudes: escribir un código redibuja solo esa tarjeta', async () => {
  await abrirComo(ADMIN);
  await pestana('Solicitudes');
  const dibujos = await medir(async () => {
    for (const texto of ['4', '48', '482', '4821']) {
      await fireEvent.changeText(screen.getAllByLabelText('Código de retiro')[0], texto);
    }
  });
  resultados['Escribir un código de 4 dígitos'] = dibujos;
  expect(dibujos).toBeLessThanOrEqual(4);
});
