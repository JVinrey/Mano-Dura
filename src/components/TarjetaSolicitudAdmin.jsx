/**
 * TarjetaSolicitudAdmin — Una solicitud en la lista del administrador.
 *
 * Con memo: escribir el código de una solicitud no redibuja las demás.
 *
 * Props:
 * - solicitud
 * - entrega: { codigo, formaPago, montoPagado } escrito para esta solicitud
 * - error: texto del último error de esta solicitud ('' = ninguno)
 * - confirmando: true si se está preguntando "¿Cancelar la solicitud?"
 * - guardando: bloquea los botones
 * - onCambiarEntrega: función (id, cambios)
 * - onPedirConfirmacion: función (id | null)
 * - onAvanzar / onConfirmarCancelacion: función (solicitud)
 * - onEntregar: función (solicitud, entrega)
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import {
  ESTADOS,
  ESTADOS_ACTIVOS,
  SIGUIENTE_ESTADO,
  TONO_ESTADO,
  formatearFechaHora,
  totalSolicitud,
} from '../utils/solicitudes';
import Boton from './ui/Boton';
import CampoTexto from './ui/CampoTexto';
import Chips from './ui/Chips';
import Etiqueta from './ui/Etiqueta';
import Tarjeta from './ui/Tarjeta';

// Formas de pago al entregar (el servidor las exige).
// "Parcial": paga una parte (montoPagado) y el resto queda como deuda.
const FORMAS_PAGO = [
  { clave: 'efectivo', texto: 'Efectivo' },
  { clave: 'transferencia', texto: 'Transferencia' },
  { clave: 'credito', texto: 'Crédito' },
  { clave: 'parcial', texto: 'Parcial' },
];
const FORMA_PAGO_INICIAL = 'efectivo';

// Botón que avanza la solicitud, según el estado al que pasa. Corto: comparte la fila con Cancelar
const TEXTO_AVANZAR = { [ESTADOS.EN_PREPARACION]: 'Preparar', [ESTADOS.LISTA]: 'Marcar lista' };

// Nombre del cliente que viene con la solicitud (o su número si no llegó)
const nombreCliente = (solicitud) => solicitud.clienteNombre || `Cliente ${solicitud.cliente ?? ''}`.trim();

// Lo escrito para entregar, antes de tocar nada
export const ENTREGA_INICIAL = { codigo: '', formaPago: FORMA_PAGO_INICIAL, montoPagado: '' };

function TarjetaSolicitudAdmin({
  solicitud,
  entrega,
  error,
  confirmando,
  guardando,
  onCambiarEntrega,
  onPedirConfirmacion,
  onAvanzar,
  onConfirmarCancelacion,
  onEntregar,
}) {
  const activa = ESTADOS_ACTIVOS.includes(solicitud.estado);
  const siguiente = SIGUIENTE_ESTADO[solicitud.estado];
  const esLista = solicitud.estado === ESTADOS.LISTA;
  return (
    <Tarjeta>
      {/* Cliente y fecha a la izquierda; total y estado a la derecha */}
      <View style={styles.cabecera}>
        <View style={styles.info}>
          <Text style={[styles.nombre, !activa && styles.textoCerrada]} numberOfLines={2}>
            {nombreCliente(solicitud)}
          </Text>
          <Text style={styles.detalle}>
            Solicitud #{solicitud.id} · {formatearFechaHora(solicitud.creadaEn)}
          </Text>
        </View>
        <View style={styles.lado}>
          <Text style={[styles.total, !activa && styles.textoCerrada]}>
            {formatearPrecio(totalSolicitud(solicitud))}
          </Text>
          <Etiqueta texto={solicitud.estado} tono={TONO_ESTADO[solicitud.estado] || 'neutro'} />
        </View>
      </View>

      {/* Productos de la solicitud */}
      <View style={styles.items}>
        {solicitud.items.map((i) => (
          <Text key={i.productoId} style={styles.textoItem} numberOfLines={1}>
            {i.cantidad} × {i.nombre}
          </Text>
        ))}
      </View>
      {solicitud.nota ? <Text style={styles.detalle}>Nota: {solicitud.nota}</Text> : null}

      {/* Lista para retirar: el admin escribe el código que dicta el cliente */}
      {esLista && !confirmando && (
        <View style={styles.bloqueCodigo}>
          <CampoTexto
            etiqueta="Código de retiro"
            placeholder="4 dígitos"
            value={entrega.codigo}
            onChangeText={(texto) => onCambiarEntrega(solicitud.id, { codigo: texto.replace(/\D/g, '') })}
            keyboardType="number-pad"
            maxLength={4}
            estilo={styles.campoCodigo}
          />
          <Text style={styles.rotulo}>Forma de pago</Text>
          <Chips
            etiqueta="Forma de pago"
            opciones={FORMAS_PAGO}
            seleccionada={entrega.formaPago}
            onCambiar={(clave) => onCambiarEntrega(solicitud.id, { formaPago: clave })}
          />
          {entrega.formaPago === 'parcial' ? (
            <CampoTexto
              etiqueta={`Monto pagado (menor que ${formatearPrecio(totalSolicitud(solicitud))})`}
              placeholder="0.00"
              value={entrega.montoPagado}
              onChangeText={(texto) => onCambiarEntrega(solicitud.id, { montoPagado: texto })}
              keyboardType="decimal-pad"
              estilo={styles.campoCodigo}
            />
          ) : null}
        </View>
      )}

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      {/* Acciones solo mientras la solicitud sigue activa */}
      {activa && !confirmando && (
        <View style={styles.acciones}>
          {esLista ? (
            <Boton
              texto="Entregar"
              onPress={() => onEntregar(solicitud, entrega)}
              disabled={guardando}
              compacto
              style={styles.botonAccion}
              accessibilityLabel={`Entregar solicitud ${solicitud.id}`}
            />
          ) : (
            <Boton
              texto={TEXTO_AVANZAR[siguiente]}
              accessibilityLabel={`${TEXTO_AVANZAR[siguiente]} la solicitud ${solicitud.id}`}
              onPress={() => onAvanzar(solicitud)}
              disabled={guardando}
              compacto
              style={styles.botonAccion}
            />
          )}
          {/* Acción destructiva: rojo suave para no confundirla */}
          <Boton
            texto="Cancelar"
            variante="peligro"
            onPress={() => onPedirConfirmacion(solicitud.id)}
            disabled={guardando}
            compacto
            style={styles.botonAccion}
            accessibilityLabel={`Cancelar solicitud ${solicitud.id}`}
          />
        </View>
      )}

      {/* Confirmación en la misma tarjeta (Alert no funciona en web) */}
      {activa && confirmando && (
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

export default memo(TarjetaSolicitudAdmin);

const styles = StyleSheet.create({
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ESPACIO.md,
  },
  info: {
    flex: 1, // Si el nombre es largo, no empuja el total fuera de la tarjeta
    gap: 3,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
  },
  textoCerrada: {
    color: COLORES.textoSuave, // Lo ya cerrado queda en segundo plano
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  lado: {
    alignItems: 'flex-end',
    gap: 6,
  },
  total: {
    ...TIPO.precio,
  },
  items: {
    marginTop: ESPACIO.md,
    marginBottom: ESPACIO.xs,
    gap: ESPACIO.xs,
  },
  textoItem: {
    ...TIPO.cuerpo,
  },
  bloqueCodigo: {
    marginTop: ESPACIO.md,
    paddingTop: ESPACIO.md,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  campoCodigo: {
    marginBottom: 0,
  },
  rotulo: {
    ...TIPO.caption,
    marginTop: ESPACIO.md,
    marginBottom: ESPACIO.sm,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 13,
    marginTop: ESPACIO.sm,
  },
  acciones: {
    flexDirection: 'row', // Botones uno al lado del otro
    gap: ESPACIO.sm,
    marginTop: ESPACIO.lg,
  },
  botonAccion: {
    flex: 1, // Los dos botones ocupan el mismo ancho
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
