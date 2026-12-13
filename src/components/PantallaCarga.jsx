/**
 * PantallaCarga — "Cargando…" al abrir la app, o el error con Reintentar.
 *
 * Props:
 * - error: texto del problema ('' = todavía cargando)
 * - onReintentar: vuelve a intentar la lectura
 * - onSalir: cierra la sesión (opcional: solo si hay una cuenta adentro)
 */
import { StyleSheet, View } from 'react-native';

import { ESPACIO } from '../theme';
import Boton from './ui/Boton';
import EstadoVacio from './ui/EstadoVacio';

export default function PantallaCarga({ error = '', onReintentar, onSalir }) {
  return (
    <View style={styles.centrado}>
      <EstadoVacio
        titulo={error || 'Cargando…'}
        detalle={
          error
            ? 'Revisa tu conexión e intenta de nuevo.'
            : 'Conectando con la tienda. La primera vez puede tardar hasta un minuto.'
        }
      >
        {error ? (
          <View style={styles.acciones}>
            <Boton texto="Reintentar" onPress={onReintentar} />
            {onSalir ? <Boton texto="Salir" variante="secundario" onPress={onSalir} /> : null}
          </View>
        ) : null}
      </EstadoVacio>
    </View>
  );
}

const styles = StyleSheet.create({
  centrado: {
    flex: 1,
    justifyContent: 'center',
  },
  acciones: {
    gap: ESPACIO.sm,
  },
});
