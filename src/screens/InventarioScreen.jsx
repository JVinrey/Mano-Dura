/**
 * InventarioScreen — Productos de la tienda: buscar, ajustar stock y abrir su formulario.
 *
 * La lista filtra con Chips (Todos, Por vencer, Por reponer). "Contar stock" (sobre la
 * lista) abre el conteo físico sacudiendo el celular (ver ConteoSacudidas); "‹ Inventario"
 * o Atrás vuelven. El alta y la edición reemplazan la lista por FormularioProducto.
 *
 * Escanear: si el código ya es de un producto abre ese producto; si no, abre un alta
 * con el código puesto.
 *
 * Props:
 * - productos: lista de productos
 * - sinConexion: true si la última comunicación con el servidor falló
 * - onAgregar / onEditar / onEliminar / onCuidarSalida: ver FormularioProducto
 * - onSumarStock: función que suma 1 al stock de un producto
 * - onRestarStock: función que resta 1 al stock de un producto (mínimo 0)
 * - onAjustarStock: función (productoId, nuevoStock) para aplicar un conteo físico
 * - filtro / onCambiarFiltro: 'todos' | 'porVencer' | 'reponer' (lo guarda el navegador: el
 *   toque del aviso "Productos por vencer" abre esta pantalla con ese filtro)
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 * - mensaje / onCerrarMensaje: aviso de la última acción (por ejemplo, un error del servidor)
 */
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import AtribucionOpenFoodFacts from '../components/AtribucionOpenFoodFacts';
import ConteoSacudidas from '../components/ConteoSacudidas';
import EscanerCodigo from '../components/EscanerCodigo';
import FilaInventario from '../components/FilaInventario';
import FormularioProducto from '../components/FormularioProducto';
import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import useFuncionEstable from '../estado/useFuncionEstable';
import useHoy from '../estado/useHoy';
import useBotonAtras from '../navegacion/useBotonAtras';
import { CENTRADO, COLORES, ESPACIO, TIPO } from '../theme';
import { buscarPorCodigo } from '../utils/codigoBarras';
import { filtrarProductos } from '../utils/productos';
import { hayQueReponer } from '../utils/stock';
import { DIAS_AVISO_VENCIMIENTO, fechaParaCalendario, productosPorVencer } from '../utils/vencimiento';

// Conteo físico: ocupa la pantalla; "‹ Inventario" y Atrás vuelven a la lista
function ModoContar({ productos, onAjustarStock, mensaje, onCerrarMensaje, onVolver }) {
  useBotonAtras(() => {
    onVolver();
    return true;
  });
  return (
    <ScrollView contentContainerStyle={styles.lista}>
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      <Boton
        texto="‹ Inventario"
        variante="fantasma"
        compacto
        onPress={onVolver}
        style={styles.volver}
        accessibilityLabel="Volver al inventario"
      />
      <Encabezado titulo="Contar stock" subtitulo="Sacude el celular una vez por cada unidad que cuentes" />
      <ConteoSacudidas productos={productos} onAjustarStock={onAjustarStock} />
    </ScrollView>
  );
}

