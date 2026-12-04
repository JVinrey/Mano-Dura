/**
 * SelectorCantidad — Control segmentado "− cantidad +" para ajustar un número.
 *
 * Props:
 * - valor: cantidad actual
 * - onMenos / onMas: funciones que se llaman al tocar − o +
 * - min: valor mínimo; con ese valor el botón − queda deshabilitado (por defecto 0)
 * - max: valor máximo; con ese valor el botón + queda deshabilitado (sin tope si no se indica)
 * - deshabilitado: bloquea los dos botones
 * - rojoEnMin: true para pintar el número en rojo cuando llega al mínimo (ej.: stock agotado)
 * - etiqueta: de qué producto es, para lectores de pantalla (ej.: "Arroz")
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORES, RADIO } from '../../theme';

export default function SelectorCantidad({
  valor,
  onMenos,
  onMas,
  min = 0,
  max,
  deshabilitado = false,
  rojoEnMin = false,
  etiqueta = '',
}) {
  const sinMenos = deshabilitado || valor <= min;
  const sinMas = deshabilitado || (max != null && valor >= max);
  const sufijo = etiqueta ? ` a ${etiqueta}` : '';

  return (
    <View style={styles.selector}>
      <Pressable
        style={({ pressed }) => [styles.boton, sinMenos && styles.inactivo, pressed && styles.presionado]}
        onPress={onMenos}
        disabled={sinMenos}
        hitSlop={4} // 40 px visibles + 4 de margen = 48 px de área táctil
        accessibilityRole="button"
        accessibilityState={{ disabled: sinMenos }}
        accessibilityLabel={`Restar 1 unidad${sufijo}`}
      >
        <Text style={styles.signo}>−</Text>
      </Pressable>
      <Text
        style={[styles.cantidad, rojoEnMin && valor <= min && styles.cantidadMinima]}
        accessibilityLabel={`Cantidad: ${valor}`}
      >
        {valor}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.boton, sinMas && styles.inactivo, pressed && styles.presionado]}
        onPress={onMas}
        disabled={sinMas}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityState={{ disabled: sinMas }}
        accessibilityLabel={`Sumar 1 unidad${sufijo}`}
      >
        <Text style={styles.signo}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORES.relleno,
    borderRadius: RADIO.pill,
  },
  boton: {
    width: 40,
    height: 40,
    borderRadius: RADIO.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactivo: {
    opacity: 0.3,
  },
  presionado: {
    opacity: 0.6,
  },
  signo: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORES.texto,
  },
  cantidad: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: COLORES.texto,
    fontVariant: ['tabular-nums'],
  },
  cantidadMinima: {
    color: COLORES.peligro,
  },
});
