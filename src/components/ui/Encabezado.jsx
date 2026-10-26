/**
 * Encabezado — Título y subtítulo de cada pantalla.
 *
 * Props:
 * - antetitulo: texto chico en mayúsculas arriba del título (opcional)
 * - titulo: texto grande de la pantalla
 * - subtitulo: explicación corta debajo del título
 * - derecha: elemento opcional a la derecha del título (por ejemplo, un botón)
 */
import { StyleSheet, Text, View } from 'react-native';

import { ESPACIO, TIPO } from '../../theme';

export default function Encabezado({ antetitulo, titulo, subtitulo, derecha }) {
  return (
    <View style={styles.contenedor}>
      <View style={styles.textos}>
        {antetitulo ? <Text style={styles.antetitulo}>{antetitulo}</Text> : null}
        <Text style={styles.titulo} accessibilityRole="header">
          {titulo}
        </Text>
        {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
      </View>
      {derecha}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: ESPACIO.md,
    marginBottom: ESPACIO.xl,
  },
  textos: {
    flex: 1,
  },
  antetitulo: {
    ...TIPO.caption,
    marginBottom: ESPACIO.xs,
  },
  titulo: {
    ...TIPO.titulo,
  },
  subtitulo: {
    ...TIPO.subtitulo,
    marginTop: ESPACIO.xs,
  },
});
