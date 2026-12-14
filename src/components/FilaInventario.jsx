/**
 * FilaInventario — Un producto del inventario con su ajuste de stock.
 *
 * Con memo: escribir en el formulario de alta (que está en la misma pantalla)
 * no redibuja la lista, y cambiar un stock redibuja solo su fila.
 *
 * Props:
 * - producto
 * - hoy: fecha del día ("AAAA-MM-DD", useHoy). Va como prop para que memo redibuje la
 *   fila al cambiar el día: si no, después de la medianoche seguiría la etiqueta de ayer
 * - mostrarCodigo: agrega el código de barras (solo al buscar por código)
 * - onSumar / onRestar / onEditar: función (producto). Deben ser siempre las mismas funciones.
 */
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import { abrirMapa } from '../utils/mapa';
import { describirStock } from '../utils/stock';
import { describirVencimiento, fechaParaCalendario } from '../utils/vencimiento';
import Etiqueta from './ui/Etiqueta';
import Miniatura from './ui/Miniatura';
import SelectorCantidad from './ui/SelectorCantidad';
import Tarjeta from './ui/Tarjeta';

function FilaInventario({ producto, hoy, mostrarCodigo = false, onSumar, onRestar, onEditar }) {
  const estadoStock = describirStock(producto.stock, producto.stockMinimo);
  // Sin fecha (o una copia guardada antes de que existiera) no hay etiqueta
  const vencimiento = describirVencimiento(producto.fechaVencimiento, hoy ? fechaParaCalendario(hoy) : undefined);
  const etiquetas = [estadoStock.tono ? estadoStock.texto : '', vencimiento?.texto].filter(Boolean);
  return (
    <Tarjeta>
      <View style={styles.filaProducto}>
        {/* Tocar la foto o el nombre abre la edición */}
        <Pressable
          style={({ pressed }) => [styles.producto, pressed && styles.presionado]}
          onPress={() => onEditar(producto)}
          accessibilityRole="button"
          accessibilityLabel={[`Editar ${producto.nombre}`, formatearPrecio(producto.precio), ...etiquetas].join(', ')}
        >
          <Miniatura imagen={producto.imagen} nombre={producto.nombre} tamano={48} />
          <View style={styles.info}>
            <Text style={styles.nombre} numberOfLines={2}>
              {producto.nombre}
            </Text>
            <Text style={styles.detalle}>
              {formatearPrecio(producto.precio)} · <Text style={styles.editar}>Editar</Text>
            </Text>
            {mostrarCodigo && producto.codigoBarras ? <Text style={styles.detalle}>{producto.codigoBarras}</Text> : null}
            {estadoStock.tono || vencimiento ? (
              <View style={styles.etiquetas}>
                {estadoStock.tono ? <Etiqueta texto={estadoStock.texto} tono={estadoStock.tono} /> : null}
                {vencimiento ? <Etiqueta texto={vencimiento.texto} tono={vencimiento.tono} /> : null}
              </View>
            ) : null}
          </View>
        </Pressable>

        {/* Ajuste rápido de stock: control segmentado − / cantidad / + */}
        <SelectorCantidad
          valor={producto.stock}
          onMenos={() => onRestar(producto)}
          onMas={() => onSumar(producto)}
          rojoEnMin
          etiqueta={producto.nombre}
        />
      </View>

      {/* Enlace al mapa del depósito donde está guardado el producto */}
      {producto.ubicacion && (
        <Pressable
          style={({ pressed }) => [styles.enlaceMapa, pressed && styles.presionado]}
          onPress={() => abrirMapa(producto.ubicacion)}
          accessibilityRole="link"
          accessibilityLabel={`Ver ubicación de ${producto.nombre} en el mapa`}
        >
          <Text style={styles.textoEnlace}>Ver ubicación en mapa</Text>
          <Text style={styles.coordenadasFila}>
            {producto.ubicacion.latitud.toFixed(4)}, {producto.ubicacion.longitud.toFixed(4)}
          </Text>
        </Pressable>
      )}
    </Tarjeta>
  );
}

export default memo(FilaInventario);

const styles = StyleSheet.create({
  filaProducto: {
    flexDirection: 'row',
    flexWrap: 'wrap', // En pantallas angostas el ajuste de stock baja a otra línea
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: ESPACIO.md,
  },
  producto: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 150,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
  },
  editar: {
    color: COLORES.texto,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  info: {
    flex: 1,
    gap: 3,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
  },
  etiquetas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ESPACIO.xs,
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  enlaceMapa: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginTop: ESPACIO.md,
    paddingTop: ESPACIO.sm,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  presionado: {
    opacity: 0.6,
  },
  textoEnlace: {
    color: COLORES.texto,
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  coordenadasFila: {
    ...TIPO.detalle,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
