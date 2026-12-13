/**
 * Aviso — Mensaje negro tipo "toast" con botón para cerrarlo.
 *
 * useMensaje lo oculta solo a los pocos segundos; el botón permite cerrarlo antes.
 *
 * Props:
 * - texto: mensaje a mostrar ('' o undefined = no se dibuja nada)
 * - onCerrar: función que oculta el aviso
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, RADIO, ZONA_TACTIL } from '../../theme';

export default function Aviso({ texto, onCerrar }) {
  if (!texto) return null;
  return (
    <View style={styles.mensaje} accessibilityLiveRegion="polite">
      <Text style={styles.texto} numberOfLines={2}>
        {texto}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.cerrar, pressed && styles.presionado]}
        onPress={onCerrar}
        accessibilityRole="button"
        accessibilityLabel="Cerrar mensaje"
      >
        <Text style={styles.textoCerrar}>Cerrar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  mensaje: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
    backgroundColor: COLORES.primario,
    paddingVertical: ESPACIO.xs,
    paddingLeft: ESPACIO.xl,
    paddingRight: ESPACIO.lg,
    borderRadius: RADIO.pill,
    marginHorizontal: ESPACIO.xl,
    marginTop: ESPACIO.md,
  },
  texto: {
    flex: 1,
    color: COLORES.sobrePrimario,
    fontSize: 14,
    fontWeight: '600',
  },
  cerrar: {
    minHeight: ZONA_TACTIL,
    minWidth: ZONA_TACTIL,
    justifyContent: 'center',
  },
  presionado: {
    opacity: 0.6,
  },
  textoCerrar: {
    color: COLORES.sobrePrimarioSuave,
    fontSize: 13,
    fontWeight: '600',
  },
});
