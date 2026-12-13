/**
 * BandaConexion — Franja discreta que dice que lo que se ve es la copia guardada.
 *
 * Con los datos al día no se dibuja nada.
 *
 * Props:
 * - conexion: { estado, actualizadoEn } (ver useDatosTienda)
 * - ayuda: qué se puede hacer mientras tanto (solo si falló la conexión)
 * - onReintentar: vuelve a leer del servidor
 * - reintentando: true mientras se lee
 */
import { StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, TIPO } from '../theme';
import { formatearFechaHora } from '../utils/solicitudes';
import Boton from './ui/Boton';

const TEXTOS = {
  actualizando: 'Actualizando…',
  sinConexion: 'Sin conexión',
  sinRespuesta: 'La tienda no responde',
};

export default function BandaConexion({ conexion, ayuda = '', onReintentar, reintentando = false }) {
  const texto = TEXTOS[conexion.estado];
  if (!texto) return null;
  const fallo = conexion.estado !== 'actualizando';
  return (
    <View style={[styles.banda, fallo && styles.conFalla]} accessibilityLiveRegion="polite">
      <View style={styles.textos}>
        <Text style={[styles.titulo, fallo && styles.tituloFalla]}>
          {texto}
          {conexion.actualizadoEn ? ` · datos del ${formatearFechaHora(conexion.actualizadoEn)}` : ''}
        </Text>
        {fallo && ayuda ? <Text style={styles.ayuda}>{ayuda}</Text> : null}
      </View>
      {fallo ? (
        <Boton
          texto="Reintentar"
          variante="fantasma"
          compacto
          onPress={onReintentar}
          cargando={reintentando}
          accessibilityLabel="Reintentar la conexión"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.sm,
    paddingVertical: ESPACIO.xs,
    paddingLeft: ESPACIO.xl,
    paddingRight: ESPACIO.md,
    backgroundColor: COLORES.relleno,
  },
  conFalla: {
    backgroundColor: COLORES.avisoFondo,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    ...TIPO.detalle,
    fontWeight: '600',
  },
  tituloFalla: {
    color: COLORES.aviso,
  },
  ayuda: {
    ...TIPO.detalle,
    fontSize: 12,
  },
});
