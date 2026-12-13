/**
 * areaSegura.js — Reemplazo de react-native-safe-area-context para las pruebas (no lo usa la app).
 *
 * El módulo real mide las barras del sistema con código nativo, que Jest no tiene.
 * Aquí los márgenes son los que fije la prueba (por defecto, ninguno, como en web).
 * No usa jest.fn: las pruebas llaman a resetAllMocks y lo dejarían sin respuesta.
 */
const SIN_MARGENES = { top: 0, right: 0, bottom: 0, left: 0 };
let actuales = SIN_MARGENES;

/** Simula un celular con estas barras: { top, bottom } en dp. */
export function fijarMargenes(margenes = {}) {
  actuales = { ...SIN_MARGENES, ...margenes };
}

export const initialWindowMetrics = { frame: { x: 0, y: 0, width: 375, height: 812 }, insets: SIN_MARGENES };
export const SafeAreaProvider = ({ children }) => children;
export const useSafeAreaInsets = () => actuales;
