/**
 * FilaCatalogo — Un producto del catálogo del cliente.
 *
 * Con memo: al agregar un producto o escribir en el buscador, solo se redibujan
 * las filas cuyos datos cambiaron.
 *
 * Props:
 * - producto
 * - enCarrito: unidades que ya están en la solicitud
 * - porEnviar: unidades que esperan en solicitudes por enviar
 * - tope: true si ya se agregó todo lo disponible
 * - onAgregar: función (producto). Debe ser siempre la misma función.
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ESPACIO, TIPO, formatearPrecio } from '../theme';
import { describirStock } from '../utils/stock';
import Boton from './ui/Boton';
import Etiqueta from './ui/Etiqueta';
import Miniatura from './ui/Miniatura';
import Tarjeta from './ui/Tarjeta';

function FilaCatalogo({ producto, enCarrito, porEnviar = 0, tope, onAgregar }) {
  const hayStock = producto.stock > 0;
  const estadoStock = describirStock(producto.stock, producto.stockMinimo);
  return (
    <Tarjeta style={styles.tarjeta}>
      <Miniatura imagen={producto.imagen} nombre={producto.nombre} />

      <View style={styles.info}>
        <Text style={styles.nombre} numberOfLines={2}>
          {producto.nombre}
        </Text>
        <Text style={styles.precio}>{formatearPrecio(producto.precio)}</Text>
        {/* Stock normal en gris; stock bajo o agotado con etiqueta de color */}
        <View style={styles.filaEstado}>
          {estadoStock.tono ? (
            <Etiqueta texto={estadoStock.texto} tono={estadoStock.tono} />
          ) : (
            <Text style={styles.detalle}>{estadoStock.texto}</Text>
          )}
        </View>
        {enCarrito > 0 ? <Text style={styles.detalle}>{enCarrito} en tu solicitud</Text> : null}
        {porEnviar > 0 ? <Text style={styles.detalle}>{porEnviar} por enviar</Text> : null}
      </View>

      {/* Sin stock, o con todo el stock ya en el carrito, el botón queda deshabilitado */}
      <Boton
        texto={hayStock ? 'Agregar' : 'Agotado'}
        variante={hayStock && !tope ? 'primario' : 'secundario'}
        onPress={() => onAgregar(producto)}
        disabled={!hayStock || tope}
        compacto
        accessibilityLabel={
          !hayStock
            ? `${producto.nombre} agotado`
            : tope
              ? `${producto.nombre}: ya agregaste todas las unidades`
              : `Agregar ${producto.nombre} a la solicitud`
        }
      />
    </Tarjeta>
  );
}

export default memo(FilaCatalogo);

const styles = StyleSheet.create({
  tarjeta: {
    flexDirection: 'row', // Foto, info y botón en una misma fila
    alignItems: 'center',
    gap: ESPACIO.lg,
  },
  info: {
    flex: 1, // Ocupa el espacio libre y empuja el botón a la derecha
    gap: 3,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
  },
  precio: {
    ...TIPO.precio,
  },
  filaEstado: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  detalle: {
    ...TIPO.detalle,
  },
});
