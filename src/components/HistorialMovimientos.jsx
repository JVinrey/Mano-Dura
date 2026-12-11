/**
 * HistorialMovimientos — Libro de la cuenta de un cliente (cargo / pago / ajuste).
 *
 * Lo usan "Mi cuenta" (cliente) y el detalle de cliente (administrador).
 * Se dibuja con map (no FlatList) porque va dentro del ScrollView de la pantalla.
 *
 * Props:
 * - movimientos: lista de { id, tipo, efecto, origen, descripcion, fecha } (el más reciente primero)
 *
 * El monto se muestra con signo según su efecto en la deuda:
 * "+" sube la deuda (cargo, ajuste positivo) y "−" la baja (pago, ajuste negativo).
 */
import { StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, LINEA, TIPO } from '../theme';
import { TEXTO_ORIGEN, TEXTO_TIPO_MOVIMIENTO, formatearEfecto } from '../utils/cuenta';
import { formatearFechaHora } from '../utils/solicitudes';
import EstadoVacio from './ui/EstadoVacio';
import Etiqueta from './ui/Etiqueta';
import Tarjeta from './ui/Tarjeta';

const TONO_TIPO = { cargo: 'neutro', pago: 'exito', ajuste: 'aviso' };

export default function HistorialMovimientos({ movimientos }) {
  if (movimientos.length === 0) {
    return (
      <EstadoVacio
        titulo="Sin movimientos todavía"
        detalle="Aquí aparecerán los cargos, pagos y ajustes de la cuenta."
      />
    );
  }

  return (
    <Tarjeta style={styles.tarjeta}>
      {movimientos.map((m, indice) => (
        <View key={m.id} style={[styles.fila, indice > 0 && styles.conLinea]}>
          <View style={styles.info}>
            <Etiqueta texto={TEXTO_TIPO_MOVIMIENTO[m.tipo] || m.tipo} tono={TONO_TIPO[m.tipo] || 'neutro'} />
            {m.descripcion ? (
              <Text style={styles.descripcion} numberOfLines={3}>
                {m.descripcion}
              </Text>
            ) : null}
            <Text style={styles.detalle}>
              {m.fecha ? formatearFechaHora(m.fecha) : ''} · {TEXTO_ORIGEN[m.origen] || m.origen}
            </Text>
          </View>
          <Text
            style={[styles.monto, m.efecto < 0 && styles.montoNegativo]}
            accessibilityLabel={`${m.efecto < 0 ? 'Baja la deuda' : 'Sube la deuda'} ${Math.abs(m.efecto).toFixed(2)} dólares`}
          >
            {formatearEfecto(m.efecto)}
          </Text>
        </View>
      ))}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    paddingVertical: ESPACIO.xs,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ESPACIO.md,
    paddingVertical: ESPACIO.md,
  },
  conLinea: {
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  info: {
    flex: 1,
    gap: ESPACIO.xs,
  },
  descripcion: {
    ...TIPO.cuerpo,
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  monto: {
    ...TIPO.precio,
    fontSize: 15,
  },
  montoNegativo: {
    color: COLORES.exito,
  },
});
