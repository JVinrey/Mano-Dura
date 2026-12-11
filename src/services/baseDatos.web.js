/**
 * baseDatos.web.js — Gemelo en memoria de baseDatos.js para la versión web.
 *
 * expo-sqlite en web necesita archivos .wasm y una configuración extra de Metro
 * que este proyecto no usa. Metro elige este archivo en web en lugar de
 * baseDatos.js, así expo-sqlite nunca entra al paquete web.
 *
 * Solo guarda el perfil local (productos y solicitudes viven en el servidor).
 * Los datos viven en una variable del módulo: al recargar la página se pierden.
 */
import { ErrorNegocio } from './errores';

const clonar = (valor) => JSON.parse(JSON.stringify(valor));

// usuarioId -> perfil (misma idea que la tabla perfiles)
let perfiles = {};

// Misma firma que la versión nativa: en web no hay nada que abrir
export async function abrirBaseDatos() {
  return null;
}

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

export async function guardarPerfil({ usuarioId, nombre, correo, telefono = '', direccion = '', cedula = '', imagen = null }) {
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
