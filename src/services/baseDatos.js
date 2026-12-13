/**
 * baseDatos.js — Base local SQLite de Mano Poderosa (Android e iOS).
 *
 * El servidor es la fuente de verdad. Aquí se guarda lo que la app necesita
 * cuando no puede hablar con él. Todo va separado por cuenta (usuario_id):
 * - perfiles: datos personales, que el backend no tiene
 * - cache: última copia de lo que respondió el servidor
 * - cola: solicitudes que todavía no confirmó el servidor
 * - borradores: carrito que se está armando
 *
 * El token de la sesión NO va aquí: lo guarda expo-secure-store (ver sesion.js).
 *
 * En web Metro usa baseDatos.web.js, que ofrece la misma API sobre localStorage
 * (así expo-sqlite nunca entra al paquete web). Las dos pasan las mismas pruebas.
 */
import * as SQLite from 'expo-sqlite';

import { ErrorNegocio } from './errores';
import {
  ESTADOS_COLA,
  borradorDesdeEntrada,
  borradorDesdeTexto,
  copiaDesdeFilas,
  entradaDesdeFila,
} from './registrosLocales';

const NOMBRE_BD = 'mano_dura.db';

// ---------------------------------------------------------------------------
// Versiones del esquema (PRAGMA user_version)
// ---------------------------------------------------------------------------

/**
 * MIGRACIONES[n] lleva la base de la versión n a la n + 1. Las ya publicadas no
 * se cambian: se agrega otra al final.
 *
 * Las instalaciones anteriores están en la versión 0 y ya tienen "perfiles": por
 * eso se crea con IF NOT EXISTS y queda tal como estaba, con sus datos.
 */
const MIGRACIONES = [
  `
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
  CREATE TABLE cache (
    usuario_id TEXT NOT NULL,
    clave TEXT NOT NULL,
    datos TEXT NOT NULL,
    actualizado_en INTEGER NOT NULL,
    PRIMARY KEY (usuario_id, clave)
  );
  CREATE TABLE borradores (
    usuario_id TEXT PRIMARY KEY,
    datos TEXT NOT NULL,
    actualizado_en INTEGER NOT NULL
  );
  CREATE TABLE cola (
    id TEXT PRIMARY KEY,
    usuario_id TEXT NOT NULL,
    datos TEXT NOT NULL,
    estado TEXT NOT NULL,
    error TEXT,
    incierta INTEGER NOT NULL DEFAULT 0,
    creada_en INTEGER NOT NULL
  );
  CREATE INDEX cola_por_usuario ON cola (usuario_id, creada_en);
  `,
];

async function migrar(db) {
  const { user_version: version } = await db.getFirstAsync('PRAGMA user_version');
  if (version >= MIGRACIONES.length) return;
  // Todo o nada: si el celular se apaga a la mitad, la próxima vez empieza de nuevo
  await db.withTransactionAsync(async () => {
    for (const sentencias of MIGRACIONES.slice(version)) await db.execAsync(sentencias);
    await db.execAsync(`PRAGMA user_version = ${MIGRACIONES.length}`);
  });
}

// ---------------------------------------------------------------------------
// Apertura (memorizada: se abre una sola vez) y turnos
// ---------------------------------------------------------------------------

let promesaBd = null;

async function iniciar() {
  const db = await SQLite.openDatabaseAsync(NOMBRE_BD);
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await migrar(db);
  return db;
}

/**
 * Abre la base (y la migra) la primera vez; después devuelve la misma.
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

let turno = Promise.resolve();

/**
 * Ejecuta las operaciones de a una y en el orden en que se pidieron.
 *
 * Las transacciones de expo-sqlite no son exclusivas: una consulta que cae en el
 * medio queda adentro y, si se deshacen, se pierde. Además, al cerrar la sesión,
 * borrar la copia tiene que ganarle a un guardado que se pidió antes.
 */
function enTurno(tarea) {
  const resultado = turno.then(async () => tarea(await abrirBaseDatos()));
  turno = resultado.catch(() => {});
  return resultado;
}

// ---------------------------------------------------------------------------
// Copia de los datos del servidor
// ---------------------------------------------------------------------------

/** Última copia de la cuenta: { datos, actualizadoEn } o null. */
export function leerCopia(usuarioId) {
  return enTurno(async (db) =>
    copiaDesdeFilas(
      await db.getAllAsync('SELECT clave, datos, actualizado_en FROM cache WHERE usuario_id = ?', usuarioId)
    )
  );
}

/** Reemplaza la copia. datos: { productos, solicitudes, comprobantes, clientes, cuenta }. */
export function guardarCopia(usuarioId, datos, ahora = Date.now()) {
  return enTurno((db) =>
    db.withTransactionAsync(async () => {
      for (const [clave, valor] of Object.entries(datos)) {
        await db.runAsync(
          `INSERT INTO cache (usuario_id, clave, datos, actualizado_en) VALUES (?, ?, ?, ?)
           ON CONFLICT(usuario_id, clave) DO UPDATE SET datos = excluded.datos, actualizado_en = excluded.actualizado_en`,
          usuarioId,
          clave,
          JSON.stringify(valor),
          ahora
        );
      }
    })
  );
}

/** Borra la copia de la cuenta. Su cola y su borrador quedan: son lo que la persona escribió. */
export function borrarCopia(usuarioId) {
  return enTurno(async (db) => {
    await db.runAsync('DELETE FROM cache WHERE usuario_id = ?', usuarioId);
  });
}

