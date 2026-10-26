/**
 * Tarjeta — Contenedor base de todas las tarjetas de la app.
 *
 * Props:
 * - children: contenido de la tarjeta
 * - plana: true = sin borde y con fondo gris claro (para bloques dentro de otra tarjeta)
 * - style: estilos extra (por ejemplo, para cambiar el padding)
 */
import { StyleSheet, View } from 'react-native';

import { COLORES, ESPACIO, LINEA, RADIO } from '../../theme';

export default function Tarjeta({ children, plana = false, style }) {
  return <View style={[styles.tarjeta, plana && styles.plana, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: COLORES.superficie,
    borderWidth: LINEA, // Línea finísima en vez de sombra: más limpio
    borderColor: COLORES.borde,
    borderRadius: RADIO.md,
    padding: ESPACIO.lg,
    marginBottom: ESPACIO.md,
  },
  plana: {
    backgroundColor: COLORES.relleno,
    borderWidth: 0,
  },
});
