/**
 * baseDatos.js — Toda la base de datos SQLite de Mano Dura (Android e iOS).
 *
 * Es el ÚNICO archivo que contiene SQL. App.js llama a estas funciones y luego
 * vuelve a leer productos y solicitudes. En web Metro usa baseDatos.web.js,
 * que ofrece la misma API en memoria (así expo-sqlite nunca entra al paquete web).
 *
 * Reglas importantes:
 * - Toda escritura de varias filas va dentro de una transacción EXCLUSIVA:
 *   o se guarda todo o no se guarda nada.
 * - El stock se descuenta con un UPDATE condicionado (stock >= cantidad), así
 *   nunca queda negativo aunque dos operaciones se crucen.
 * - Cada escritura de una solicitud deja sincronizado = 0 (no hay servidor aún).
 */
import * as SQLite from 'expo-sqlite';

import { PRODUCTOS_INICIALES } from '../data/productos';
import { calcularDiferencias, ESTADOS, ESTADOS_ACTIVOS, generarCodigo, SIGUIENTE_ESTADO } from '../utils/solicitudes';
import { ErrorNegocio } from './errores';

const NOMBRE_BD = 'mano_dura.db'; // Distinta de la antigua solicitudes.db (no se toca)
const INTENTOS_CODIGO = 20;

// Estructura de las tablas. IF NOT EXISTS evita errores si ya existen.
const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS productos (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    precio REAL NOT NULL,
    stock INTEGER NOT NULL CHECK (stock >= 0),
    imagen TEXT,
    latitud REAL,
    longitud REAL,
    precision REAL,
    sincronizado INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS solicitudes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente TEXT NOT NULL,
    estado TEXT NOT NULL,
    codigo TEXT NOT NULL,
    nota TEXT,
    sincronizado INTEGER NOT NULL DEFAULT 0,
    creada_en INTEGER NOT NULL,
    actualizada_en INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS solicitud_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    solicitud_id INTEGER NOT NULL REFERENCES solicitudes(id) ON DELETE CASCADE,
    producto_id TEXT NOT NULL,
    nombre TEXT NOT NULL,
    precio REAL NOT NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0)
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_codigo_activo
    ON solicitudes(codigo) WHERE estado NOT IN ('Entregada','Cancelada');
`;

// Perfil local (un registro por cuenta de la tienda). Se agrega sin tocar las otras tablas.
const TABLA_PERFILES = `
  CREATE TABLE IF NOT EXISTS perfiles (
    usuario_id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    correo TEXT NOT NULL,
    telefono TEXT,
    direccion TEXT,
    cedula TEXT,
    imagen TEXT,
    actualizado_en INTEGER NOT NULL
  );
