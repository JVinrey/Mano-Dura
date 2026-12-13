/**
 * TarjetaSolicitud — Una solicitud en "Mis solicitudes" del cliente.
 *
 * Con memo: solo se redibuja si cambia la solicitud o su confirmación.
 *
 * Props:
 * - solicitud
 * - confirmando: true si se está preguntando "¿Cancelar la solicitud?"
 * - guardando: bloquea los botones
 * - onEditar / onConfirmarCancelacion: función (solicitud)
 * - onPedirConfirmacion: función (id | null)
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import { ESTADOS, ESTADOS_ACTIVOS, TONO_ESTADO, formatearFechaHora, totalSolicitud } from '../utils/solicitudes';
import Boton from './ui/Boton';
import Etiqueta from './ui/Etiqueta';
import Tarjeta from './ui/Tarjeta';

function TarjetaSolicitud({
  solicitud,
  confirmando,
  guardando,
  onEditar,
  onPedirConfirmacion,
  onConfirmarCancelacion,
}) {
  const pendiente = solicitud.estado === ESTADOS.PENDIENTE;
  const cancelable = pendiente || solicitud.estado === ESTADOS.EN_PREPARACION;
  const cerrada = !ESTADOS_ACTIVOS.includes(solicitud.estado);
  return (
    <Tarjeta>
      {/* Código y fecha a la izquierda; estado a la derecha */}
      <View style={styles.cabecera}>
        <View style={styles.info}>
          <Text style={[styles.codigo, cerrada && styles.textoCerrada]}>Código {solicitud.codigo}</Text>
          <Text style={styles.detalle}>{formatearFechaHora(solicitud.creadaEn)}</Text>
        </View>
        <View style={styles.lado}>
          <Etiqueta texto={solicitud.estado} tono={TONO_ESTADO[solicitud.estado] || 'neutro'} />
        </View>
      </View>

      {/* Productos de la solicitud */}
      <View style={styles.items}>
        {solicitud.items.map((i) => (
          <View key={i.productoId} style={styles.filaItem}>
            <Text style={styles.textoItem} numberOfLines={1}>
              {i.cantidad} × {i.nombre}
            </Text>
            <Text style={styles.detalle}>{formatearPrecio(i.precio * i.cantidad)}</Text>
          </View>
        ))}
      </View>
      {solicitud.nota ? <Text style={styles.nota}>Nota: {solicitud.nota}</Text> : null}
      <View style={styles.filaTotal}>
        <Text style={styles.rotulo}>Total</Text>
        <Text style={[styles.total, cerrada && styles.textoCerrada]}>
          {formatearPrecio(totalSolicitud(solicitud))}
        </Text>
      </View>

      {/* Editar solo en Pendiente; cancelar en Pendiente o En preparación */}
      {cancelable && !confirmando && (
        <View style={styles.acciones}>
          {pendiente ? (
            <Boton
              texto="Editar"
              variante="secundario"
              onPress={() => onEditar(solicitud)}
              disabled={guardando}
              compacto
              style={styles.botonAccion}
              accessibilityLabel={`Editar solicitud ${solicitud.codigo}`}
            />
          ) : null}
          <Boton
            texto="Cancelar"
            variante="peligro"
            onPress={() => onPedirConfirmacion(solicitud.id)}
            disabled={guardando}
            compacto
            style={styles.botonAccion}
            accessibilityLabel={`Cancelar solicitud ${solicitud.codigo}`}
          />
        </View>
      )}

      {/* Confirmación en la misma tarjeta (Alert no funciona en web) */}
      {cancelable && confirmando && (
        <View style={styles.confirmacion} accessibilityLiveRegion="polite">
          <Text style={styles.textoConfirmacion}>
            ¿Cancelar la solicitud? Se devolverán los productos al stock.
          </Text>
          <View style={styles.acciones}>
            <Boton
              texto="Sí, cancelar"
              variante="peligro"
              onPress={() => onConfirmarCancelacion(solicitud)}
              cargando={guardando}
              compacto
              style={styles.botonAccion}
            />
            <Boton
              texto="Volver"
              variante="secundario"
              onPress={() => onPedirConfirmacion(null)}
              disabled={guardando}
              compacto
              style={styles.botonAccion}
            />
          </View>
        </View>
      )}
    </Tarjeta>
  );
}

export default memo(TarjetaSolicitud);

const styles = StyleSheet.create({
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ESPACIO.md,
  },
  info: {
    flex: 1, // Si el texto es largo, no empuja las etiquetas fuera de la tarjeta
    gap: 3,
  },
  lado: {
    alignItems: 'flex-end',
    gap: 6,
  },
  codigo: {
    ...TIPO.cuerpoFuerte,
    fontVariant: ['tabular-nums'],
  },
  textoCerrada: {
    color: COLORES.textoSuave, // Lo ya cerrado queda en segundo plano
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  items: {
    marginTop: ESPACIO.md,
    gap: ESPACIO.xs,
  },
  filaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ESPACIO.md,
  },
  textoItem: {
    ...TIPO.cuerpo,
    flex: 1,
  },
  nota: {
    ...TIPO.detalle,
    marginTop: ESPACIO.sm,
  },
  filaTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: ESPACIO.md,
    paddingTop: ESPACIO.md,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  rotulo: {
    ...TIPO.caption,
  },
  total: {
    ...TIPO.precio,
  },
  acciones: {
    flexDirection: 'row', // Botones uno al lado del otro
    gap: ESPACIO.sm,
    marginTop: ESPACIO.lg,
  },
  botonAccion: {
    flex: 1, // Los botones ocupan el mismo ancho
  },
  confirmacion: {
    marginTop: ESPACIO.lg,
  },
  textoConfirmacion: {
    color: COLORES.peligro,
    fontSize: 14,
    fontWeight: '600',
  },
});
