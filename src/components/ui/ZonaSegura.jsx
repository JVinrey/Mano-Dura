/**
 * ZonaSegura — Pantalla completa que no queda debajo de las barras del sistema.
 *
 * Para las pantallas que se ven sin la barra superior ni el menú (carga, error
 * general). Dentro de MarcoPrincipal no se usa: el marco ya deja esos márgenes.
 *
 * Props: style, children.
 */
import { StyleSheet, View } from 'react-native';

import useMargenes from '../../estado/useMargenes';

export default function ZonaSegura({ style, children }) {
  const { arriba, abajo } = useMargenes();
  return <View style={[styles.lleno, { paddingTop: arriba, paddingBottom: abajo }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  lleno: {
    flex: 1,
  },
});
