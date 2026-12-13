/**
 * FilaCliente — Un cliente en la lista del administrador, con su deuda.
 *
 * Con memo: escribir en el buscador o en "Registrar cliente" no redibuja la lista.
 *
 * Props:
 * - cliente
 * - onAbrir: función (id). Debe ser siempre la misma función.
 */
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, TIPO, formatearPrecio } from '../theme';
import { reservasBloqueadas } from '../utils/cuenta';
import Etiqueta from './ui/Etiqueta';
import Tarjeta from './ui/Tarjeta';

function FilaCliente({ cliente, onAbrir }) {
  return (
    <Pressable
      onPress={() => onAbrir(cliente.id)}
      style={({ pressed }) => pressed && styles.presionado}
      accessibilityRole="button"
      accessibilityLabel={`${cliente.nombre}, deuda ${cliente.deuda.toFixed(2)} dólares. Abrir detalle`}
    >
      <Tarjeta style={styles.fila}>
        <View style={styles.info}>
          <Text style={styles.nombre} numberOfLines={2}>
            {cliente.nombre}
          </Text>
          <Text style={styles.detalle}>{cliente.telefono || 'Sin teléfono'}</Text>
          <Etiqueta texto={cliente.tieneCuenta ? 'Usa la app' : 'Mostrador'} tono={cliente.tieneCuenta ? 'exito' : 'neutro'} />
        </View>
        <View style={styles.lado}>
          <Text style={[styles.deuda, cliente.deuda <= 0 && styles.sinDeuda]}>{formatearPrecio(cliente.deuda)}</Text>
          {reservasBloqueadas(cliente.deuda, cliente.limiteCredito) ? (
            <Etiqueta texto="Sobre el límite" tono="peligro" />
          ) : (
            <Text style={styles.detalle}>de {formatearPrecio(cliente.limiteCredito)}</Text>
          )}
        </View>
      </Tarjeta>
    </Pressable>
  );
}

export default memo(FilaCliente);

const styles = StyleSheet.create({
  presionado: {
    opacity: 0.7,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
  },
  info: {
    flex: 1,
    gap: 3,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  lado: {
    alignItems: 'flex-end',
    gap: 6,
  },
  deuda: {
    ...TIPO.precio,
  },
  sinDeuda: {
    color: COLORES.textoSuave,
  },
});
