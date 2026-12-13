/**
 * redSimulada.js — Reemplazo de expo-network para las pruebas (no lo usa la app).
 *
 * La prueba cambia la red con cambiarRed() y la app se entera por su oyente,
 * igual que en el celular.
 */
export const NetworkStateType = { NONE: 'NONE', WIFI: 'WIFI' };

let tipo = NetworkStateType.WIFI;
const oyentes = new Set();

export const getNetworkStateAsync = async () => ({ type: tipo });

export function addNetworkStateListener(oyente) {
  oyentes.add(oyente);
  return { remove: () => oyentes.delete(oyente) };
}

export function cambiarRed(hayRed) {
  tipo = hayRed ? NetworkStateType.WIFI : NetworkStateType.NONE;
  oyentes.forEach((oyente) => oyente({ type: tipo }));
}

export const cuantosOyentes = () => oyentes.size;
