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
import { urlAbsoluta } from './api';

const aNumero = (valor) => (valor == null || valor === '' ? 0 : Number(valor));
const aMilisegundos = (iso) => (iso ? Date.parse(iso) : null);
const aTexto = (valor) => (valor == null ? null : String(valor));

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

// Producto del servidor -> producto de la app (imagen absoluta, ubicación agrupada)
export function productoDesdeServidor(p) {
  return {
    id: String(p.id),
    nombre: p.nombre,
    precio: aNumero(p.precio),
    stock: aNumero(p.stock),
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

// Productos del carrito -> cuerpo que espera el servidor (ids numéricos)
export function itemsParaServidor(items) {
  return items.map((i) => ({ productoId: Number(i.productoId), cantidad: i.cantidad }));
}