// ---------------------------------------------------------------------------
// Cola de solicitudes por enviar
// ---------------------------------------------------------------------------

const COLUMNAS_COLA = 'id, datos, estado, error, incierta, creada_en';

const guardarTextoBorrador = (db, usuarioId, borrador) =>
  db.runAsync(
    `INSERT INTO borradores (usuario_id, datos, actualizado_en) VALUES (?, ?, ?)
     ON CONFLICT(usuario_id) DO UPDATE SET datos = excluded.datos, actualizado_en = excluded.actualizado_en`,
    usuarioId,
    JSON.stringify(borrador),
    Date.now()
  );

/** Solicitudes en cola de la cuenta, de la más antigua a la más nueva (ver entradaDesdeFila). */
export function leerCola(usuarioId) {
  return enTurno(async (db) =>
    (
      await db.getAllAsync(
        `SELECT ${COLUMNAS_COLA} FROM cola WHERE usuario_id = ? ORDER BY creada_en, rowid`,
        usuarioId
      )
    ).map(entradaDesdeFila)
  );
}

/**
 * Agrega una solicitud a la cola y vacía el borrador, en la misma transacción:
 * si la app se cierra, el pedido no puede quedar a la vez en la cola y en el
 * carrito (la persona lo enviaría dos veces).
 */
export function encolar(usuarioId, { id, items, nota = '' }, ahora = Date.now()) {
  return enTurno((db) =>
    db.withTransactionAsync(async () => {
      await db.runAsync(
        'INSERT INTO cola (id, usuario_id, datos, estado, creada_en) VALUES (?, ?, ?, ?, ?)',
        id,
        usuarioId,
        JSON.stringify({ items, nota }),
        ESTADOS_COLA.PENDIENTE,
        ahora
      );
      await db.runAsync('DELETE FROM borradores WHERE usuario_id = ?', usuarioId);
    })
  );
}

/** Cambia estado, error o incierta (solo lo que venga). Devuelve false si la entrada ya no existe. */
export function actualizarEnCola(usuarioId, id, { estado = null, error = null, incierta = null }) {
  return enTurno(async (db) => {
    const { changes } = await db.runAsync(
      `UPDATE cola SET estado = COALESCE(?, estado), error = COALESCE(?, error), incierta = COALESCE(?, incierta)
       WHERE usuario_id = ? AND id = ?`,
      estado,
      error,
      incierta === null ? null : Number(incierta),
      usuarioId,
      id
    );
    return changes > 0;
  });
}

/** Quita una solicitud de la cola. Devuelve false si ya no estaba. */
export function quitarDeCola(usuarioId, id) {
  return enTurno(async (db) => {
    const { changes } = await db.runAsync('DELETE FROM cola WHERE usuario_id = ? AND id = ?', usuarioId, id);
    return changes > 0;
  });
}

/**
 * Pasa una solicitud de la cola al borrador del carrito, todo junto.
 * Devuelve el borrador, o null si la entrada no existe o no se puede leer.
 */
export function devolverAlBorrador(usuarioId, id) {
  return enTurno(async (db) => {
    let borrador = null;
    await db.withTransactionAsync(async () => {
      const fila = await db.getFirstAsync(
        `SELECT ${COLUMNAS_COLA} FROM cola WHERE usuario_id = ? AND id = ?`,
        usuarioId,
        id
      );
      borrador = fila ? borradorDesdeEntrada(entradaDesdeFila(fila)) : null;
      if (!borrador) return;
      await guardarTextoBorrador(db, usuarioId, borrador);
      await db.runAsync('DELETE FROM cola WHERE usuario_id = ? AND id = ?', usuarioId, id);
    });
    return borrador;
  });
}

// ---------------------------------------------------------------------------
// Borrador del carrito
// ---------------------------------------------------------------------------

/** { carrito: { productoId: cantidad }, nota } o null. */
export function leerBorrador(usuarioId) {
  return enTurno(async (db) =>
    borradorDesdeTexto((await db.getFirstAsync('SELECT datos FROM borradores WHERE usuario_id = ?', usuarioId))?.datos)
  );
}

/** Guarda el borrador; null lo borra. */
export function guardarBorrador(usuarioId, borrador) {
  return enTurno(async (db) => {
    if (borrador) await guardarTextoBorrador(db, usuarioId, borrador);
    else await db.runAsync('DELETE FROM borradores WHERE usuario_id = ?', usuarioId);
  });
}

// ---------------------------------------------------------------------------
// Perfil de la cuenta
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

export function obtenerPerfil(usuarioId) {
  return enTurno(async (db) =>
    filaAPerfil(await db.getFirstAsync('SELECT * FROM perfiles WHERE usuario_id = ?', usuarioId))
  );
}

/** Borra el perfil de la cuenta (al cerrar sesión: son datos personales). */
export function borrarPerfil(usuarioId) {
  return enTurno(async (db) => {
    await db.runAsync('DELETE FROM perfiles WHERE usuario_id = ?', usuarioId);
  });
}

export async function guardarPerfil({
  usuarioId,
  nombre,
  correo,
  telefono = '',
  direccion = '',
  cedula = '',
  imagen = null,
}) {
  validarPerfil({ usuarioId, nombre, correo });
  await enTurno((db) =>
    db.runAsync(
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
    )
  );
}
