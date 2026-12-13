/**
 * useMargenes — Espacio que dejan libre las barras del sistema (estado arriba,
 * navegación abajo), para que nada quede debajo de ellas.
 *
 * Android dibuja la app de borde a borde: la barra de estado y la de navegación
 * flotan sobre el contenido. Su alto cambia según el celular (recorte de cámara,
 * gestos o tres botones), por eso se mide con react-native-safe-area-context y no
 * se escribe un número fijo.
 *
 * Devuelve { arriba, abajo } en dp, ya con un mínimo de aire: en web y en los
 * celulares con gestos las barras miden 0 o casi 0.
 * Solo se usa en los bordes de la pantalla (barra superior, menú, pantallas sin
 * menú): si se sumara también dentro, el margen quedaría doble.
 */
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ESPACIO } from '../theme';

export default function useMargenes() {
  const { top, bottom } = useSafeAreaInsets();
  return { arriba: top + ESPACIO.sm, abajo: Math.max(bottom, ESPACIO.md) };
}
