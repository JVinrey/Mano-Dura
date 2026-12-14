/**
 * mapeos.js — Traduce los objetos del servidor a la forma que usan las pantallas.
 *
 * Son funciones puras (sin red ni React), por eso se prueban fácil.
 *
 * Decisiones:
 * - Los ids de productos y clientes llegan como números; en la app se usan como
 *   TEXTO (claves del carrito, keyExtractor). Al enviarlos se vuelven número.
 * - El servidor llama "reserva" a lo que la app llama "solicitud".
 * - Las fechas llegan en ISO y la app trabaja con milisegundos.
 * - El administrador NO recibe el código de retiro: queda en null.
 */
import { esFechaValida } from '../utils/vencimiento';
import { urlAbsoluta } from './api';

const aNumero = (valor) => (valor == null || valor === '' ? 0 : Number(valor));
const aMilisegundos = (iso) => (iso ? Date.parse(iso) : null);
const aTexto = (valor) => (valor == null ? null : String(valor));
// Entero o null (un número que no es entero tampoco sirve como umbral o cantidad de días)
const aEnteroONull = (valor) => (valor == null || valor === '' || !Number.isInteger(Number(valor)) ? null : Number(valor));
// "AAAA-MM-DD" o null. Si llegara con hora ("2026-12-13T00:00:00Z") se toma solo el día.
const aFechaONull = (valor) => {
  const dia = typeof valor === 'string' ? valor.slice(0, 10) : '';
  return esFechaValida(dia) ? dia : null;
};

// Usuario del servidor -> { id, nombre, rol, correo, clienteId }
export function usuarioDesdeServidor(u) {
  return {
    id: String(u.id),
    nombre: u.nombre,
    rol: u.rol === 'admin' ? 'admin' : 'cliente',
    correo: u.correo,
    clienteId: aTexto(u.clienteId),
  };
}

// Producto del servidor -> producto de la app (imagen absoluta, ubicación agrupada).
// fechaVencimiento y stockMinimo son opcionales (null = sin fecha / umbral de la tienda).
export function productoDesdeServidor(p) {
  return {
    id: String(p.id),
    nombre: p.nombre,
    codigoBarras: p.codigoBarras || null,
    precio: aNumero(p.precio),
    stock: aNumero(p.stock),
    fechaVencimiento: aFechaONull(p.fechaVencimiento),
    stockMinimo: aEnteroONull(p.stockMinimo),
    diasParaVencer: aEnteroONull(p.diasParaVencer),
    imagen: urlAbsoluta(p.imagenUrl),
    ubicacion:
      p.latitud != null && p.longitud != null
        ? { latitud: Number(p.latitud), longitud: Number(p.longitud), precision: p.precision ?? null }
        : null,
  };
}

// Reserva del servidor -> solicitud de la app (con sus productos adentro)
export function solicitudDesdeServidor(r) {
  return {
    id: r.id,
    cliente: aTexto(r.clienteId),
    clienteNombre: r.cliente?.nombre || '',
    estado: r.estado,
    codigo: r.codigo ?? null,
    nota: r.nota || '',
    total: aNumero(r.total),
    formaPago: r.formaPago ?? null,
    creadaEn: aMilisegundos(r.creadaEn),
    actualizadaEn: aMilisegundos(r.actualizadaEn),
    venceEn: aMilisegundos(r.venceEn),
    items: (r.items || []).map((i) => ({
      productoId: String(i.productoId),
      nombre: i.nombre,
      precio: aNumero(i.precio),
      cantidad: aNumero(i.cantidad),
    })),
  };
}

// Movimiento del libro de la cuenta -> { id, tipo, monto, efecto, origen, descripcion, fecha }
// "efecto" es el impacto con signo en la deuda (pago negativo; ajuste ±).
export function movimientoDesdeServidor(m) {
  const monto = aNumero(m.monto);
  return {
    id: String(m.id),
    clienteId: aTexto(m.clienteId),
    tipo: m.tipo,
    monto,
    efecto: m.efecto != null ? aNumero(m.efecto) : m.tipo === 'pago' ? -monto : monto,
    origen: m.origen,
    referencia: aTexto(m.referencia),
    descripcion: m.descripcion || '',
    fecha: aMilisegundos(m.creadoEn),
  };
}

// Cliente (vista del admin) -> cliente de la app. Si trae movimientos (detalle), se mapean.
export function clienteDesdeServidor(c) {
  return {
    id: String(c.id),
    nombre: c.nombre,
    telefono: c.telefono || '',
    correo: c.correo ?? null,
    tieneCuenta: Boolean(c.tieneCuenta),
    limitePersonalizado: c.limitePersonalizado == null ? null : aNumero(c.limitePersonalizado),
    limiteCredito: aNumero(c.limiteCredito),
    deuda: aNumero(c.deuda),
    creadoEn: aMilisegundos(c.creadoEn),
    movimientos: (c.movimientos || []).map(movimientoDesdeServidor),
  };
}

// Pago (comprobante) -> comprobante de la app (URL del archivo absoluta)
export function pagoDesdeServidor(p) {
  return {
    id: String(p.id),
    clienteId: aTexto(p.clienteId),
    clienteNombre: p.cliente?.nombre || '',
    clienteTelefono: p.cliente?.telefono || '',
    monto: aNumero(p.monto),
    estado: p.estado,
    nota: p.nota || '',
    motivoRechazo: p.motivoRechazo || '',
    archivoUrl: urlAbsoluta(p.archivoUrl),
    revisadoEn: aMilisegundos(p.revisadoEn),
    creadoEn: aMilisegundos(p.creadoEn),
  };
}

// GET /cuenta -> { deuda, limiteCredito, cliente, movimientos }
export function cuentaDesdeServidor(datos) {
  return {
    deuda: aNumero(datos.deuda),
    limiteCredito: aNumero(datos.limiteCredito),
    cliente: datos.cliente ? clienteDesdeServidor(datos.cliente) : null,
    movimientos: (datos.movimientos || []).map(movimientoDesdeServidor),
  };
}

/**
 * GET /estadisticas -> { dias: [{ fecha, pedidos, entregados, ventas }], totales }.
 * Los días quedan del más viejo al de hoy; los que no traen una fecha válida se descartan.
 */
export function estadisticasDesdeServidor(datos) {
  const dia = (d) => ({
    fecha: aFechaONull(d?.fecha),
    pedidos: aNumero(d?.pedidos),
    entregados: aNumero(d?.entregados),
    ventas: aNumero(d?.ventas),
  });
  const dias = (Array.isArray(datos?.dias) ? datos.dias : [])
    .map(dia)
    .filter((d) => d.fecha)
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const t = datos?.totales;
  return {
    dias,
    totales: { pedidos: aNumero(t?.pedidos), entregados: aNumero(t?.entregados), ventas: aNumero(t?.ventas) },
  };
}

// Productos del carrito -> cuerpo que espera el servidor (ids numéricos)
export function itemsParaServidor(items) {
  return items.map((i) => ({ productoId: Number(i.productoId), cantidad: i.cantidad }));
}
