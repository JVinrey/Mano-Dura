/**
 * autenticacion.js — Sesión de laboratorio con Bearer token (DummyJSON).
 *
 * No reemplaza el login de la tienda (admin / cliente). Solo sirve para la
 * práctica de autenticación: pedir un token, guardarlo y llamar a /auth/me.
 *
 * El token se guarda con expo-secure-store cuando el dispositivo lo permite.
 * En web, o si el almacén seguro no está disponible, queda solo en memoria
 * de esta ejecución: no se escribe en localStorage ni se muestra en pantalla.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const CLAVE_TOKEN = 'mano_dura_token_laboratorio';
const URL_BASE = 'https://dummyjson.com';

// Respaldo cuando SecureStore no existe (web o dispositivo sin almacén seguro).
let tokenEnMemoria = null;

async function almacenDisponible() {
  if (Platform.OS === 'web') return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function guardarToken(token) {
  if (await almacenDisponible()) {
    await SecureStore.setItemAsync(CLAVE_TOKEN, token);
    tokenEnMemoria = null;
    return 'seguro';
  }
  tokenEnMemoria = token;
  return 'memoria';
}

export async function leerToken() {
  if (await almacenDisponible()) {
    try {
      return await SecureStore.getItemAsync(CLAVE_TOKEN);
    } catch {
      return tokenEnMemoria;
    }
  }
  return tokenEnMemoria;
}

export async function borrarToken() {
  tokenEnMemoria = null;
  if (await almacenDisponible()) {
    await SecureStore.deleteItemAsync(CLAVE_TOKEN);
  }
}

async function leerJson(respuesta) {
  return respuesta.json().catch(() => ({}));
}

/**
 * Pide un token a DummyJSON. No lo guarda: quien llama decide si persistirlo.
 */
export async function iniciarSesion(usuario, clave) {
  let respuesta;
  try {
    respuesta = await fetch(`${URL_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usuario, password: clave, expiresInMins: 30 }),
    });
  } catch {
    throw new Error('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
  }

  const datos = await leerJson(respuesta);
  if (!respuesta.ok) {
    const error = new Error(datos.message || `La autenticación fue rechazada (HTTP ${respuesta.status}).`);
    error.status = respuesta.status;
    throw error;
  }
  if (!datos.accessToken || datos.id == null || !datos.username) {
    throw new Error('La respuesta no contiene los datos de autenticación esperados.');
  }

  return {
    token: datos.accessToken,
    usuario: {
      id: datos.id,
      username: datos.username,
      nombre: `${datos.firstName || ''} ${datos.lastName || ''}`.trim(),
    },
  };
}

/**
 * Llama al recurso protegido /auth/me. El token viaja en Authorization: Bearer.
 * Si el servidor responde 401 o 403, el error incluye status para mostrarlo.
 */
export async function consultarPerfilProtegido(token) {
  let respuesta;
  try {
    respuesta = await fetch(`${URL_BASE}/auth/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
  }

  const datos = await leerJson(respuesta);
  if (!respuesta.ok) {
    const error = new Error(datos.message || `El servidor rechazó la solicitud (HTTP ${respuesta.status}).`);
    error.status = respuesta.status;
    throw error;
  }
  return datos;
}
