/**
 * Miniatura — Foto del producto, o su inicial si no tiene foto.
 *
 * Props:
 * - imagen: URI de la foto (o null)
 * - nombre: nombre del producto (se usa su primera letra)
 * - tamano: ancho y alto en píxeles (por defecto 56)
 */
import { Image, StyleSheet, Text, View } from 'react-native';

import { COLORES } from '../../theme';

export default function Miniatura({ imagen, nombre, tamano = 56 }) {
  const medidas = { width: tamano, height: tamano };

  if (imagen) {
    // La foto es decorativa: el nombre ya se lee al lado
    return <Image source={{ uri: imagen }} style={[styles.base, medidas]} accessible={false} />;
  }

  return (
    <View style={[styles.base, styles.vacia, medidas]} accessible={false}>
      <Text style={[styles.inicial, { fontSize: Math.round(tamano * 0.32) }]}>
        {nombre.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 12,
    backgroundColor: COLORES.relleno, // También se ve mientras la foto carga
  },
  vacia: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inicial: {
    fontWeight: '700',
    color: COLORES.texto,
  },
});
