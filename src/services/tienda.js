/**
 * tienda.js — Productos, inventario, solicitudes, clientes, cuentas y comprobantes,
 * guardados en el servidor.
 *
 * El servidor es la ÚNICA fuente de verdad. Los hooks de src/estado llaman a estas funciones y
 * después vuelven a leer productos y solicitudes (recargar). Las reglas de
 * stock, estados y código de retiro las aplica el backend en transacciones.
 *
 * Cada función devuelve datos con la forma que ya usan las pantallas
 * (ver mapeos.js). Los errores llegan como ErrorNegocio (ver api.js).
 */
import { pedir } from './api';
import { adjuntarArchivo } from './archivos';
import {
  clienteDesdeServidor,
  cuentaDesdeServidor,
  estadisticasDesdeServidor,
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

// Sube la foto del producto (multipart, campo "archivo") y devuelve el producto actualizado
async function subirImagenProducto(id, uri) {
  const formulario = new FormData();
  await adjuntarArchivo(formulario, { uri, nombre: `producto-${id}` });
  const { producto } = await pedir(`/productos/${id}/imagen`, { metodo: 'POST', formulario });
  return productoDesdeServidor(producto);
}

// Campos de la app -> cuerpo que espera el servidor. Solo pasan los que vienen en "datos".
function cuerpoDeProducto(datos) {
  const cuerpo = {};
  if ('nombre' in datos) cuerpo.nombre = datos.nombre;
  if ('precio' in datos) cuerpo.precio = datos.precio;
  if ('codigoBarras' in datos) cuerpo.codigoBarras = datos.codigoBarras || null;
  if ('fechaVencimiento' in datos) cuerpo.fechaVencimiento = datos.fechaVencimiento ?? null;
  if ('stockMinimo' in datos) cuerpo.stockMinimo = datos.stockMinimo ?? null;
  if ('ubicacion' in datos) {
    const { ubicacion } = datos;
    cuerpo.latitud = ubicacion ? ubicacion.latitud : null;
    cuerpo.longitud = ubicacion ? ubicacion.longitud : null;
    cuerpo.precision = ubicacion ? (ubicacion.precision ?? null) : null;
  }
  return cuerpo;
}

// Sube la foto de un producto ya guardado. Si falla no lanza: los datos ya están en el servidor.
async function conFoto(producto, uri) {
  try {
    return { producto: await subirImagenProducto(producto.id, uri), errorFoto: null };
  } catch (e) {
    console.log('No se pudo subir la foto del producto:', e);
    return { producto, errorFoto: e };
  }
}

/**
 * Crea un producto y después sube su foto (imagen: URI local o null).
 * Devuelve { producto, errorFoto }: si la foto falla, el producto igual queda creado.
 *
 * fechaVencimiento y stockMinimo vacíos no se envían: null es lo mismo que no
 * mandarlos, y así el alta sigue funcionando con un servidor que todavía no los conoce.
 */
export async function agregarProducto({ stock, imagen = null, ...datos }) {
  const cuerpo = { ...cuerpoDeProducto(datos), stock: Math.max(0, stock) };
  if (cuerpo.fechaVencimiento == null) delete cuerpo.fechaVencimiento;
  if (cuerpo.stockMinimo == null) delete cuerpo.stockMinimo;
  const respuesta = await pedir('/productos', { metodo: 'POST', cuerpo });
  const producto = productoDesdeServidor(respuesta.producto);
  return imagen ? conFoto(producto, imagen) : { producto, errorFoto: null };
}

/**
 * Cambia solo los campos que vienen en "cambios" (nombre, precio, codigoBarras,
 * fechaVencimiento, stockMinimo, ubicacion, imagen). null borra los opcionales. imagen con una URI local sube esa
 * foto después de guardar lo demás. Devuelve lo mismo que agregarProducto.
 */
export async function editarProducto(id, { imagen, ...cambios }) {
  const cuerpo = cuerpoDeProducto(cambios);
  if (imagen === null) cuerpo.imagenUrl = null;
  // Solo cambió la foto: no hay PATCH y, si la subida falla, falla todo el guardado
  if (Object.keys(cuerpo).length === 0) {
    return { producto: await subirImagenProducto(id, imagen), errorFoto: null };
  }
  const respuesta = await pedir(`/productos/${id}`, { metodo: 'PATCH', cuerpo });
  const producto = productoDesdeServidor(respuesta.producto);
  return imagen ? conFoto(producto, imagen) : { producto, errorFoto: null };
}

/** Baja lógica: sale del catálogo y del inventario; las solicitudes que lo tienen no cambian. */
export async function eliminarProducto(id) {
  await pedir(`/productos/${id}`, { metodo: 'DELETE' });
}

/**
 * Suma o resta unidades: "reposición" o "salida" (producto roto, vencido).
 * El servidor hace la cuenta en una transacción: dos cambios a la vez no se pisan.
 * Una salida mayor que el stock responde 409 STOCK_INSUFICIENTE.
 */
export async function cambiarStock(id, delta) {
  if (delta > 0) {
    await pedir(`/productos/${id}/reposicion`, { metodo: 'POST', cuerpo: { cantidad: delta } });
  } else if (delta < 0) {
    await pedir(`/productos/${id}/salida`, { metodo: 'POST', cuerpo: { cantidad: -delta } });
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
// Estadísticas (solo administrador)
// ---------------------------------------------------------------------------

/**
 * Pedidos, entregas y ventas de los últimos "dias" días (1 a 31), en la fecha de la
 * tienda: { dias: [{ fecha, pedidos, entregados, ventas }], totales }.
 */
export async function obtenerEstadisticas(dias = 7) {
  return estadisticasDesdeServidor(await pedir(`/estadisticas?dias=${dias}`));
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