`;

// 1 = productos y solicitudes. 2 = se suma la tabla perfiles.
const VERSION_ESQUEMA = 2;

// ---------------------------------------------------------------------------
// Apertura (memorizada: se abre una sola vez)
// ---------------------------------------------------------------------------

let promesaBd = null;

async function iniciar() {
  const db = await SQLite.openDatabaseAsync(NOMBRE_BD);
  // Los PRAGMA van fuera de la transacción
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  // user_version = 0 significa base nueva: creamos tablas y cargamos productos UNA vez.
  // Una base ya creada (versión 1) solo recibe la tabla de perfiles.
  const version = await db.getFirstAsync('PRAGMA user_version');
  const actual = version?.user_version ?? 0;

  if (actual === 0) {
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(ESQUEMA);
      await txn.execAsync(TABLA_PERFILES);
      const fila = await txn.getFirstAsync('SELECT COUNT(*) AS total FROM productos');
      if (fila.total === 0) {
        for (const p of PRODUCTOS_INICIALES) {
          await txn.runAsync(
            'INSERT INTO productos (id, nombre, precio, stock) VALUES (?, ?, ?, ?)',
            p.id,
            p.nombre,
            p.precio,
            p.stock
          );
        }
      }
      await txn.execAsync(`PRAGMA user_version = ${VERSION_ESQUEMA}`);
    });
  } else if (actual < VERSION_ESQUEMA) {
    await db.execAsync(TABLA_PERFILES);
    await db.execAsync(`PRAGMA user_version = ${VERSION_ESQUEMA}`);
  }
  return db;
}

/**
 * Abre la base (y la prepara) la primera vez; después devuelve la misma.
 * Si falla, olvida el intento para que el próximo llamado pueda reintentar.
 */
export function abrirBaseDatos() {
  if (!promesaBd) {
    promesaBd = iniciar().catch((e) => {
      promesaBd = null;
      throw e;
    });
  }
  return promesaBd;
}

// ---------------------------------------------------------------------------
// Auxiliares internos
// ---------------------------------------------------------------------------

// Junta cantidades repetidas del mismo producto y valida que sean enteros > 0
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

// Descuenta stock solo si alcanza; si no, lanza error y la transacción se revierte
async function descontarStock(txn, productoId, cantidad) {
  const r = await txn.runAsync(
    'UPDATE productos SET stock = stock - ?, sincronizado = 0 WHERE id = ? AND stock >= ?',
    cantidad,
    productoId,
    cantidad
  );
  if (r.changes !== 1) {
    throw new ErrorNegocio('STOCK_INSUFICIENTE', 'No hay stock suficiente');
  }
}

async function devolverStock(txn, productoId, cantidad) {
  await txn.runAsync(
    'UPDATE productos SET stock = stock + ?, sincronizado = 0 WHERE id = ?',
    cantidad,
    productoId
  );
}

async function itemsGuardados(txn, solicitudId) {
  const filas = await txn.getAllAsync(
    'SELECT producto_id, nombre, precio, cantidad FROM solicitud_items WHERE solicitud_id = ? ORDER BY id',
    solicitudId
  );
  return filas.map((f) => ({
    productoId: f.producto_id,
    nombre: f.nombre,
    precio: f.precio,
    cantidad: f.cantidad,
  }));
}

// Inserta los productos de una solicitud guardando nombre y precio del momento
async function guardarItems(txn, solicitudId, items) {
  for (const i of items) {
    await txn.runAsync(
      'INSERT INTO solicitud_items (solicitud_id, producto_id, nombre, precio, cantidad) VALUES (?, ?, ?, ?, ?)',
      solicitudId,
      i.productoId,
      i.nombre,
      i.precio,
      i.cantidad
    );
  }
}

// Cuando un UPDATE condicionado no tocó nada, averigua por qué para dar el error correcto
async function errorDeEstado(txn, id, cliente) {
  const fila = await txn.getFirstAsync('SELECT cliente FROM solicitudes WHERE id = ?', id);
  if (!fila || (cliente !== undefined && fila.cliente !== cliente)) {
    return new ErrorNegocio('NO_ENCONTRADA', 'La solicitud no existe');
  }
  return new ErrorNegocio('ESTADO_INVALIDO', 'La solicitud no está en un estado válido para esta acción');
}

const filaAProducto = (f) => ({
  id: f.id,
  nombre: f.nombre,
  precio: f.precio,
  stock: f.stock,
  imagen: f.imagen,
  // La ubicación se reconstruye desde las columnas (null si nunca se registró)
  ubicacion:
    f.latitud != null && f.longitud != null
      ? { latitud: f.latitud, longitud: f.longitud, precision: f.precision }
      : null,
});

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export async function listarProductos() {
  const db = await abrirBaseDatos();
  const filas = await db.getAllAsync('SELECT * FROM productos ORDER BY rowid');
  return filas.map(filaAProducto);
}

export async function agregarProducto({ nombre, precio, stock, imagen = null, ubicacion = null }) {
  const db = await abrirBaseDatos();
  const id = Date.now().toString();
  await db.runAsync(
    'INSERT INTO productos (id, nombre, precio, stock, imagen, latitud, longitud, precision) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    nombre,
    precio,
    Math.max(0, stock),
    imagen,
    ubicacion ? ubicacion.latitud : null,
    ubicacion ? ubicacion.longitud : null,
    ubicacion ? (ubicacion.precision ?? null) : null
  );
  return id;
}

// Suma o resta unidades; el resultado nunca baja de 0
export async function cambiarStock(id, delta) {
  const db = await abrirBaseDatos();
  await db.runAsync(
    'UPDATE productos SET stock = MAX(0, stock + ?), sincronizado = 0 WHERE id = ?',
    delta,
    id
  );
}

// Reemplaza el stock por un valor exacto (conteo físico)
export async function fijarStock(id, valor) {
  const db = await abrirBaseDatos();
  await db.runAsync(
    'UPDATE productos SET stock = ?, sincronizado = 0 WHERE id = ?',
    Math.max(0, valor),
    id
  );
}

// ---------------------------------------------------------------------------
// Solicitudes
// ---------------------------------------------------------------------------

// Devuelve todas las solicitudes (la más nueva primero) con sus productos adentro
export async function listarSolicitudes() {
  const db = await abrirBaseDatos();
  const filas = await db.getAllAsync('SELECT * FROM solicitudes ORDER BY creada_en DESC, id DESC');
  const filasItems = await db.getAllAsync(
    'SELECT solicitud_id, producto_id, nombre, precio, cantidad FROM solicitud_items ORDER BY id'
  );

  // Agrupamos los productos por solicitud para no hacer una consulta por fila
  const porSolicitud = {};
  filasItems.forEach((f) => {
    if (!porSolicitud[f.solicitud_id]) porSolicitud[f.solicitud_id] = [];
    porSolicitud[f.solicitud_id].push({
      productoId: f.producto_id,
      nombre: f.nombre,
      precio: f.precio,
      cantidad: f.cantidad,
    });
  });

  return filas.map((f) => ({
    id: f.id,
    cliente: f.cliente,
    estado: f.estado,
    codigo: f.codigo,
    nota: f.nota || '',
    sincronizado: f.sincronizado,
    creadaEn: f.creada_en,
    actualizadaEn: f.actualizada_en,
    items: porSolicitud[f.id] || [],
  }));
}

/**
 * Crea una solicitud Pendiente y descuenta el stock, todo en una transacción.
 * items: [{ productoId, cantidad }]. Devuelve { id, codigo }.
 */
export async function crearSolicitud({ cliente, items, nota = '' }) {
  const normalizados = normalizarItems(items);
  const db = await abrirBaseDatos();
  let resultado = null; // La transacción no devuelve valores: lo capturamos con esta variable

  await db.withExclusiveTransactionAsync(async (txn) => {
    const ahora = Date.now();
    const conDatos = [];
    for (const i of normalizados) {
      const producto = await txn.getFirstAsync('SELECT nombre, precio FROM productos WHERE id = ?', i.productoId);
      if (!producto) throw new ErrorNegocio('NO_ENCONTRADA', 'El producto no existe');
      await descontarStock(txn, i.productoId, i.cantidad);
      conDatos.push({ ...i, nombre: producto.nombre, precio: producto.precio });
    }

    // Código de 4 dígitos que no esté usado por otra solicitud activa
    let codigo = null;
    for (let intento = 0; intento < INTENTOS_CODIGO && codigo === null; intento++) {
      const candidato = generarCodigo();
      const usado = await txn.getFirstAsync(
        `SELECT 1 AS usado FROM solicitudes WHERE codigo = ? AND estado IN ('${ESTADOS.PENDIENTE}','${ESTADOS.EN_PREPARACION}','${ESTADOS.LISTA}')`,
        candidato
      );
      if (!usado) codigo = candidato;
    }
    if (codigo === null) throw new Error('No se pudo generar un código de retiro libre');

    const r = await txn.runAsync(
      'INSERT INTO solicitudes (cliente, estado, codigo, nota, sincronizado, creada_en, actualizada_en) VALUES (?, ?, ?, ?, 0, ?, ?)',
      cliente,
      ESTADOS.PENDIENTE,
      codigo,
      nota,
      ahora,
      ahora
    );
    await guardarItems(txn, r.lastInsertRowId, conDatos);
    resultado = { id: r.lastInsertRowId, codigo };
  });

  return resultado;
}

/**
 * Edita una solicitud Pendiente del cliente. El stock se ajusta solo por la
 * diferencia contra lo que ya estaba guardado.
 */
export async function editarSolicitud({ id, cliente, items, nota = '' }) {
  const normalizados = normalizarItems(items);
  const db = await abrirBaseDatos();

  await db.withExclusiveTransactionAsync(async (txn) => {
    // 1. PRIMERO la puerta: solo se edita si sigue Pendiente y es del cliente
    const puerta = await txn.runAsync(
      `UPDATE solicitudes SET nota = ?, sincronizado = 0, actualizada_en = ? WHERE id = ? AND cliente = ? AND estado = '${ESTADOS.PENDIENTE}'`,
      nota,
      Date.now(),
      id,
      cliente
    );
    if (puerta.changes !== 1) throw await errorDeEstado(txn, id, cliente);

    // 2. Diferencia de stock contra lo guardado
    const viejos = await itemsGuardados(txn, id);
    const diferencias = calcularDiferencias(viejos, normalizados);
    for (const productoId of Object.keys(diferencias)) {
      const delta = diferencias[productoId];
      if (delta > 0) await descontarStock(txn, productoId, delta);
      else await devolverStock(txn, productoId, -delta);
    }

    // 3. Reemplazamos los productos (conservamos nombre/precio de los que ya estaban)
    const conDatos = [];
    for (const i of normalizados) {
      const previo = viejos.find((v) => v.productoId === i.productoId);
      if (previo) {
        conDatos.push({ ...i, nombre: previo.nombre, precio: previo.precio });
      } else {
        const producto = await txn.getFirstAsync('SELECT nombre, precio FROM productos WHERE id = ?', i.productoId);
        if (!producto) throw new ErrorNegocio('NO_ENCONTRADA', 'El producto no existe');
        conDatos.push({ ...i, nombre: producto.nombre, precio: producto.precio });
      }
    }
    await txn.runAsync('DELETE FROM solicitud_items WHERE solicitud_id = ?', id);
    await guardarItems(txn, id, conDatos);
  });
}

// El cliente elimina una solicitud Pendiente: se devuelve el stock y desaparece la fila
export async function eliminarSolicitud({ id, cliente }) {
  const db = await abrirBaseDatos();

  await db.withExclusiveTransactionAsync(async (txn) => {
    const fila = await txn.getFirstAsync('SELECT cliente, estado FROM solicitudes WHERE id = ?', id);
    if (!fila || fila.cliente !== cliente) throw new ErrorNegocio('NO_ENCONTRADA', 'La solicitud no existe');
    if (fila.estado !== ESTADOS.PENDIENTE) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'Solo se puede eliminar una solicitud Pendiente');
    }

    const viejos = await itemsGuardados(txn, id);
    for (const i of viejos) await devolverStock(txn, i.productoId, i.cantidad);
    // Borramos explícitamente (no dependemos del PRAGMA foreign_keys)
    await txn.runAsync('DELETE FROM solicitud_items WHERE solicitud_id = ?', id);
    await txn.runAsync('DELETE FROM solicitudes WHERE id = ?', id);
  });
}

// Admin: pasa la solicitud al siguiente estado permitido
export async function avanzarEstado({ id, desde, hacia }) {
  if (SIGUIENTE_ESTADO[desde] !== hacia) {
    throw new ErrorNegocio('ESTADO_INVALIDO', 'Ese cambio de estado no está permitido');
  }
  const db = await abrirBaseDatos();

  await db.withExclusiveTransactionAsync(async (txn) => {
    // WHERE estado = desde: si otro cambio ocurrió antes, no toca nada y falla
    const r = await txn.runAsync(
      'UPDATE solicitudes SET estado = ?, sincronizado = 0, actualizada_en = ? WHERE id = ? AND estado = ?',
      hacia,
      Date.now(),
      id,
      desde
    );
    if (r.changes !== 1) throw await errorDeEstado(txn, id);
  });
}

// Admin: cancela (Pendiente, En preparación o Lista), devuelve el stock y conserva la fila
export async function cancelarSolicitud(id) {
  const db = await abrirBaseDatos();

  await db.withExclusiveTransactionAsync(async (txn) => {
    const fila = await txn.getFirstAsync('SELECT estado FROM solicitudes WHERE id = ?', id);
    if (!fila) throw new ErrorNegocio('NO_ENCONTRADA', 'La solicitud no existe');
    if (!ESTADOS_ACTIVOS.includes(fila.estado)) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'Esta solicitud ya no se puede cancelar');
    }

    const r = await txn.runAsync(
      'UPDATE solicitudes SET estado = ?, sincronizado = 0, actualizada_en = ? WHERE id = ? AND estado = ?',
      ESTADOS.CANCELADA,
      Date.now(),
      id,
      fila.estado
    );
    if (r.changes !== 1) throw await errorDeEstado(txn, id);

    const viejos = await itemsGuardados(txn, id);
    for (const i of viejos) await devolverStock(txn, i.productoId, i.cantidad);
  });
}

// ---------------------------------------------------------------------------
// Perfil de la cuenta (tabla perfiles, versión 2 del esquema)
// ---------------------------------------------------------------------------

const filaAPerfil = (f) =>
  f
    ? {
        usuarioId: f.usuario_id,
        nombre: f.nombre,
        correo: f.correo,
        telefono: f.telefono || '',
        direccion: f.direccion || '',
        cedula: f.cedula || '',
        imagen: f.imagen,
        actualizadoEn: f.actualizado_en,
      }
    : null;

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
  const db = await abrirBaseDatos();
  const fila = await db.getFirstAsync('SELECT * FROM perfiles WHERE usuario_id = ?', usuarioId);
  return filaAPerfil(fila);
}

export async function guardarPerfil({ usuarioId, nombre, correo, telefono = '', direccion = '', cedula = '', imagen = null }) {
  validarPerfil({ usuarioId, nombre, correo });
  const db = await abrirBaseDatos();
  await db.runAsync(
    `INSERT INTO perfiles (usuario_id, nombre, correo, telefono, direccion, cedula, imagen, actualizado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(usuario_id) DO UPDATE SET
       nombre = excluded.nombre,
       correo = excluded.correo,
       telefono = excluded.telefono,
       direccion = excluded.direccion,
       cedula = excluded.cedula,
       imagen = excluded.imagen,
       actualizado_en = excluded.actualizado_en`,
    usuarioId,
    String(nombre).trim(),
    String(correo).trim(),
    String(telefono).trim(),
    String(direccion).trim(),
    String(cedula).trim(),
    imagen,
    Date.now()
  );
}

// Admin: entrega la solicitud solo si el código escrito coincide. El stock no cambia.
export async function entregarSolicitud({ id, codigo }) {
  const db = await abrirBaseDatos();

  await db.withExclusiveTransactionAsync(async (txn) => {
    const fila = await txn.getFirstAsync('SELECT estado, codigo FROM solicitudes WHERE id = ?', id);
    if (!fila) throw new ErrorNegocio('NO_ENCONTRADA', 'La solicitud no existe');
    if (fila.estado !== ESTADOS.LISTA) {
      throw new ErrorNegocio('ESTADO_INVALIDO', 'La solicitud todavía no está lista para retirar');
    }
    if (fila.codigo !== codigo) throw new ErrorNegocio('CODIGO_INCORRECTO', 'El código no coincide');

    const r = await txn.runAsync(
      'UPDATE solicitudes SET estado = ?, sincronizado = 0, actualizada_en = ? WHERE id = ? AND estado = ?',
      ESTADOS.ENTREGADA,
      Date.now(),
      id,
      ESTADOS.LISTA
    );
    if (r.changes !== 1) throw await errorDeEstado(txn, id);
  });
}
