/**
 * CatalogoScreen — Lista de productos disponibles para reservar.
 *
 * Props:
 * - productos: lista de productos (viene del estado de App.js)
 * - reservas: lista de reservas (para mostrar cuántas hay pendientes por producto)
 * - onReservar: función que se llama con el producto a reservar
 * - mensaje: texto de confirmación de la última reserva
 * - onCerrarMensaje: función que oculta el aviso de confirmación
 */
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import Miniatura from '../components/ui/Miniatura';
import Tarjeta from '../components/ui/Tarjeta';
import { COLORES, ESPACIO, RADIO, TIPO, formatearPrecio } from '../theme';
import { describirStock, esStockBajo } from '../utils/stock';

export default function CatalogoScreen({ productos, reservas = [], onReservar, mensaje, onCerrarMensaje }) {
  // Estado local: lo que se escribe en el buscador y el filtro elegido
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'disponibles' | 'bajo'

  // Opciones del filtro con la cantidad de productos que cumple cada una
  const opcionesFiltro = [
    { clave: 'todos', texto: 'Todos', cantidad: productos.length },
    { clave: 'disponibles', texto: 'Disponibles', cantidad: productos.filter((p) => p.stock > 0).length },
    { clave: 'bajo', texto: 'Stock bajo', cantidad: productos.filter((p) => esStockBajo(p.stock)).length },
  ];

  // Aplicamos búsqueda (sin distinguir mayúsculas) y filtro.
  // No se guarda en el estado: se calcula de nuevo en cada dibujo a partir de los datos.
  const texto = busqueda.trim().toLowerCase();
  const visibles = productos.filter((p) => {
    if (texto && !p.nombre.toLowerCase().includes(texto)) return false;
    if (filtro === 'disponibles') return p.stock > 0;
    if (filtro === 'bajo') return esStockBajo(p.stock);
    return true;
  });

  // Unidades reservadas y aún no entregadas, por producto: { productoId: cantidad }
  const reservadas = {};
  reservas.forEach((r) => {
    if (r.estado === 'Pendiente') reservadas[r.productoId] = (reservadas[r.productoId] || 0) + r.cantidad;
  });

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltro('todos');
  };

  // Encabezado de la lista: se desplaza junto con los productos
  const cabecera = (
    <View>
      <Encabezado titulo="Catálogo" subtitulo="Reserva productos para retirar en tienda" />

      {/* El rótulo queda oculto: el placeholder y el contexto ya lo explican,
          pero los lectores de pantalla siguen anunciando "Buscar producto" */}
      <CampoTexto
        etiqueta="Buscar producto"
        ocultarEtiqueta
        placeholder="Buscar producto"
        value={busqueda}
        onChangeText={setBusqueda}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing" // Botón "x" para borrar (solo iOS)
      />

      <Chips
        etiqueta="Filtrar productos"
        opciones={opcionesFiltro}
        seleccionada={filtro}
        onCambiar={setFiltro}
      />

      {productos.length > 0 ? (
        <Text style={styles.resultados}>
          {visibles.length === 1 ? '1 producto' : `${visibles.length} productos`}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Aviso negro tipo "toast": solo aparece si hay un mensaje (se oculta solo a los 3 segundos) */}
      {mensaje ? (
        <View style={styles.mensaje} accessibilityLiveRegion="polite">
          <Text style={styles.textoMensaje} numberOfLines={2}>
            {mensaje}
          </Text>
          <Pressable
            style={({ pressed }) => [styles.cerrarMensaje, pressed && styles.presionado]}
            onPress={onCerrarMensaje}
            accessibilityRole="button"
            accessibilityLabel="Cerrar mensaje"
            hitSlop={8}
          >
            <Text style={styles.textoCerrar}>Cerrar</Text>
          </Pressable>
        </View>
      ) : null}

      {/* FlatList dibuja listas de forma eficiente (solo renderiza lo visible).
          - data: el array a mostrar
          - keyExtractor: clave única de cada elemento (React la necesita)
          - renderItem: cómo se dibuja cada elemento */}
      <FlatList
        data={visibles}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={cabecera}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        // Se muestra cuando no hay nada que mostrar: distinguimos "no hay productos"
        // de "la búsqueda no encontró nada" para que el usuario sepa qué hacer.
        ListEmptyComponent={
          productos.length === 0 ? (
            <EstadoVacio
              titulo="No hay productos"
              detalle="Agrega productos desde la pestaña Inventario."
            />
          ) : (
            <EstadoVacio titulo="Sin resultados" detalle="Ningún producto coincide con la búsqueda.">
              <Boton texto="Limpiar filtros" variante="fantasma" compacto onPress={limpiarFiltros} />
            </EstadoVacio>
          )
        }
        renderItem={({ item }) => {
          const hayStock = item.stock > 0;
          const estadoStock = describirStock(item.stock);
          const enReserva = reservadas[item.id] || 0;
          return (
            <Tarjeta style={styles.tarjeta}>
              <Miniatura imagen={item.imagen} nombre={item.nombre} />

              <View style={styles.info}>
                <Text style={styles.nombre} numberOfLines={2}>
                  {item.nombre}
                </Text>
                <Text style={styles.precio}>{formatearPrecio(item.precio)}</Text>
                {/* Stock normal en gris; stock bajo o agotado con etiqueta de color */}
                <View style={styles.filaEstado}>
                  {estadoStock.tono ? (
                    <Etiqueta texto={estadoStock.texto} tono={estadoStock.tono} />
                  ) : (
                    <Text style={styles.detalle}>{estadoStock.texto}</Text>
                  )}
                </View>
                {enReserva > 0 ? <Text style={styles.detalle}>{enReserva} en reservas pendientes</Text> : null}
              </View>

              {/* Sin stock el botón queda gris y deshabilitado (disabled) */}
              <Boton
                texto={hayStock ? 'Reservar' : 'Agotado'}
                variante={hayStock ? 'primario' : 'secundario'}
                onPress={() => onReservar(item)}
                disabled={!hayStock}
                compacto
                accessibilityLabel={hayStock ? `Reservar ${item.nombre}` : `${item.nombre} agotado`}
              />
            </Tarjeta>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  lista: {
    padding: ESPACIO.xl, // El padding va dentro de la lista para que el scroll llegue a los bordes
    paddingTop: ESPACIO.xxl,
  },
  resultados: {
    ...TIPO.caption,
    marginBottom: ESPACIO.md,
  },
  mensaje: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
    backgroundColor: COLORES.primario,
    paddingVertical: ESPACIO.md,
    paddingLeft: ESPACIO.xl,
    paddingRight: ESPACIO.lg,
    borderRadius: RADIO.pill,
    marginHorizontal: ESPACIO.xl,
    marginTop: ESPACIO.md,
  },
  textoMensaje: {
    flex: 1,
    color: COLORES.sobrePrimario,
    fontSize: 14,
    fontWeight: '600',
  },
  cerrarMensaje: {
    minHeight: 32,
    justifyContent: 'center',
  },
  textoCerrar: {
    color: COLORES.sobrePrimarioSuave,
    fontSize: 13,
    fontWeight: '600',
  },
  presionado: {
    opacity: 0.6,
  },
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
