/**
 * productos.js — Reglas del formulario de productos, búsqueda y totales del inventario.
 *
 * Son funciones puras. El servidor vuelve a validar todo.
 */
import { normalizarCodigo } from './codigoBarras';
import { leerMonto } from './cuenta';
import { formatearFecha, leerFecha } from './vencimiento';

// Los mismos límites que aplica el servidor
export const NOMBRE_MAXIMO = 120;
const PRECIO_MAXIMO = 9999999999;
const STOCK_MAXIMO = 2147483647;
export const STOCK_MINIMO_MAXIMO = 100000;

const redondear2 = (n) => Math.round(n * 100) / 100;

// Textos de los campos para un producto guardado, o vacíos para uno nuevo
export const textosDeProducto = (producto) => ({
  nombre: producto?.nombre ?? '',
  precio: producto ? producto.precio.toFixed(2) : '',
  stock: '',
  codigo: producto?.codigoBarras ?? '',
  // Una copia guardada antes de estos campos no los trae: quedan vacíos
  vencimiento: formatearFecha(producto?.fechaVencimiento),
  stockMinimo: producto?.stockMinimo == null ? '' : String(producto.stockMinimo),
});

/**
 * Valida los textos del formulario. Devuelve { errores, valores }.
 * producto: el que se edita (null = alta, que además pide el stock).
 * Un código que no se tocó no se revisa: pudo guardarse antes con otro formato.
 */
export function validarProducto(textos, producto = null) {
  const errores = { nombre: '', precio: '', stock: '', codigo: '', vencimiento: '', stockMinimo: '' };
  const nombre = textos.nombre.trim();
  const precio = leerMonto(textos.precio);
  const stock = Number(textos.stock);

  if (!nombre) errores.nombre = 'Escribe el nombre del producto';
  else if (nombre.length > NOMBRE_MAXIMO) errores.nombre = `Máximo ${NOMBRE_MAXIMO} caracteres`;

  if (!textos.precio.trim()) errores.precio = 'Requerido';
  else if (Number.isNaN(precio) || redondear2(precio) <= 0) errores.precio = 'Debe ser mayor a 0';
  else if (precio > PRECIO_MAXIMO) errores.precio = 'Es demasiado grande';

  if (!producto) {
    if (!textos.stock.trim()) errores.stock = 'Requerido';
    else if (!Number.isInteger(stock) || stock < 0) errores.stock = 'Entero desde 0';
    else if (stock > STOCK_MAXIMO) errores.stock = 'Es demasiado grande';
  }

  let codigoBarras = null;
  if (producto && textos.codigo === (producto.codigoBarras ?? '')) codigoBarras = producto.codigoBarras ?? null;
  else if (textos.codigo.trim()) {
    const { codigo, error } = normalizarCodigo(textos.codigo);
    errores.codigo = error;
    codigoBarras = codigo || null;
  }

  // Vacío = sin fecha. Una fecha pasada vale (registra lo que ya venció).
  const { fecha: fechaVencimiento, error: errorFecha } = leerFecha(textos.vencimiento);
  errores.vencimiento = errorFecha;

  // Vacío = usar el umbral de la tienda
  let stockMinimo = null;
  const textoMinimo = String(textos.stockMinimo ?? '').trim();
  if (textoMinimo) {
    stockMinimo = Number(textoMinimo);
    if (!/^\d+$/.test(textoMinimo)) errores.stockMinimo = 'Entero desde 0';
    else if (stockMinimo > STOCK_MINIMO_MAXIMO) errores.stockMinimo = `Máximo ${STOCK_MINIMO_MAXIMO}`;
  }

  return {
    errores,
    valores: { nombre, precio: redondear2(precio), stock, codigoBarras, fechaVencimiento, stockMinimo },
  };
}

const mismaUbicacion = (a, b) =>
  a === b || Boolean(a && b && a.latitud === b.latitud && a.longitud === b.longitud && a.precision === b.precision);

/** Solo los campos distintos a los del producto guardado ({} = nada que enviar). */
export function cambiosDeProducto(producto, datos) {
  const { nombre, precio, codigoBarras, imagen, ubicacion } = datos;
  const cambios = {};
  // Los opcionales nuevos solo cuentan si vienen; el producto puede no traerlos (copia vieja)
  for (const campo of ['fechaVencimiento', 'stockMinimo']) {
    if (campo in datos && (datos[campo] ?? null) !== (producto[campo] ?? null)) cambios[campo] = datos[campo] ?? null;
  }
  if (nombre !== producto.nombre) cambios.nombre = nombre;
  if (precio !== producto.precio) cambios.precio = precio;
  if (codigoBarras !== (producto.codigoBarras ?? null)) cambios.codigoBarras = codigoBarras;
  if (imagen !== producto.imagen) cambios.imagen = imagen;
  if (!mismaUbicacion(ubicacion, producto.ubicacion)) cambios.ubicacion = ubicacion;
  return cambios;
}

// "Azúcar" y "azucar" son la misma búsqueda (lo usan también Catálogo y otras búsquedas)
export const simplificar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** Busca por nombre (sin distinguir mayúsculas ni tildes) o por código de barras. */
export function filtrarProductos(productos, busqueda) {
  const texto = simplificar(busqueda);
  if (!texto) return productos;
  const digitos = /^[\d\s-]+$/.test(texto) ? texto.replace(/\D/g, '') : '';
  return productos.filter(
    (p) => simplificar(p.nombre).includes(texto) || Boolean(digitos && p.codigoBarras?.includes(digitos))
  );
}

/** Lo que vale la mercadería en la tienda, a precio de venta. */
export const valorInventario = (productos) => redondear2(productos.reduce((suma, p) => suma + p.precio * p.stock, 0));

/** Suma de las deudas. Un saldo a favor de un cliente no reduce lo que deben los demás. */
export const totalPorCobrar = (clientes) => redondear2(clientes.reduce((suma, c) => suma + Math.max(0, c.deuda), 0));
