/**
 * InicioScreen — Resumen del día para el administrador.
 *
 * Props:
 * - solicitudes: todas las solicitudes
 * - productos: todos los productos (para avisar los de stock bajo)
 * - clientes: clientes con su deuda (para el total por cobrar)
 * - comprobantesPorAprobar: cantidad de comprobantes de pago que esperan revisión
 * - onVerComprobantes: abre la pestaña Clientes en el chip "Comprobantes"
 * - mensaje / onCerrarMensaje: aviso de la última acción
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 *
 * Muestra cuántas solicitudes están En preparación, Listas para retirar y
 * Entregadas hoy, los comprobantes por aprobar, cuánto vale el inventario, cuánto
 * deben los clientes y la lista de productos por reponer.
 */
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import Encabezado from '../components/ui/Encabezado';
import Etiqueta from '../components/ui/Etiqueta';
import Tarjeta from '../components/ui/Tarjeta';
import { CENTRADO, COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import { totalPorCobrar, valorInventario } from '../utils/productos';
import { ESTADOS, esHoy } from '../utils/solicitudes';
import { describirStock, esStockBajo } from '../utils/stock';

export default function InicioScreen({
  solicitudes,
  productos,
  clientes = [],
  comprobantesPorAprobar = 0,
  onVerComprobantes,
  mensaje,
  onCerrarMensaje,
  refrescando = false,
  onRefrescar,
}) {
  // filter devuelve solo las solicitudes que cumplen la condición; length las cuenta
  const enPreparacion = solicitudes.filter((s) => s.estado === ESTADOS.EN_PREPARACION).length;
  const listas = solicitudes.filter((s) => s.estado === ESTADOS.LISTA).length;
  // "Hoy" = el último cambio de la solicitud ocurrió el mismo día (hora local)
  const entregadasHoy = solicitudes.filter(
    (s) => s.estado === ESTADOS.ENTREGADA && esHoy(s.actualizadaEn)
  ).length;

  // Productos agotados o con pocas unidades, los más urgentes primero
  const porReponer = productos
    .filter((p) => p.stock === 0 || esStockBajo(p.stock))
    .sort((a, b) => a.stock - b.stock);

  // Cada dato del resumen: número grande + rótulo chico
  const datos = [
    { clave: 'prep', rotulo: 'En preparación', valor: enPreparacion },
    { clave: 'lista', rotulo: 'Listas para retirar', valor: listas },
    { clave: 'hoy', rotulo: 'Entregadas hoy', valor: entregadasHoy },
  ];

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={onRefrescar} />}
    >
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      <Encabezado titulo="Inicio" subtitulo="Resumen de la tienda" />

      <Tarjeta style={styles.resumen}>
        {datos.map((dato, indice) => (
          <View key={dato.clave} style={styles.dato}>
            {/* Línea fina entre un dato y el siguiente */}
            {indice > 0 ? <View style={styles.separador} /> : null}
            <View style={styles.contenidoDato}>
              <Text style={styles.valorDato} accessibilityLabel={`${dato.rotulo}: ${dato.valor}`}>
                {dato.valor}
              </Text>
              <Text style={styles.nombreDato}>{dato.rotulo}</Text>
            </View>
          </View>
        ))}
      </Tarjeta>

      {/* Comprobantes de pago que esperan aprobación */}
      <Tarjeta style={styles.filaComprobantes}>
        <Text
          style={[styles.valorComprobantes, comprobantesPorAprobar === 0 && styles.valorCero]}
          accessibilityLabel={`Comprobantes por aprobar: ${comprobantesPorAprobar}`}
        >
          {comprobantesPorAprobar}
        </Text>
        <Text style={styles.nombreComprobantes}>Comprobantes por aprobar</Text>
        {comprobantesPorAprobar > 0 && onVerComprobantes ? (
          <Boton texto="Revisar" compacto onPress={onVerComprobantes} accessibilityLabel="Revisar comprobantes por aprobar" />
        ) : null}
      </Tarjeta>

      <Tarjeta style={styles.dinero}>
        <View style={styles.filaDinero}>
          <Text style={styles.nombreDinero}>Valor del inventario</Text>
          <Text style={styles.valorDinero}>{formatearPrecio(valorInventario(productos))}</Text>
        </View>
        <View style={styles.filaDinero}>
          <Text style={styles.nombreDinero}>Total por cobrar</Text>
          <Text style={styles.valorDinero}>{formatearPrecio(totalPorCobrar(clientes))}</Text>
        </View>
      </Tarjeta>

      <View style={styles.tituloLista}>
        <Text style={styles.caption}>Stock bajo · {porReponer.length}</Text>
      </View>

      {porReponer.length === 0 ? (
        <Tarjeta plana>
          <Text style={styles.detalle}>Todos los productos tienen stock suficiente.</Text>
        </Tarjeta>
      ) : (
        porReponer.map((producto) => {
          const estado = describirStock(producto.stock);
          return (
            <Tarjeta key={producto.id} style={styles.filaProducto}>
              <Text style={styles.nombre} numberOfLines={2}>
                {producto.nombre}
              </Text>
              <Etiqueta texto={estado.texto} tono={estado.tono || 'neutro'} />
            </Tarjeta>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    ...CENTRADO,
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
  },
  resumen: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  dato: {
    flex: 1,
    flexDirection: 'row',
  },
  contenidoDato: {
    flex: 1,
    paddingHorizontal: ESPACIO.xs,
    gap: ESPACIO.xs,
  },
  separador: {
    width: LINEA,
    backgroundColor: COLORES.borde,
  },
  // Sin mayúsculas: a 320 px "Entregadas" y "preparación" se cortaban a la mitad
  nombreDato: {
    ...TIPO.detalle,
    fontSize: 12,
  },
  valorDato: {
    ...TIPO.numeroGrande,
  },
  filaComprobantes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
    marginBottom: ESPACIO.xl,
  },
  valorComprobantes: {
    ...TIPO.numeroGrande,
    fontSize: 28,
  },
  valorCero: {
    color: COLORES.textoSuave,
  },
  nombreComprobantes: {
    ...TIPO.caption,
    flex: 1,
  },
  dinero: {
    gap: ESPACIO.md,
    marginBottom: ESPACIO.xl,
  },
  filaDinero: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    columnGap: ESPACIO.md,
  },
  nombreDinero: {
    ...TIPO.cuerpo,
  },
  valorDinero: {
    ...TIPO.precio,
  },
  tituloLista: {
    marginBottom: ESPACIO.md,
  },
  caption: {
    ...TIPO.caption,
  },
  detalle: {
    ...TIPO.detalle,
  },
  filaProducto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACIO.md,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
    flex: 1,
  },
});
