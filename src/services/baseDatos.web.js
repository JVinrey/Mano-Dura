/**
 * baseDatos.web.js — Gemelo en memoria de baseDatos.js para la versión web.
 *
 * expo-sqlite en web necesita archivos .wasm y una configuración extra de Metro
 * que este proyecto no usa. Metro elige este archivo en web en lugar de
 * baseDatos.js, así expo-sqlite nunca entra al paquete web.
 *
 * Ofrece la MISMA API y las MISMAS reglas (stock, estados, código), pero los
 * datos viven en variables del módulo: al recargar la página se pierden.
 * Cada operación trabaja sobre una copia y solo la confirma si todo salió bien
 * (así, si algo falla, no queda nada a medias, como una transacción).
 */
import { PRODUCTOS_INICIALES } from '../data/productos';
import { calcularDiferencias, ESTADOS, ESTADOS_ACTIVOS, generarCodigo, SIGUIENTE_ESTADO } from '../utils/solicitudes';
import { ErrorNegocio } from './errores';

const INTENTOS_CODIGO = 20;
const clonar = (valor) => JSON.parse(JSON.stringify(valor));

// Estado en memoria (equivale a las tablas)
let datos = {
  productos: PRODUCTOS_INICIALES.map((p) => ({ imagen: null, ubicacion: null, ...p })),
  solicitudes: [], // cada una lleva sus "items" adentro
  perfiles: {}, // usuarioId -> perfil (misma idea que la tabla perfiles)
  siguienteId: 1,
};

/**
 * Ejecuta "cambio" sobre una copia y la confirma al final.
 * Si "cambio" lanza un error, la copia se descarta (rollback).
 */
async function transaccion(cambio) {
  const copia = clonar(datos);
  const resultado = cambio(copia);
  datos = copia;
  return resultado;
}

// Misma firma que la versión nativa: en web no hay nada que abrir
export async function abrirBaseDatos() {
  return null;
}

// ---------------------------------------------------------------------------
// Auxiliares internos
// ---------------------------------------------------------------------------

function normalizarItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ErrorNegocio('DATOS_INVALIDOS', 'La solicitud necesita al menos un producto');
  }
  const juntos = {};
  items.forEach((i) => {
    if (!Number.isInteger(i.cantidad) || i.cantidad <= 0) {
      throw new ErrorNegocio('DATOS_INVALIDOS', 'Cantidad inválida');
    }
    juntos[i.productoId] = (juntos[i.productoId] || 0) + i.cantidad;
  });
  return Object.keys(juntos).map((productoId) => ({ productoId, cantidad: juntos[productoId] }));
}

function buscarProducto(estado, id) {
  const producto = estado.productos.find((p) => p.id === id);
  if (!producto) throw new ErrorNegocio('NO_ENCONTRADA', 'El producto no existe');
  return producto;
}

function descontarStock(estado, productoId, cantidad) {
  const producto = buscarProducto(estado, productoId);
  if (producto.stock < cantidad) {
    throw new ErrorNegocio('STOCK_INSUFICIENTE', 'No hay stock suficiente');
  }
  producto.stock -= cantidad;
}

function devolverStock(estado, productoId, cantidad) {
  const producto = estado.productos.find((p) => p.id === productoId);
  if (producto) producto.stock += cantidad;
}

function buscarSolicitud(estado, id, cliente) {
  const s = estado.solicitudes.find((x) => x.id === id);
  if (!s || (cliente !== undefined && s.cliente !== cliente)) {
    throw new ErrorNegocio('NO_ENCONTRADA', 'La solicitud no existe');
  }
  return s;
}

const marcarEscritura = (solicitud) => {
  solicitud.sincronizado = 0;
  solicitud.actualizadaEn = Date.now();
};

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export async function listarProductos() {
  return clonar(datos.productos);
}

export async function agregarProducto({ nombre, precio, stock, imagen = null, ubicacion = null }) {
  const id = Date.now().toString();
  await transaccion((estado) => {
    estado.productos.push({ id, nombre, precio, stock: Math.max(0, stock), imagen, ubicacion });
  });
  return id;
}

export async function cambiarStock(id, delta) {
  await transaccion((estado) => {
    const producto = estado.productos.find((p) => p.id === id);
    if (producto) producto.stock = Math.max(0, producto.stock + delta);
  });
}

export async function fijarStock(id, valor) {
  await transaccion((estado) => {
    const producto = estado.productos.find((p) => p.id === id);
    if (producto) producto.stock = Math.max(0, valor);
  });
}

// ---------------------------------------------------------------------------
// Solicitudes
// ---------------------------------------------------------------------------

// Más nueva primero (mismo orden que la versión SQLite)
export async function listarSolicitudes() {
  const lista = clonar(datos.solicitudes);
  return lista.sort((a, b) => b.creadaEn - a.creadaEn || b.id - a.id);
}

