/**
 * baseDatos.web.js — Gemelo de baseDatos.js para la versión web.
 *
 * expo-sqlite en web necesita archivos .wasm y una configuración extra de Metro
 * que este proyecto no usa. Metro elige este archivo en web en lugar de
 * baseDatos.js, así expo-sqlite nunca entra al paquete web.
 *
 * - Copia, cola y borradores: en localStorage, para que sigan al recargar la
 *   página. Cada "tabla" es una lista de filas con las mismas columnas que en SQLite.
 * - Perfil: solo en memoria; al recargar se pierde.
 * - El token de la sesión NUNCA se guarda aquí: cualquier script de la página
 *   puede leer localStorage. Al recargar hay que volver a entrar.
 *
 * localStorage responde en el acto, por eso no hacen falta turnos ni transacciones.
 */
import { ErrorNegocio } from './errores';
import {
  ESTADOS_COLA,
  borradorDesdeEntrada,
  borradorDesdeTexto,
  copiaDesdeFilas,
  entradaDesdeFila,
} from './registrosLocales';

const clonar = (valor) => JSON.parse(JSON.stringify(valor));

// ---------------------------------------------------------------------------
// Tablas
// ---------------------------------------------------------------------------

const PREFIJO = 'mano_poderosa:';

// Respaldo si el navegador bloquea localStorage (por ejemplo, en modo privado)
const memoria = new Map();
const almacenEnMemoria = {
  getItem: (clave) => memoria.get(clave) ?? null,
  setItem: (clave, valor) => memoria.set(clave, valor),
};

function almacen() {
  try {
    return globalThis.localStorage || almacenEnMemoria;
  } catch {
    return almacenEnMemoria;
  }
}

function leerTabla(tabla) {
  try {
    const filas = JSON.parse(almacen().getItem(PREFIJO + tabla));
    return Array.isArray(filas) ? filas : [];
  } catch {
    return []; // Dañada: como si no hubiera nada
  }
}

// Lanza si no hay espacio: quien llama decide si es grave
const escribirTabla = (tabla, filas) => almacen().setItem(PREFIJO + tabla, JSON.stringify(filas));

const deCuenta = (usuarioId) => (fila) => fila.usuario_id === usuarioId;
const deOtraCuenta = (usuarioId) => (fila) => fila.usuario_id !== usuarioId;

// Misma firma que la versión nativa: en web no hay nada que abrir
export async function abrirBaseDatos() {
  return null;
}

// ---------------------------------------------------------------------------
// Copia de los datos del servidor
// ---------------------------------------------------------------------------

export async function leerCopia(usuarioId) {
  return copiaDesdeFilas(leerTabla('cache').filter(deCuenta(usuarioId)));
}

export async function guardarCopia(usuarioId, datos, ahora = Date.now()) {
  const nuevas = Object.entries(datos).map(([clave, valor]) => ({
    usuario_id: usuarioId,
    clave,
    datos: JSON.stringify(valor),
    actualizado_en: ahora,
  }));
  escribirTabla('cache', [...leerTabla('cache').filter(deOtraCuenta(usuarioId)), ...nuevas]);
}

export async function borrarCopia(usuarioId) {
  escribirTabla('cache', leerTabla('cache').filter(deOtraCuenta(usuarioId)));
}

// ---------------------------------------------------------------------------
// Cola de solicitudes por enviar
// ---------------------------------------------------------------------------

const esEntrada = (usuarioId, id) => (fila) => fila.usuario_id === usuarioId && fila.id === id;

export async function leerCola(usuarioId) {
  return leerTabla('cola')
    .filter(deCuenta(usuarioId))
    .sort((a, b) => a.creada_en - b.creada_en) // sort respeta el orden de llegada en los empates
    .map(entradaDesdeFila);
}

export async function encolar(usuarioId, { id, items, nota = '' }, ahora = Date.now()) {
  const fila = {
    id,
    usuario_id: usuarioId,
    datos: JSON.stringify({ items, nota }),
    estado: ESTADOS_COLA.PENDIENTE,
    error: null,
    incierta: 0,
    creada_en: ahora,
  };
  // Primero la cola: si no hay espacio, falla aquí y el borrador sigue intacto
  escribirTabla('cola', [...leerTabla('cola'), fila]);
  escribirBorrador(usuarioId, null);
}

export async function actualizarEnCola(usuarioId, id, { estado = null, error = null, incierta = null }) {
  const filas = leerTabla('cola');
  const fila = filas.find(esEntrada(usuarioId, id));
  if (!fila) return false;
  fila.estado = estado ?? fila.estado;
  fila.error = error ?? fila.error;
  fila.incierta = incierta === null ? fila.incierta : Number(incierta);
  escribirTabla('cola', filas);
  return true;
}

export async function quitarDeCola(usuarioId, id) {
  const filas = leerTabla('cola');
  const quedan = filas.filter((fila) => !esEntrada(usuarioId, id)(fila));
  escribirTabla('cola', quedan);
  return quedan.length < filas.length;
}

export async function devolverAlBorrador(usuarioId, id) {
  const fila = leerTabla('cola').find(esEntrada(usuarioId, id));
  const borrador = fila ? borradorDesdeEntrada(entradaDesdeFila(fila)) : null;
  if (!borrador) return null;
  escribirBorrador(usuarioId, borrador);
  await quitarDeCola(usuarioId, id);
  return borrador;
}

// ---------------------------------------------------------------------------
// Borrador del carrito
// ---------------------------------------------------------------------------

function escribirBorrador(usuarioId, borrador) {
  const otros = leerTabla('borradores').filter(deOtraCuenta(usuarioId));
  const propio = { usuario_id: usuarioId, datos: JSON.stringify(borrador), actualizado_en: Date.now() };
  escribirTabla('borradores', borrador ? [...otros, propio] : otros);
}

export async function leerBorrador(usuarioId) {
  return borradorDesdeTexto(leerTabla('borradores').find(deCuenta(usuarioId))?.datos);
}

export async function guardarBorrador(usuarioId, borrador) {
  escribirBorrador(usuarioId, borrador);
}

// ---------------------------------------------------------------------------
// Perfil de la cuenta
// ---------------------------------------------------------------------------

// usuarioId -> perfil (misma idea que la tabla perfiles)
let perfiles = {};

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
  return clonar(perfiles[usuarioId] || null);
}

export async function borrarPerfil(usuarioId) {
  const { [usuarioId]: _borrado, ...resto } = perfiles;
  perfiles = resto;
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
  perfiles = {
    ...perfiles,
    [usuarioId]: {
      usuarioId,
      nombre: String(nombre).trim(),
      correo: String(correo).trim(),
      telefono: String(telefono).trim(),
      direccion: String(direccion).trim(),
      cedula: String(cedula).trim(),
      imagen,
      actualizadoEn: Date.now(),
    },
  };
}
