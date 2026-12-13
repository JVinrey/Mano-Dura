/**
 * conexion.js — Lo que el celular dice sobre su red (expo-network).
 *
 * Es solo una pista: estar conectado a un Wi-Fi no garantiza que haya internet,
 * e isInternetReachable puede faltar o equivocarse. Quien decide si hay conexión
 * es el resultado de cada petición; esto sirve para saber CUÁNDO volver a intentar.
 */
import * as Network from 'expo-network';

// Único caso seguro: el sistema dice que no hay ninguna red activa. Con tipo
// desconocido, expo-network también informa isConnected = false en Android.
const sinNingunaRed = (estado) => estado?.type === Network.NetworkStateType.NONE;

/** true solo si es seguro que nada puede salir del celular. */
export async function redCortada() {
  try {
    return sinNingunaRed(await Network.getNetworkStateAsync());
  } catch {
    return false;
  }
}

/** Llama a alCambiar(hayRed) en cada cambio de red. Devuelve la función para dejar de escuchar. */
export function alCambiarRed(alCambiar) {
  const suscripcion = Network.addNetworkStateListener((estado) => alCambiar(!sinNingunaRed(estado)));
  return () => suscripcion.remove();
}
