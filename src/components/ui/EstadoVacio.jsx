/**
 * EstadoVacio — Mensaje centrado que explica por qué una lista está vacía.
 *
 * Props:
 * - titulo: mensaje principal
 * - detalle: qué puede hacer el usuario
 * - children: acción opcional (por ejemplo, un botón para limpiar filtros)
 */
import { StyleSheet, Text, View } from 'react-native';

import { ESPACIO, TIPO } from '../../theme';

export default function EstadoVacio({ titulo, detalle, children }) {
  return (
    <View style={styles.vacio}>
      <Text style={styles.titulo}>{titulo}</Text>
      {detalle ? <Text style={styles.detalle}>{detalle}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  vacio: {
    alignItems: 'center',
    gap: ESPACIO.sm,
    paddingVertical: 48, // Mucho aire: el vacío también comunica
    paddingHorizontal: ESPACIO.xl,
  },
  titulo: {
    ...TIPO.cuerpoFuerte,
    fontSize: 16,
    textAlign: 'center',
  },
  detalle: {
    ...TIPO.subtitulo,
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 280,
  },
});
