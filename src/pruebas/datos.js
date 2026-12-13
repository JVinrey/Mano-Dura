/**
 * datos.js — Datos de ejemplo para las pruebas de interfaz (no los usa la app).
 *
 * Tienen la forma que devuelven tienda.js y sesion.js, ya traducida por mapeos.js.
 */
import { ESTADOS } from '../utils/solicitudes';

export const ANA = { id: '2', nombre: 'Ana', rol: 'cliente', correo: 'ana@correo.com', clienteId: '1' };
export const LUIS = { id: '3', nombre: 'Luis', rol: 'cliente', correo: 'luis@correo.com', clienteId: '2' };
export const ADMIN = { id: '1', nombre: 'Dueño', rol: 'admin', correo: 'admin@correo.com', clienteId: null };

export const crearProducto = (datos = {}) => ({
  id: '1',
  nombre: 'Arroz',
  codigoBarras: null,
  precio: 1.5,
  stock: 10,
  imagen: null,
  ubicacion: null,
  ...datos,
});

export const crearSolicitud = (datos = {}) => ({
  id: 7,
  cliente: '1',
  clienteNombre: 'Ana',
  estado: ESTADOS.PENDIENTE,
  codigo: '4821',
  nota: '',
  total: 3,
  formaPago: null,
  creadaEn: Date.parse('2026-12-10T10:00:00Z'),
  actualizadaEn: Date.parse('2026-12-10T10:00:00Z'),
  venceEn: null,
  items: [{ productoId: '1', nombre: 'Arroz', precio: 1.5, cantidad: 2 }],
  ...datos,
});

export const crearCliente = (datos = {}) => ({
  id: '1',
  nombre: 'Ana',
  telefono: '0990000001',
  correo: null,
  tieneCuenta: true,
  limitePersonalizado: null,
  limiteCredito: 50,
  deuda: 5,
  creadoEn: null,
  movimientos: [],
  ...datos,
});

export const crearComprobante = (datos = {}) => ({
  id: '9',
  clienteId: '1',
  clienteNombre: 'Ana',
  clienteTelefono: '',
  monto: 4,
  estado: 'por_aprobar',
  nota: '',
  motivoRechazo: '',
  archivoUrl: null,
  revisadoEn: null,
  creadoEn: Date.parse('2026-12-10T10:00:00Z'),
  ...datos,
});

export const crearCuenta = (datos = {}) => ({ deuda: 5, limiteCredito: 50, cliente: null, movimientos: [], ...datos });

/** Promesa que la prueba resuelve o rechaza cuando quiere (para simular esperas). */
export function diferida() {
  let resolver;
  let rechazar;
  const promesa = new Promise((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}
