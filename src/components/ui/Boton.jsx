/**
 * Boton — Botón reutilizable de la app.
 *
 * Props:
 * - texto: lo que dice el botón
 * - onPress: función a ejecutar al tocarlo
 * - variante: 'primario' (negro) | 'secundario' (gris claro) | 'peligro' (rojo suave)
 *             | 'fantasma' (sin fondo, para acciones de poca importancia)
 * - disabled: deshabilita el botón
 * - cargando: muestra un indicador y deshabilita el botón
 * - compacto: versión más baja y con forma de píldora (para filas de listas)
 * - accessibilityLabel: texto para lectores de pantalla (por defecto, el texto visible)
 * - style: estilos extra para el contenedor
 */
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { COLORES, ESPACIO, RADIO } from '../../theme';

// Color del texto (y del indicador de carga) según la variante
const COLOR_TEXTO = {
  primario: COLORES.sobrePrimario,
  secundario: COLORES.texto,
  peligro: COLORES.peligro,
  fantasma: COLORES.textoSuave,
};

export default function Boton({
  texto,
  onPress,
  variante = 'primario',
  disabled = false,
  cargando = false,
  compacto = false,
  accessibilityLabel,
  style,
}) {
  const inactivo = disabled || cargando;
  const colorTexto = COLOR_TEXTO[variante] || COLOR_TEXTO.primario;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        compacto && styles.compacto,
        styles[variante],
        inactivo && styles.inactivo,
        pressed && styles.presionado,
        style,
      ]}
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || texto}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      hitSlop={compacto ? 4 : 0} // Agranda el área táctil de los botones chicos hasta ~48 px
    >
      {cargando ? (
        <ActivityIndicator color={colorTexto} />
      ) : (
        <Text style={[styles.texto, compacto && styles.textoCompacto, { color: colorTexto }]} numberOfLines={1}>
          {texto}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50, // Altura cómoda para tocar con el dedo
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: ESPACIO.xl,
    borderRadius: 12,
  },
  compacto: {
    minHeight: 40,
    paddingHorizontal: ESPACIO.lg,
    borderRadius: RADIO.pill,
  },
  primario: {
    backgroundColor: COLORES.primario,
  },
  secundario: {
    backgroundColor: COLORES.relleno,
  },
  peligro: {
    backgroundColor: COLORES.peligroFondo,
  },
  fantasma: {
    backgroundColor: 'transparent',
    paddingHorizontal: ESPACIO.sm,
  },
  inactivo: {
    opacity: 0.4, // Se ve apagado: no se puede presionar
  },
  presionado: {
    opacity: 0.7, // Respuesta visual al tocar
  },
  texto: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  textoCompacto: {
    fontSize: 14,
  },
});
