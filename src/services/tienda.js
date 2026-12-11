/**
 * tienda.js — Productos, inventario y solicitudes, guardados en el servidor.
 *
 * El servidor es la ÚNICA fuente de verdad. App.js llama a estas funciones y
 * después vuelve a leer productos y solicitudes (recargar). Las reglas de
 * stock, estados y código de retiro las aplica el backend en transacciones.
 *
 * Cada función devuelve datos con la forma que ya usan las pantallas
 * (ver mapeos.js). Los errores llegan como ErrorNegocio (ver api.js).
 */
import { Platform } from 'react-native';

import { pedir } from './api';
import { itemsParaServidor, productoDesdeServidor, solicitudDesdeServidor } from './mapeos';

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

// Sube la foto del producto (multipart, campo "archivo")
async function subirImagenProducto(id, uri) {
  const formulario = new FormData();
  if (Platform.OS === 'web') {
    // En web la URI es blob:/data:, se convierte a Blob antes de enviarla
    const blob = await (await fetch(uri)).blob();
    formulario.append('archivo', blob, `producto-${id}`);
  } else {
    const tipo = tipoDeImagen(uri);
    const extension = tipo.split('/')[1].replace('jpeg', 'jpg');
    formulario.append('archivo', { uri, name: `producto-${id}.${extension}`, type: tipo });
  }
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
 * items: [{ productoId, cantidad }]. Devuelve { id, codigo }.
 */
export async function crearSolicitud({ items, nota = '' }) {
  const { reserva } = await pedir('/reservas', {
    metodo: 'POST',
    cuerpo: { items: itemsParaServidor(items), nota: nota || null },
  });
  return { id: reserva.id, codigo: reserva.codigo };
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

// Admin: entrega con el código que dicta el cliente
export async function entregarSolicitud({ id, codigo, formaPago = FORMA_PAGO_POR_DEFECTO }) {
  await pedir(`/reservas/${id}/entregar`, { metodo: 'POST', cuerpo: { codigo, formaPago } });
}