export async function crearSolicitud({ cliente, items, nota = '' }) {
  const normalizados = normalizarItems(items);

  return transaccion((estado) => {
    const ahora = Date.now();
    const conDatos = normalizados.map((i) => {
      const producto = buscarProducto(estado, i.productoId);
      descontarStock(estado, i.productoId, i.cantidad);
      return { ...i, nombre: producto.nombre, precio: producto.precio };
    });

    // Código que no esté usado por otra solicitud activa
    let codigo = null;
    for (let intento = 0; intento < INTENTOS_CODIGO && codigo === null; intento++) {
      const candidato = generarCodigo();
      const usado = estado.solicitudes.some(
        (s) => s.codigo === candidato && ESTADOS_ACTIVOS.includes(s.estado)
      );
      if (!usado) codigo = candidato;
    }
    if (codigo === null) throw new Error('No se pudo generar un código de retiro libre');

    const id = estado.siguienteId++;
    estado.solicitudes.push({
      id,
      cliente,
      estado: ESTADOS.PENDIENTE,
      codigo,
      nota,
      sincronizado: 0,
      creadaEn: ahora,
      actualizadaEn: ahora,
      items: conDatos,
    });
    return { id, codigo };
  });
}

export async function editarSolicitud({ id, cliente, items, nota = '' }) {
  const normalizados = normalizarItems(items);

  await transaccion((estado) => {
    // Primero la puerta: debe existir, ser del cliente y seguir Pendiente
    const solicitud = buscarSolicitud(estado, id, cliente);
    if (solicitud.estado !== ESTADOS.PENDIENTE) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'Solo se puede editar una solicitud Pendiente');
    }

    // Ajuste de stock por la diferencia contra lo guardado
    const diferencias = calcularDiferencias(solicitud.items, normalizados);
    Object.keys(diferencias).forEach((productoId) => {
      const delta = diferencias[productoId];
      if (delta > 0) descontarStock(estado, productoId, delta);
      else devolverStock(estado, productoId, -delta);
    });

    // Reemplazamos los productos conservando nombre/precio de los que ya estaban
    solicitud.items = normalizados.map((i) => {
      const previo = solicitud.items.find((v) => v.productoId === i.productoId);
      if (previo) return { ...i, nombre: previo.nombre, precio: previo.precio };
      const producto = buscarProducto(estado, i.productoId);
      return { ...i, nombre: producto.nombre, precio: producto.precio };
    });
    solicitud.nota = nota;
    marcarEscritura(solicitud);
  });
}

export async function eliminarSolicitud({ id, cliente }) {
  await transaccion((estado) => {
    const solicitud = buscarSolicitud(estado, id, cliente);
    if (solicitud.estado !== ESTADOS.PENDIENTE) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'Solo se puede eliminar una solicitud Pendiente');
    }
    solicitud.items.forEach((i) => devolverStock(estado, i.productoId, i.cantidad));
    estado.solicitudes = estado.solicitudes.filter((s) => s.id !== id);
  });
}

export async function avanzarEstado({ id, desde, hacia }) {
  if (SIGUIENTE_ESTADO[desde] !== hacia) {
    throw new ErrorNegocio('ESTADO_INVALIDO', 'Ese cambio de estado no está permitido');
  }
  await transaccion((estado) => {
    const solicitud = buscarSolicitud(estado, id);
    if (solicitud.estado !== desde) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'La solicitud no está en un estado válido para esta acción');
    }
    solicitud.estado = hacia;
    marcarEscritura(solicitud);
  });
}

export async function cancelarSolicitud(id) {
  await transaccion((estado) => {
    const solicitud = buscarSolicitud(estado, id);
    if (!ESTADOS_ACTIVOS.includes(solicitud.estado)) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'Esta solicitud ya no se puede cancelar');
    }
    solicitud.items.forEach((i) => devolverStock(estado, i.productoId, i.cantidad));
    solicitud.estado = ESTADOS.CANCELADA;
    marcarEscritura(solicitud);
  });
}

// ---------------------------------------------------------------------------
// Perfil de la cuenta (en memoria; se pierde al recargar la página)
// ---------------------------------------------------------------------------

function validarPerfil({ usuarioId, nombre, correo }) {
  if (!usuarioId || typeof usuarioId !== 'string') {
    throw new ErrorNegocio('DATOS_INVALIDOS', 'Falta la cuenta del perfil');
  }
  if (!nombre || !String(nombre).trim()) {
    throw new ErrorNegocio('DATOS_INVALIDOS', 'Escribe el nombre');
  }
  if (!correo || !String(correo).includes('@')) {
    throw new ErrorNegocio('DATOS_INVALIDOS', 'Escribe un correo válido');
  }
}

export async function obtenerPerfil(usuarioId) {
  return clonar(datos.perfiles[usuarioId] || null);
}

export async function guardarPerfil({ usuarioId, nombre, correo, telefono = '', direccion = '', cedula = '', imagen = null }) {
  validarPerfil({ usuarioId, nombre, correo });
  await transaccion((estado) => {
    estado.perfiles[usuarioId] = {
      usuarioId,
      nombre: String(nombre).trim(),
      correo: String(correo).trim(),
      telefono: String(telefono).trim(),
      direccion: String(direccion).trim(),
      cedula: String(cedula).trim(),
      imagen,
      actualizadoEn: Date.now(),
    };
  });
}

export async function entregarSolicitud({ id, codigo }) {
  await transaccion((estado) => {
    const solicitud = buscarSolicitud(estado, id);
    if (solicitud.estado !== ESTADOS.LISTA) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'La solicitud todavía no está lista para retirar');
    }
    if (solicitud.codigo !== codigo) throw new ErrorNegocio('CODIGO_INCORRECTO', 'El código no coincide');
    solicitud.estado = ESTADOS.ENTREGADA;
    marcarEscritura(solicitud);
  });
}
