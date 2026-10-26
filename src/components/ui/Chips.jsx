/**
 * Chips — Fila de opciones para filtrar o elegir (solo una a la vez).
 *
 * Props:
 * - opciones: array de { clave, texto, cantidad? }
 * - seleccionada: clave de la opción elegida
 * - onCambiar: función que recibe la clave de la opción tocada
 * - etiqueta: descripción del grupo para lectores de pantalla
 */
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { COLORES, ESPACIO, LINEA, RADIO } from '../../theme';

export default function Chips({ opciones, seleccionada, onCambiar, etiqueta }) {
  return (
    // ScrollView horizontal: si las opciones no entran, se deslizan de costado
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.fila}
      style={styles.scroll}
      accessibilityRole="radiogroup"
      accessibilityLabel={etiqueta}
    >
      {opciones.map((opcion) => {
        const activa = opcion.clave === seleccionada;
        const conCantidad = opcion.cantidad != null;
        return (
          <Pressable
            key={opcion.clave}
            style={({ pressed }) => [styles.chip, activa && styles.chipActivo, pressed && styles.presionado]}
            onPress={() => onCambiar(opcion.clave)}
            accessibilityRole="radio"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={conCantidad ? `${opcion.texto}, ${opcion.cantidad}` : opcion.texto}
            hitSlop={4}
          >
            <Text style={[styles.texto, activa && styles.textoActivo]} numberOfLines={1}>
              {opcion.texto}
              {/* La cantidad va con menos peso para que se lea primero el nombre */}
              {conCantidad ? (
                <Text style={[styles.cantidad, activa && styles.cantidadActiva]}>  {opcion.cantidad}</Text>
              ) : null}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0, // Evita que el ScrollView ocupe más alto del necesario
    marginBottom: ESPACIO.lg,
  },
  fila: {
    gap: ESPACIO.sm,
  },
  chip: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: ESPACIO.lg,
    borderRadius: RADIO.pill,
    borderWidth: LINEA,
    borderColor: COLORES.textoTenue,
    backgroundColor: 'transparent',
  },
  chipActivo: {
    backgroundColor: COLORES.primario,
    borderColor: COLORES.primario,
  },
  presionado: {
    opacity: 0.7,
  },
  texto: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORES.textoSuave,
  },
  textoActivo: {
    color: COLORES.sobrePrimario,
  },
  cantidad: {
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
  },
  cantidadActiva: {
    color: COLORES.sobrePrimarioSuave,
  },
});
