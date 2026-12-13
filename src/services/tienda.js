/**
 * tienda.js — Productos, inventario, solicitudes, clientes, cuentas y comprobantes,
 * guardados en el servidor.
 *
 * El servidor es la ÚNICA fuente de verdad. Los hooks de src/estado llaman a estas funciones y
 * después vuelve a leer productos y solicitudes (recargar). Las reglas de
 * stock, estados y código de retiro las aplica el backend en transacciones.
 *
 * Cada función devuelve datos con la forma que ya usan las pantallas
 * (ver mapeos.js). Los errores llegan como ErrorNegocio (ver api.js).
 */
import { Platform } from 'react-native';

import { pedir } from './api';
import {
  clienteDesdeServidor,
  cuentaDesdeServidor,
  itemsParaServidor,
  movimientoDesdeServidor,
  pagoDesdeServidor,
  productoDesdeServidor,
  solicitudDesdeServidor,
} from './mapeos';

// Forma de pago por defecto al entregar (el backend la exige)
export const FORMA_PAGO_POR_DEFECTO = 'efectivo';

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export async function listarProductos() {
  const { productos } = await pedir('/productos');
  return productos.map(productoDesdeServidor);
}

// Tipo de imagen según la extensión de la URI (el servidor valida tipo y contenido)
export function tipoDeImagen(uri) {
  const limpia = String(uri).split('?')[0].toLowerCase();
  if (limpia.endsWith('.png')) return 'image/png';
  if (limpia.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Agrega un archivo al FormData en el campo "archivo".
 * - Web: la URI es blob:/data:; se usa el File del selector o se convierte a Blob.
 * - Android/iOS: se envía { uri, name, type } y fetch lee el archivo del celular.
 */
async function adjuntarArchivo(formulario, { uri, nombre, tipo = null, archivoWeb = null }) {
  if (Platform.OS === 'web') {
    const blob = archivoWeb || (await (await fetch(uri)).blob());
    formulario.append('archivo', blob, nombre);
    return;
  }
  const tipoFinal = tipo || tipoDeImagen(uri);
  const extension = (tipoFinal.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
  formulario.append('archivo', { uri, name: `${nombre}.${extension}`, type: tipoFinal });
}

// Sube la foto del producto (multipart, campo "archivo")
async function subirImagenProducto(id, uri) {
  const formulario = new FormData();
  await adjuntarArchivo(formulario, { uri, nombre: `producto-${id}` });
  await pedir(`/productos/${id}/imagen`, { metodo: 'POST', formulario });
}

/**
 * Crea un producto. Si trae foto, la sube después de crearlo.
 * Devuelve { id, imagenSubida }: si la foto falla, el producto igual queda creado.
 */
export async function agregarProducto({ nombre, precio, stock, imagen = null, ubicacion = null }) {
  const { producto } = await pedir('/productos', {
    metodo: 'POST',
    cuerpo: {
      nombre,
      precio,
      stock: Math.max(0, stock),
      latitud: ubicacion ? ubicacion.latitud : null,
      longitud: ubicacion ? ubicacion.longitud : null,
      precision: ubicacion ? (ubicacion.precision ?? null) : null,
    },
  });
  const id = String(producto.id);
  if (!imagen) return { id, imagenSubida: false };
  try {
    await subirImagenProducto(producto.id, imagen);
    return { id, imagenSubida: true };
  } catch (e) {
    console.log('No se pudo subir la foto del producto:', e);
    return { id, imagenSubida: false };
  }
}

/**
 * Suma o resta unidades. Sumar usa "reposición"; restar no existe en el
 * servidor, así que se lee el stock actual y se registra un conteo (mínimo 0).
 */
export async function cambiarStock(id, delta) {
  if (delta > 0) {
    await pedir(`/productos/${id}/reposicion`, { metodo: 'POST', cuerpo: { cantidad: delta } });
    return;
  }
  if (delta < 0) {
    const { producto } = await pedir(`/productos/${id}`);
    await fijarStock(id, Number(producto.stock) + delta);
  }
}

// Reemplaza el stock por un valor exacto (conteo físico)
export async function fijarStock(id, valor) {
  await pedir(`/productos/${id}/conteo`, { metodo: 'POST', cuerpo: { stock: Math.max(0, valor) } });
}

// ---------------------------------------------------------------------------
// Solicitudes (el servidor las llama "reservas")
// ---------------------------------------------------------------------------

// Cliente: solo las suyas. Admin: todas. La más nueva primero.
export async function listarSolicitudes() {
  const { reservas } = await pedir('/reservas');
  return reservas.map(solicitudDesdeServidor);
}

/**
 * Crea una solicitud Pendiente (el servidor aparta el stock y genera el código).
 * items: [{ productoId, cantidad }].
 *
 * claveIdempotencia (UUID) permite repetir el envío sin duplicar: si el servidor
 * ya la conoce, devuelve la solicitud original en su estado ACTUAL, que puede
 * ser Vencida o Cancelada. Por eso se devuelve { id, codigo, estado, total }.
 */
export async function crearSolicitud({ items, nota = '', claveIdempotencia }) {
  const { reserva } = await pedir('/reservas', {
    metodo: 'POST',
    cuerpo: { items: itemsParaServidor(items), nota: nota || null, claveIdempotencia },
  });
  const { id, codigo, estado, total } = reserva;
  return { id, codigo, estado, total: total == null ? undefined : Number(total) };
}

// Edita una solicitud Pendiente propia (el servidor ajusta el stock por diferencia)
export async function editarSolicitud({ id, items, nota = '' }) {
  await pedir(`/reservas/${id}`, {
    metodo: 'PUT',
    cuerpo: { items: itemsParaServidor(items), nota: nota || null },
  });
}

// Cliente (Pendiente o En preparación) o admin (cualquier estado activo)
export async function cancelarSolicitud(id) {
  await pedir(`/reservas/${id}/cancelar`, { metodo: 'POST' });
}

// Admin: avanza un paso; "hacia" confirma el destino esperado
export async function avanzarEstado({ id, hacia }) {
  await pedir(`/reservas/${id}/avanzar`, { metodo: 'POST', cuerpo: { estado: hacia } });
}

// Admin: entrega con el código que dicta el cliente.
// Con formaPago 'parcial' se envía también montoPagado (0 < monto < total).
export async function entregarSolicitud({ id, codigo, formaPago = FORMA_PAGO_POR_DEFECTO, montoPagado = null }) {
  const cuerpo = { codigo, formaPago };
  if (formaPago === 'parcial') cuerpo.montoPagado = montoPagado;
  await pedir(`/reservas/${id}/entregar`, { metodo: 'POST', cuerpo });
}

// ---------------------------------------------------------------------------
// Cuenta del cliente (deuda y movimientos)
// ---------------------------------------------------------------------------

// Cliente: su deuda, su límite y su historial (el más reciente primero)
export async function obtenerMiCuenta() {
  return cuentaDesdeServidor(await pedir('/cuenta'));
}

// ---------------------------------------------------------------------------
// Pagos (comprobantes)
// ---------------------------------------------------------------------------

// Cliente: los suyos. Admin: todos.
export async function listarPagos() {
  const { pagos } = await pedir('/pagos');
  return pagos.map(pagoDesdeServidor);
}

/**
 * Cliente: sube la captura del comprobante con el monto pagado.
 * imagen: { uri, tipo, archivoWeb } (lo que devuelve el selector de imágenes).
 * La deuda no cambia hasta que el administrador lo aprueba.
 */
export async function subirComprobante({ imagen, monto, nota = '' }) {
  const formulario = new FormData();
  await adjuntarArchivo(formulario, {
    uri: imagen.uri,
    nombre: 'comprobante',
    tipo: imagen.tipo,
    archivoWeb: imagen.archivoWeb,
  });
  formulario.append('monto', String(monto));
  if (nota) formulario.append('nota', nota);
  const { pago } = await pedir('/pagos', { metodo: 'POST', formulario });
  return pagoDesdeServidor(pago);
}

// Admin: aprueba el comprobante (se registra el pago y baja la deuda)
export async function aprobarPago(id) {
  await pedir(`/pagos/${id}/aprobar`, { metodo: 'POST' });
}

// Admin: rechaza el comprobante con un motivo (no cambia la deuda)
export async function rechazarPago(id, motivo) {
  await pedir(`/pagos/${id}/rechazar`, { metodo: 'POST', cuerpo: { motivo } });
}

// ---------------------------------------------------------------------------
// Clientes (solo administrador)
// ---------------------------------------------------------------------------

// Todos los clientes con su deuda calculada
export async function listarClientes() {
  const { clientes } = await pedir('/clientes');
  return clientes.map(clienteDesdeServidor);
}

// Cliente de mostrador (sin cuenta en la app). Devuelve el cliente creado.
export async function registrarCliente({ nombre, telefono }) {
  const { cliente } = await pedir('/clientes', { metodo: 'POST', cuerpo: { nombre, telefono } });
  return clienteDesdeServidor(cliente);
}

// Detalle con su historial de movimientos
export async function obtenerCliente(id) {
  const { cliente } = await pedir(`/clientes/${id}`);
  return clienteDesdeServidor(cliente);
}

// null vuelve al límite por defecto de la tienda
export async function cambiarLimiteCredito(id, limiteCredito) {
  await pedir(`/clientes/${id}/limite-credito`, { metodo: 'PATCH', cuerpo: { limiteCredito } });
}

// Cargo directo (venta fiada en mostrador)
export async function anotarCargo(id, { monto, descripcion = '' }) {
  const cuerpo = { monto };
  if (descripcion) cuerpo.descripcion = descripcion;
  const { movimiento } = await pedir(`/clientes/${id}/cargos`, { metodo: 'POST', cuerpo });
  return movimientoDesdeServidor(movimiento);
}

// Corrección con signo (+ sube la deuda, − la baja); la descripción es obligatoria
export async function registrarAjuste(id, { monto, descripcion }) {
  const { movimiento } = await pedir(`/clientes/${id}/ajustes`, { metodo: 'POST', cuerpo: { monto, descripcion } });
  return movimientoDesdeServidor(movimiento);
}
