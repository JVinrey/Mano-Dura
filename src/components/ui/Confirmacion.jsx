/**
 * Confirmacion — Pregunta en pantalla antes de guardar algo importante.
 *
 * Reemplaza a Alert.alert (que no funciona en web): se dibuja dentro de la
 * misma tarjeta, con el texto de la pregunta y dos botones.
 *
 * Props:
 * - texto: la pregunta (por ejemplo, "¿Anotar un cargo de $4.00 a Ana?")
 * - textoConfirmar: texto del botón que confirma (por defecto "Sí, guardar")
 * - onConfirmar / onVolver: funciones de cada botón
 * - cargando: true mientras se guarda (bloquea los botones)
 * - peligro: true para acciones destructivas (botón y texto en rojo)
 */
import { StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, TIPO } from '../../theme';
import Boton from './Boton';

export default function Confirmacion({
  texto,
  textoConfirmar = 'Sí, guardar',
  onConfirmar,
  onVolver,
  cargando = false,
  peligro = false,
}) {
  return (
    <View style={styles.contenedor} accessibilityLiveRegion="polite">
      <Text style={[styles.texto, peligro && styles.textoPeligro]}>{texto}</Text>
      <View style={styles.acciones}>
        <Boton
          texto={textoConfirmar}
          variante={peligro ? 'peligro' : 'primario'}
          onPress={onConfirmar}
          cargando={cargando}
          compacto
          style={styles.boton}
        />
        <Boton
          texto="Volver"
          variante="secundario"
          onPress={onVolver}
          disabled={cargando}
          compacto
          style={styles.boton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    marginTop: ESPACIO.md,
    gap: ESPACIO.md,
  },
  texto: {
    ...TIPO.cuerpoFuerte,
    fontSize: 14,
  },
  textoPeligro: {
    color: COLORES.peligro,
  },
  acciones: {
    flexDirection: 'row',
    gap: ESPACIO.sm,
  },
  boton: {
    flex: 1,
  },
});