export default function InventarioScreen({
  productos,
  sinConexion = false,
  onAgregar,
  onEditar,
  onEliminar,
  onCuidarSalida,
  onSumarStock,
  onRestarStock,
  onAjustarStock,
  mensaje,
  onCerrarMensaje,
  refrescando = false,
  onRefrescar,
  filtro = 'todos',
  onCambiarFiltro,
}) {
  const [contando, setContando] = useState(false); // true = conteo por sacudidas
  const hoy = useHoy(); // cambia a la medianoche: las etiquetas de vencimiento se actualizan
  const [busqueda, setBusqueda] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  // null = se ve la lista. "producto" null = alta, con "codigo" si se escaneó uno
  const [formulario, setFormulario] = useState(null); // { producto, codigo }
  const [exito, setExito] = useState(''); // Confirmación después de guardar o eliminar

  const abrir = (producto, codigo = '') => {
    setExito('');
    setFormulario({ producto, codigo });
  };
  const editar = useFuncionEstable((producto) => abrir(producto)); // Estable: las filas usan memo

  const recibirCodigo = (codigo) => {
    setEscaneando(false);
    const existente = buscarPorCodigo(productos, codigo);
    if (existente) abrir(existente);
    else abrir(null, codigo);
  };

  if (formulario) {
    return (
      <View style={styles.container}>
        <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
        <FormularioProducto
          key={formulario.producto?.id ?? 'alta'} // Otro producto = formulario nuevo
          producto={formulario.producto}
          codigoInicial={formulario.codigo}
          productos={productos}
          sinConexion={sinConexion}
          onAgregar={onAgregar}
          onEditar={onEditar}
          onEliminar={onEliminar}
          onTerminar={(texto) => {
            setFormulario(null);
            setExito(texto);
          }}
          onCerrar={() => setFormulario(null)}
          onAbrirProducto={abrir}
          onCuidarSalida={onCuidarSalida}
        />
      </View>
    );
  }

  // ---------- Contar stock ----------
  // Al volver a la lista el conteo se desmonta y corta el acelerómetro.
  if (contando) {
    return (
      <ModoContar
        productos={productos}
        onAjustarStock={onAjustarStock}
        mensaje={mensaje}
        onCerrarMensaje={onCerrarMensaje}
        onVolver={() => setContando(false)}
      />
    );
  }

  // ---------- Modo Lista ----------
  const porVencer = productosPorVencer(productos, fechaParaCalendario(hoy));
  const porReponer = productos.filter(hayQueReponer);
  const delFiltro = { todos: productos, porVencer, reponer: porReponer }[filtro] || productos;
  const visibles = filtrarProductos(delFiltro, busqueda);
  const filtros = [
    { clave: 'todos', texto: 'Todos', cantidad: productos.length },
    { clave: 'porVencer', texto: 'Por vencer', cantidad: porVencer.length },
    { clave: 'reponer', texto: 'Por reponer', cantidad: porReponer.length },
  ];
  const buscaCodigo = /^\s*\d{3}/.test(busqueda);

  // Va como encabezado de la lista para que se desplace junto con los productos
  const cabecera = (
    <View>
      <Encabezado
        titulo="Inventario"
        subtitulo="Productos, precios y stock"
        derecha={
          <Boton texto="+ Nuevo" onPress={() => abrir(null)} compacto accessibilityLabel="Agregar producto nuevo" />
        }
      />
      {exito ? (
        <View style={styles.exito} accessibilityLiveRegion="polite">
          <Text style={styles.textoExito}>{exito}</Text>
        </View>
      ) : null}

      <View style={styles.buscador}>
        <CampoTexto
          etiqueta="Buscar por nombre o código"
          ocultarEtiqueta
          placeholder="Nombre o código"
          value={busqueda}
          onChangeText={setBusqueda}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing" // Botón "x" para borrar (solo iOS)
          estilo={styles.campoBusqueda}
        />
        <Boton
          texto="Escanear"
          variante="secundario"
          onPress={() => setEscaneando(true)}
          accessibilityLabel="Escanear código de barras"
        />
      </View>

      <Chips etiqueta="Filtrar productos" opciones={filtros} seleccionada={filtro} onCambiar={onCambiarFiltro} />

      <View style={styles.tituloLista}>
        <Text style={styles.caption}>Productos · {visibles.length}</Text>
        <Boton
          texto="Contar stock"
          variante="fantasma"
          compacto
          onPress={() => {
            setExito('');
            setContando(true);
          }}
          accessibilityLabel="Contar stock sacudiendo el celular"
        />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      {/* keyboardShouldPersistTaps permite tocar botones con el teclado abierto */}
      <FlatList
        refreshing={refrescando}
        onRefresh={onRefrescar}
        data={visibles}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={cabecera}
        ListFooterComponent={visibles.length > 0 ? <AtribucionOpenFoodFacts /> : null}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          productos.length === 0 ? (
            <EstadoVacio titulo="Todavía no hay productos" detalle="Agrega el primero con + Nuevo o escanea su código." />
          ) : delFiltro.length === 0 ? (
            <EstadoVacio
              titulo={filtro === 'porVencer' ? 'Nada por vencer' : 'Nada por reponer'}
              detalle={
                filtro === 'porVencer'
                  ? `Ningún producto con stock vence en los próximos ${DIAS_AVISO_VENCIMIENTO} días.`
                  : 'Todos los productos tienen stock suficiente.'
              }
            >
              <Boton texto="Ver todos" variante="fantasma" compacto onPress={() => onCambiarFiltro('todos')} />
            </EstadoVacio>
          ) : (
            <EstadoVacio titulo="Sin resultados" detalle="Ningún producto coincide con la búsqueda.">
              <Boton texto="Limpiar búsqueda" variante="fantasma" compacto onPress={() => setBusqueda('')} />
            </EstadoVacio>
          )
        }
        extraData={hoy}
        renderItem={({ item }) => (
          <FilaInventario
            producto={item}
            hoy={hoy}
            mostrarCodigo={buscaCodigo}
            onSumar={onSumarStock}
            onRestar={onRestarStock}
            onEditar={editar}
          />
        )}
      />
      {escaneando ? <EscanerCodigo onCodigo={recibirCodigo} onCerrar={() => setEscaneando(false)} /> : null}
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
  exito: {
    backgroundColor: COLORES.exitoFondo,
    paddingVertical: ESPACIO.md,
    paddingHorizontal: ESPACIO.lg,
    borderRadius: 12,
    marginBottom: ESPACIO.lg,
  },
  textoExito: {
    color: COLORES.exito,
    fontWeight: '600',
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.sm,
    marginBottom: ESPACIO.lg,
  },
  campoBusqueda: {
    flex: 1,
    marginBottom: 0,
  },
  tituloLista: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: ESPACIO.md,
  },
  caption: {
    ...TIPO.caption,
  },
  volver: {
    alignSelf: 'flex-start',
    marginLeft: -ESPACIO.sm,
    marginBottom: ESPACIO.sm,
  },
});
