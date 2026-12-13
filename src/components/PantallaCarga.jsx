/**
 * PantallaCarga — "Cargando…" al abrir la app, o el error con Reintentar.
 *
 * Props:
 * - error: texto del problema ('' = todavía cargando)
 * - onReintentar: vuelve a intentar la lectura
 * - onSalir: cierra la sesión (opcional: solo si hay una cuenta adentro)
 *
 * Ocupa toda la pantalla (sin barra superior ni menú): deja ella misma los
 * márgenes de las barras del sistema.
 */
import { StyleSheet, View } from 'react-native';

import { ESPACIO } from '../theme';
import Boton from './ui/Boton';
import EstadoVacio from './ui/EstadoVacio';
import ZonaSegura from './ui/ZonaSegura';

export default function PantallaCarga({ error = '', onReintentar, onSalir }) {
  return (
    <ZonaSegura style={styles.centrado}>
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
    </ZonaSegura>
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
