/**
 * Etiqueta — Pastilla pequeña para mostrar un estado (Pendiente, Agotado, etc.).
 *
 * Props:
 * - texto: lo que dice la etiqueta
 * - tono: 'neutro' | 'exito' | 'aviso' | 'peligro' | 'fuerte' (negro, para lo que requiere atención)
 * - style: estilos extra (por ejemplo, centrarla en una fila con un botón)
 */
import { StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, RADIO } from '../../theme';

// Colores de fondo y texto según el tono
const TONOS = {
  neutro: { fondo: COLORES.relleno, texto: COLORES.textoSuave },
  fuerte: { fondo: COLORES.primario, texto: COLORES.sobrePrimario },
  exito: { fondo: COLORES.exitoFondo, texto: COLORES.exito },
  aviso: { fondo: COLORES.avisoFondo, texto: COLORES.aviso },
  peligro: { fondo: COLORES.peligroFondo, texto: COLORES.peligro },
};

export default function Etiqueta({ texto, tono = 'neutro', style }) {
  const colores = TONOS[tono] || TONOS.neutro;
  return (
    <View style={[styles.etiqueta, { backgroundColor: colores.fondo }, style]}>
      <Text style={[styles.texto, { color: colores.texto }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: {
    alignSelf: 'flex-start',
    paddingVertical: 3,
    paddingHorizontal: ESPACIO.sm,
    borderRadius: RADIO.pill,
  },
  texto: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
