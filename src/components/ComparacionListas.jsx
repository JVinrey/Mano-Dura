/**
 * ComparacionListas — Las mismas 100 solicitudes de prueba en dos listas.
 *
 * ScrollView pinta todas las filas de una vez. FlatList recicla filas y usa
 * el id como clave estable. Los registros no entran a la base de la tienda.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, TIPO, formatearPrecio } from '../theme';
import { generarSolicitudesPrueba } from '../utils/generarSolicitudesPrueba';
import Chips from './ui/Chips';
import Encabezado from './ui/Encabezado';
import Tarjeta from './ui/Tarjeta';

const MODOS = [
  { clave: 'scroll', texto: 'ScrollView' },
  { clave: 'lista', texto: 'FlatList' },
];

const FilaSolicitud = memo(function FilaSolicitud({ item }) {
  return (
    <Tarjeta>
      <View style={styles.fila}>
        <View style={styles.info}>
          <Text style={styles.nombre}>{item.cliente}</Text>
          <Text style={styles.detalle}>Código {item.codigo} · {item.estado}</Text>
        </View>
        <Text style={styles.total}>{formatearPrecio(item.total)}</Text>
      </View>
    </Tarjeta>
  );
});

function ahora() {
  return globalThis.performance?.now?.() ?? Date.now();
}

export default function ComparacionListas({ onVolverOperacion }) {
  const solicitudes = useMemo(() => generarSolicitudesPrueba(100), []);
  const [modo, setModo] = useState('scroll');
  const [milisegundos, setMilisegundos] = useState(null);
  const marca = useRef(ahora());

  useEffect(() => {
    setMilisegundos(Math.round(ahora() - marca.current));
  }, [modo]);

  const cambiarModo = (clave) => {
    if (clave === 'operacion') {
      onVolverOperacion();
      return;
    }
    marca.current = ahora();
    setMilisegundos(null);
    setModo(clave);
  };

  const nota =
    milisegundos == null
      ? 'Preparando la vista…'
      : `Esta vista tardó ${milisegundos} ms en confirmarse en este equipo. No es una medición de fotogramas ni de memoria.`;

  const cabecera = (
    <View>
      <Encabezado
        titulo="Volumen"
        subtitulo="100 solicitudes de prueba, solo en memoria"
      />
      <Chips
        etiqueta="Implementación de la lista"
        opciones={[{ clave: 'operacion', texto: 'Operación' }, ...MODOS]}
        seleccionada={modo}
        onCambiar={cambiarModo}
      />
      <Text style={styles.nota} accessibilityLiveRegion="polite">
        {nota}
      </Text>
      <Text style={styles.caption}>{solicitudes.length} registros · clave id</Text>
    </View>
  );

  if (modo === 'scroll') {
    return (
      <ScrollView contentContainerStyle={styles.contenido}>
        {cabecera}
        {solicitudes.map((item) => (
          <FilaSolicitud key={item.id} item={item} />
        ))}
      </ScrollView>
    );
  }

  return (
    <FlatList
      data={solicitudes}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <FilaSolicitud item={item} />}
      ListHeaderComponent={cabecera}
      contentContainerStyle={styles.contenido}
      initialNumToRender={12}
      windowSize={5}
      removeClippedSubviews
    />
  );
}

const styles = StyleSheet.create({
  contenido: {
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
  },
  info: {
    flex: 1,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
  },
  detalle: {
    ...TIPO.detalle,
  },
  total: {
    ...TIPO.precio,
  },
  nota: {
    ...TIPO.detalle,
    color: COLORES.texto,
    lineHeight: 20,
    marginBottom: ESPACIO.md,
  },
  caption: {
    ...TIPO.caption,
    marginBottom: ESPACIO.md,
  },
});
