/**
 * vencimiento.test.js — Fecha de vencimiento y stock mínimo, con la app completa.
 *
 * Las fechas se arman a partir de hoy (calendario del celular), así la prueba no
 * depende del día en que se corra.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import App from '../../App';
import { guardarCopia } from '../services/baseDatos';
import * as calendario from '../services/calendario';
import { ErrorNegocio } from '../services/errores';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import { fechaLocal, formatearFecha } from '../utils/vencimiento';
import { ADMIN, ANA, crearCuenta, crearProducto } from './datos';
import { vaciarBases } from './sqliteDeNode';

let mockToque = null; // Aviso tocado con la app cerrada
jest.mock('../services/tienda');
jest.mock('../services/sesion');
jest.mock('../services/notificaciones');
let mockHayCalendario = false; // true = Android, con calendario del sistema
jest.mock('../services/calendario', () => ({
  __esModule: true,
  get HAY_CALENDARIO() {
    return mockHayCalendario;
  },
  elegirFecha: jest.fn(),
}));
jest.mock('expo-sqlite', () => jest.requireActual('./sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('./redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  getLastNotificationResponse: () => mockToque,
  clearLastNotificationResponse: () => {
    mockToque = null;
  },
}));

// Día fijo: 13/12/2026 a las 15:00 en la tienda (UTC-5, ver jest.config.js). Solo se
// simula la fecha; los temporizadores siguen siendo reales.
const AHORA = new Date('2026-12-13T15:00:00-05:00');
jest.useFakeTimers({
  now: AHORA,
  doNotFake: [
    'setTimeout',
    'clearTimeout',
    'setInterval',
    'clearInterval',
    'setImmediate',
    'clearImmediate',
    'nextTick',
    'queueMicrotask',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'requestIdleCallback',
    'cancelIdleCallback',
    'hrtime',
    'performance',
  ],
});
afterAll(() => jest.useRealTimers());

const DIA = 24 * 60 * 60 * 1000;
const enDias = (n) => fechaLocal(new Date(AHORA.getTime() + n * DIA));

const tocar = (nombre) => fireEvent.press(screen.getByRole('button', { name: nombre }));
const pestana = (nombre) => fireEvent.press(screen.getByRole('tab', { name: nombre }));
const escribir = (nombre, valor) => fireEvent.changeText(screen.getByLabelText(nombre), valor);
const chip = (nombre) => screen.getByRole('radio', { name: nombre });
const avisoTocado = (data) => ({ notification: { request: { content: { data } } } });

const PRODUCTOS = [
  crearProducto({ id: '1', nombre: 'Yogur', fechaVencimiento: enDias(0), stockMinimo: null }),
  crearProducto({ id: '2', nombre: 'Queso', fechaVencimiento: enDias(-2) }),
  crearProducto({ id: '3', nombre: 'Leche', fechaVencimiento: enDias(5) }),
  crearProducto({ id: '4', nombre: 'Arroz', fechaVencimiento: null }),
  crearProducto({ id: '5', nombre: 'Atún', fechaVencimiento: enDias(60) }),
  crearProducto({ id: '6', nombre: 'Café', stock: 8, stockMinimo: 10 }),
];

async function abrir(usuario = ADMIN, productos = PRODUCTOS) {
  sesion.restaurarSesion.mockResolvedValue(usuario);
  tienda.listarProductos.mockResolvedValue(productos);
  await render(<App />);
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  vaciarBases();
  mockToque = null;
  AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
  sesion.cerrarSesion.mockResolvedValue(undefined);
  tienda.listarSolicitudes.mockResolvedValue([]);
  tienda.listarPagos.mockResolvedValue([]);
  tienda.listarClientes.mockResolvedValue([]);
  tienda.obtenerMiCuenta.mockResolvedValue(crearCuenta());
  tienda.obtenerEstadisticas.mockResolvedValue({ dias: [], totales: { pedidos: 0, entregados: 0, ventas: 0 } });
});

describe('inventario', () => {
  it('etiqueta vencido, vence hoy y vence en N días; stock bajo según su mínimo', async () => {
    await abrir();
    await pestana('Inventario');
    expect(screen.getByText('Vence hoy')).toBeOnTheScreen();
    expect(screen.getByText('Vencido')).toBeOnTheScreen();
    expect(screen.getByText('Vence en 5 días')).toBeOnTheScreen();
    expect(screen.getByText(`Vence el ${formatearFecha(enDias(60))}`)).toBeOnTheScreen();
    // Café tiene 8 y su mínimo es 10: stock bajo aunque el de la tienda sea 3
    expect(screen.getByText('Quedan 8')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Editar Yogur, \$1\.50, Vence hoy$/ })).toBeOnTheScreen();
  });

  it('el filtro Por vencer deja solo los que vencen pronto o ya vencieron, el más urgente primero', async () => {
    await abrir();
    await pestana('Inventario');
    await fireEvent.press(chip('Por vencer, 3'));
    const nombres = screen.getAllByRole('button', { name: /^Editar / }).map((b) => b.props.accessibilityLabel.split(',')[0]);
    expect(nombres).toEqual(['Editar Queso', 'Editar Yogur', 'Editar Leche']);

    await fireEvent.press(chip('Por reponer, 1'));
    expect(screen.getByRole('button', { name: /^Editar Café/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Editar Yogur/ })).toBeNull();
  });

  it('sin productos por vencer lo dice y ofrece ver todos', async () => {
    await abrir(ADMIN, [crearProducto({ nombre: 'Arroz' })]);
    await pestana('Inventario');
    await fireEvent.press(chip('Por vencer, 0'));
    expect(screen.getByText('Nada por vencer')).toBeOnTheScreen();
    await tocar('Ver todos');
    expect(chip('Todos, 1').props.accessibilityState.selected).toBe(true);
  });
});

describe('formulario', () => {
  it('alta con fecha y stock mínimo; las barras se agregan al escribir', async () => {
    tienda.agregarProducto.mockResolvedValue({ producto: crearProducto({ id: '9' }), errorFoto: null });
    await abrir(ADMIN, []);
    await pestana('Inventario');
    await tocar('Agregar producto nuevo');
    await escribir('Nombre', 'Yogur');
    await escribir('Precio', '1.20');
    await escribir('Stock inicial', '4');
    await escribir('Fecha de vencimiento · opcional', '20122030');
    expect(screen.getByLabelText('Fecha de vencimiento · opcional').props.value).toBe('20/12/2030');
    await escribir('Stock mínimo · opcional', '6');
    await tocar('Agregar producto');
    expect(tienda.agregarProducto).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Yogur', fechaVencimiento: '2030-12-20', stockMinimo: 6 })
    );
  });

  it('fecha vacía = sin fecha; una fecha pasada se acepta y se ve "Vencido"', async () => {
    tienda.agregarProducto.mockResolvedValue({ producto: crearProducto({ id: '9' }), errorFoto: null });
    await abrir(ADMIN, []);
    await pestana('Inventario');
    await tocar('Agregar producto nuevo');
    await escribir('Nombre', 'Pan');
    await escribir('Precio', '0.25');
    await escribir('Stock inicial', '3');
    expect(screen.getByText('Sin fecha: no se avisa el vencimiento.')).toBeOnTheScreen();
    await escribir('Fecha de vencimiento · opcional', formatearFecha(enDias(-1)));
    expect(screen.getByText('Vencido')).toBeOnTheScreen();
    await tocar('Quitar fecha de vencimiento · opcional');
    await tocar('Agregar producto');
    expect(tienda.agregarProducto).toHaveBeenCalledWith(expect.objectContaining({ fechaVencimiento: null, stockMinimo: null }));
  });

  it('una fecha que no existe no se envía y el error queda junto al campo', async () => {
    await abrir(ADMIN, []);
    await pestana('Inventario');
    await tocar('Agregar producto nuevo');
    await escribir('Nombre', 'Pan');
    await escribir('Precio', '0.25');
    await escribir('Stock inicial', '3');
    await escribir('Fecha de vencimiento · opcional', '31/02/2030');
    await tocar('Agregar producto');
    expect(screen.getByText('Esa fecha no existe')).toBeOnTheScreen();
    expect(tienda.agregarProducto).not.toHaveBeenCalled();
  });

  it('al editar quita la fecha; el rechazo del servidor sale junto a su campo', async () => {
    const queso = PRODUCTOS[1];
    tienda.editarProducto
      .mockRejectedValueOnce(
        Object.assign(new ErrorNegocio('VALIDACION', 'Datos inválidos'), {
          detalles: [{ campo: 'stockMinimo', mensaje: 'El stock mínimo debe estar entre 0 y 100000.' }],
        })
      )
      .mockResolvedValueOnce({ producto: queso, errorFoto: null });
    await abrir();
    await pestana('Inventario');
    await tocar(/^Editar Queso/);
    expect(screen.getByLabelText('Fecha de vencimiento · opcional').props.value).toBe(formatearFecha(queso.fechaVencimiento));
    await escribir('Stock mínimo · opcional', '5');
    await tocar('Guardar cambios');
    expect(screen.getByText('El stock mínimo debe estar entre 0 y 100000.')).toBeOnTheScreen();

    await tocar('Quitar fecha de vencimiento · opcional');
    await tocar('Guardar cambios');
    expect(tienda.editarProducto).toHaveBeenLastCalledWith('2', { fechaVencimiento: null, stockMinimo: 5 });
  });

  it('en Android elige la fecha en el calendario del sistema', async () => {
    mockHayCalendario = true;
    calendario.elegirFecha.mockResolvedValue(new Date(2030, 0, 15, 12));
    try {
      await abrir(ADMIN, []);
      await pestana('Inventario');
      await tocar('Agregar producto nuevo');
      await tocar('Elegir fecha de vencimiento · opcional en el calendario');
      expect(screen.getByLabelText('Fecha de vencimiento · opcional').props.value).toBe('15/01/2030');
    } finally {
      mockHayCalendario = false;
    }
  });
});

describe('copia sin conexión', () => {
  it('guarda los campos nuevos y una copia vieja sin ellos no rompe', async () => {
    // Copia guardada por una versión anterior: los productos no tienen los campos
    const viejo = { id: '1', nombre: 'Arroz', codigoBarras: null, precio: 1.5, stock: 2, imagen: null, ubicacion: null };
    await guardarCopia(ADMIN.id, { productos: [viejo], solicitudes: [], comprobantes: [], clientes: [], cuenta: null });
    sesion.restaurarSesion.mockResolvedValue(ADMIN);
    tienda.listarProductos.mockRejectedValue(new ErrorNegocio('SIN_CONEXION', 'No hay conexión con el servidor'));
    await render(<App />);
    await pestana('Inventario');
    expect(screen.getByRole('button', { name: /^Editar Arroz/ })).toBeOnTheScreen();
    expect(screen.getByText('Quedan 2')).toBeOnTheScreen();
    await fireEvent.press(chip('Por vencer, 0'));
    expect(screen.getByText('Nada por vencer')).toBeOnTheScreen();
  });

  it('la fecha y el mínimo quedan en la copia y se ven sin conexión', async () => {
    await abrir();
    await screen.findByText('Valor del inventario');
    await act(async () => {
      await screen.unmount();
    });
    tienda.listarProductos.mockRejectedValue(new ErrorNegocio('SIN_CONEXION', 'No hay conexión con el servidor'));
    await render(<App />);
    await pestana('Inventario');
    expect(screen.getByText('Vence hoy')).toBeOnTheScreen();
    expect(screen.getByText('Quedan 8')).toBeOnTheScreen();
  });
});

describe('inicio y avisos', () => {
  it('Inicio muestra los más urgentes y lleva al inventario filtrado', async () => {
    await abrir();
    expect(screen.getByText('Por vencer · 3')).toBeOnTheScreen();
    await tocar('Ver los productos por vencer en el inventario');
    expect(chip('Por vencer, 3').props.accessibilityState.selected).toBe(true);
  });

  it('tocar "Productos por vencer" con la app cerrada abre Inventario filtrado', async () => {
    mockToque = avisoTocado({ tipo: 'productos_por_vencer', cantidad: 3 });
    await abrir();
    expect(chip('Por vencer, 3').props.accessibilityState.selected).toBe(true);
    expect(screen.queryByRole('button', { name: /^Editar Arroz/ })).toBeNull();
  });

  it('el cliente que toca "Tu pedido está por vencer" llega a Mis solicitudes', async () => {
    mockToque = avisoTocado({ tipo: 'reserva_por_vencer', reservaId: 7 });
    await abrir(ANA);
    expect(screen.getByRole('tab', { name: /Mis solicitudes/, selected: true })).toBeOnTheScreen();
  });
});
