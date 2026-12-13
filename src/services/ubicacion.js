/**
 * ubicacion.js — Lee la posición actual del celular.
 *
 * La precisión balanceada es rápida y suficiente para encontrar el depósito. En Android
 * usa la "Precisión de la ubicación" de Google: si está apagada, el sistema ofrece
 * encenderla. Quien responde "No, gracias" todavía tiene el GPS, así que se pide la
 * posición con él, sin volver a preguntar.
 */
import * as Location from 'expo-location';

const SIN_PRECISION_DE_GOOGLE = 'ERR_LOCATION_SETTINGS_UNSATISFIED';

/** Devuelve { latitud, longitud, precision }. Requiere el permiso ya concedido. */
export async function leerUbicacion() {
  let posicion;
  try {
    posicion = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  } catch (e) {
    if (e?.code !== SIN_PRECISION_DE_GOOGLE) throw e;
    posicion = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      mayShowUserSettingsDialog: false,
    });
  }
  const { latitude, longitude, accuracy } = posicion.coords;
  return { latitud: latitude, longitud: longitude, precision: accuracy };
}
