/**
 * baseDatos.js — Base local SQLite de Mano Poderosa (Android e iOS).
 *
 * Desde que existe el servidor, productos y solicitudes viven allá (ver
 * tienda.js). Aquí solo queda el PERFIL de cada cuenta, que el backend no
 * tiene: se guarda únicamente en este dispositivo.
 *
 * En web Metro usa baseDatos.web.js, que ofrece la misma API en memoria
 * (así expo-sqlite nunca entra al paquete web).
 */
import * as SQLite from 'expo-sqlite';

import { ErrorNegocio } from './errores';

const NOMBRE_BD = 'mano_dura.db';

// Perfil local (un registro por cuenta). IF NOT EXISTS evita errores si ya existe.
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

// ---------------------------------------------------------------------------
// Apertura (memorizada: se abre una sola vez)
// ---------------------------------------------------------------------------

let promesaBd = null;

async function iniciar() {
  const db = await SQLite.openDatabaseAsync(NOMBRE_BD);
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync(TABLA_PERFILES);
  return db;
}

/**
 * Abre la base (y crea la tabla) la primera vez; después devuelve la misma.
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
