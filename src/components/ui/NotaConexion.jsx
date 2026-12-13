/**
 * NotaConexion — Aviso dentro de un formulario que no se puede guardar sin conexión.
 *
 * Se ve ANTES de tocar "Guardar". No bloquea el botón: el celular puede
 * equivocarse sobre la red, y si el envío falla el formulario conserva lo escrito.
 *
 * Props:
 * - visible: true si la última comunicación con el servidor falló
 * - texto: opcional, para explicar un caso distinto
 */
import { StyleSheet, Text } from 'react-native';

import { COLORES, ESPACIO } from '../../theme';

const TEXTO = 'Para guardar esto necesitas conexión. Lo que escribas sigue aquí mientras no cambies de pantalla.';

export default function NotaConexion({ visible, texto = TEXTO }) {
  if (!visible) return null;
  return (
    <Text style={styles.nota} accessibilityLiveRegion="polite">
      {texto}
    </Text>
  );
}

const styles = StyleSheet.create({
  nota: {
    color: COLORES.aviso,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: ESPACIO.md,
  },
});
