/**
 * CatalogoScreen — Lista de productos que el cliente puede pedir.
 *
 * Props:
 * - productos: lista de productos con su stock guardado
 * - carrito: { productoId: cantidad } con lo que ya está en la solicitud en curso
 * - porEnviar: { productoId: unidades } que ya están en solicitudes por enviar
 * - disponibleDe: función (producto) que dice cuántas unidades se pueden pedir
 *   (por defecto, el stock). Al editar una solicitud incluye lo que ella ya apartó.
 * - onAgregar: función que se llama con el producto a agregar al carrito
 * - mensaje: texto de confirmación de la última acción
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 * - onCerrarMensaje: función que oculta el aviso de confirmación
 */
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import AtribucionOpenFoodFacts from '../components/AtribucionOpenFoodFacts';
import FilaCatalogo from '../components/FilaCatalogo';
import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import { CENTRADO, ESPACIO, TIPO } from '../theme';
import { simplificar } from '../utils/productos';
import { esStockBajo } from '../utils/stock';

export default function CatalogoScreen({
  productos,
  carrito = {},
  porEnviar = {},
  disponibleDe = (producto) => producto.stock,
  onAgregar,
  mensaje,
  onCerrarMensaje,
  refrescando = false,
  onRefrescar,
}) {
  // Estado local: lo que se escribe en el buscador y el filtro elegido
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'disponibles' | 'bajo'

  // Opciones del filtro con la cantidad de productos que cumple cada una
  const opcionesFiltro = [
    { clave: 'todos', texto: 'Todos', cantidad: productos.length },
    { clave: 'disponibles', texto: 'Disponibles', cantidad: productos.filter((p) => p.stock > 0).length },
    { clave: 'bajo', texto: 'Stock bajo', cantidad: productos.filter((p) => esStockBajo(p.stock, p.stockMinimo)).length },
  ];

  // Aplicamos búsqueda (sin distinguir mayúsculas ni tildes: "cafe" encuentra "Café") y filtro.
  // No se guarda en el estado: se calcula de nuevo en cada dibujo a partir de los datos.
  const texto = simplificar(busqueda);
  const visibles = productos.filter((p) => {
    if (texto && !simplificar(p.nombre).includes(texto)) return false;
    if (filtro === 'disponibles') return p.stock > 0;
    if (filtro === 'bajo') return esStockBajo(p.stock, p.stockMinimo);
    return true;
  });

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltro('todos');
  };

  // Encabezado de la lista: se desplaza junto con los productos
  const cabecera = (
    <View>
      <Encabezado titulo="Catálogo" subtitulo="Arma tu solicitud y retírala en tienda" />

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
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />

      {/* FlatList dibuja listas de forma eficiente (solo renderiza lo visible).
          - data: el array a mostrar
          - keyExtractor: clave única de cada elemento (React la necesita)
          - renderItem: cómo se dibuja cada elemento */}
      <FlatList
        refreshing={refrescando}
        onRefresh={onRefrescar}
        data={visibles}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={cabecera}
        ListFooterComponent={visibles.length > 0 ? <AtribucionOpenFoodFacts /> : null}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        // Se muestra cuando no hay nada que mostrar: distinguimos "no hay productos"
        // de "la búsqueda no encontró nada" para que el usuario sepa qué hacer.
        ListEmptyComponent={
          productos.length === 0 ? (
            <EstadoVacio
              titulo="No hay productos"
              detalle="Vuelve más tarde: aún no hay productos para pedir."
            />
          ) : (
            <EstadoVacio titulo="Sin resultados" detalle="Ningún producto coincide con la búsqueda.">
              <Boton texto="Limpiar filtros" variante="fantasma" compacto onPress={limpiarFiltros} />
            </EstadoVacio>
          )
        }
        renderItem={({ item }) => {
          const enCarrito = carrito[item.id] || 0;
          return (
            <FilaCatalogo
              producto={item}
              enCarrito={enCarrito}
              porEnviar={porEnviar[item.id] || 0}
              // Ya hay en el carrito todo lo que se puede pedir: no se puede agregar más
              tope={enCarrito >= disponibleDe(item)}
              onAgregar={onAgregar}
            />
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
    ...CENTRADO,
    padding: ESPACIO.xl, // El padding va dentro de la lista para que el scroll llegue a los bordes
    paddingTop: ESPACIO.xxl,
  },
  resultados: {
    ...TIPO.caption,
    marginBottom: ESPACIO.md,
  },
});
