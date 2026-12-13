/**
 * CarritoScreen — Solicitud en curso del cliente (carrito) antes de enviarla.
 *
 * También sirve para editar una solicitud Pendiente: useCarrito carga sus productos
 * en el carrito y pasa "editandoId"; entonces el botón principal guarda los cambios.
 *
 * Props:
 * - productos: lista de productos (para nombre, precio, foto y stock)
 * - carrito: { productoId: cantidad }
 * - nota: texto opcional de la solicitud
 * - onCambiarNota: función que recibe el texto nuevo de la nota
 * - editandoId: id de la solicitud que se edita (null = solicitud nueva)
 * - errorSolicitud: texto de error a mostrar ('' = sin error)
 * - guardando: true mientras se escribe en la base (bloquea los botones)
 * - sinConexion: true si la última comunicación con el servidor falló
 * - disponibleDe: función (producto) con las unidades que se pueden pedir
 * - onCambiarCantidad: función (productoId, cantidad)
 * - onQuitar: función (productoId) que saca el producto del carrito
 * - onEnviar / onGuardarEdicion / onCancelarEdicion: acciones principales
 * - onVerCatalogo: lleva al Catálogo cuando el carrito está vacío
 */
import { FlatList, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Miniatura from '../components/ui/Miniatura';
import NotaConexion from '../components/ui/NotaConexion';
import SelectorCantidad from '../components/ui/SelectorCantidad';
import Tarjeta from '../components/ui/Tarjeta';
import { CENTRADO, COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';

export default function CarritoScreen({
  productos,
  carrito,
  nota,
  onCambiarNota,
  editandoId,
  errorSolicitud,
  guardando,
  sinConexion = false,
  disponibleDe = (producto) => producto.stock,
  onCambiarCantidad,
  onQuitar,
  onEnviar,
  onGuardarEdicion,
  onCancelarEdicion,
  onVerCatalogo,
}) {
  // Une cada producto del carrito con sus datos (si un producto ya no existe, se omite)
  const filas = Object.keys(carrito)
    .map((productoId) => ({
      producto: productos.find((p) => p.id === productoId),
      cantidad: carrito[productoId],
    }))
    .filter((fila) => fila.producto);

  // reduce suma precio x cantidad de cada fila
  const total = filas.reduce((suma, f) => suma + f.producto.precio * f.cantidad, 0);
  const editando = editandoId != null;

  // Se dibuja debajo de las filas: nota, total, error y botones
  const pie = (
    <View>
      {filas.length > 0 ? (
        <Tarjeta style={styles.tarjetaResumen}>
          <CampoTexto
            etiqueta="Nota · opcional"
            placeholder="Ej.: Paso a retirar después de las 5"
            value={nota}
            onChangeText={onCambiarNota}
            multiline
            maxLength={200}
          />

          <View style={styles.filaTotal}>
            <Text style={styles.rotuloTotal}>Total</Text>
            <Text style={styles.total}>{formatearPrecio(total)}</Text>
          </View>

          {editando ? (
            <NotaConexion visible={sinConexion} texto="Para guardar los cambios necesitas conexión." />
          ) : (
            <NotaConexion
              visible={sinConexion}
              texto="Sin conexión: la solicitud se guardará en este dispositivo y se enviará sola. Los precios y el stock se confirman al enviar."
            />
          )}

          {/* El botón queda activo aunque el carrito esté vacío: el error explica qué falta */}
          {errorSolicitud ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {errorSolicitud}
            </Text>
          ) : null}

          <Boton
            texto={editando ? 'Guardar cambios' : 'Enviar solicitud'}
            onPress={editando ? onGuardarEdicion : onEnviar}
            cargando={guardando}
          />
          {editando ? (
            <Boton
              texto="Cancelar edición"
              variante="secundario"
              onPress={onCancelarEdicion}
              disabled={guardando}
              style={styles.botonSecundario}
            />
          ) : null}
        </Tarjeta>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={filas}
        keyExtractor={(fila) => fila.producto.id}
        ListHeaderComponent={
          <Encabezado
            titulo={editando ? 'Editar solicitud' : 'Tu solicitud'}
            subtitulo={editando ? 'Cambia los productos y guarda' : 'Revisa tus productos antes de enviar'}
          />
        }
        ListFooterComponent={pie}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <EstadoVacio titulo="Tu solicitud está vacía" detalle="Agrega productos desde el Catálogo.">
            {errorSolicitud ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {errorSolicitud}
              </Text>
            ) : null}
            <Boton
              texto={editando ? 'Guardar cambios' : 'Enviar solicitud'}
              onPress={editando ? onGuardarEdicion : onEnviar}
              cargando={guardando}
              compacto
            />
            {onVerCatalogo ? (
              <Boton texto="Ver catálogo" variante="fantasma" onPress={onVerCatalogo} compacto />
            ) : null}
            {editando ? (
              <Boton texto="Cancelar edición" variante="secundario" onPress={onCancelarEdicion} compacto />
            ) : null}
          </EstadoVacio>
        }
        renderItem={({ item }) => {
          const { producto, cantidad } = item;
          return (
            <Tarjeta style={styles.tarjeta}>
              <Miniatura imagen={producto.imagen} nombre={producto.nombre} tamano={48} />

              <View style={styles.info}>
                <Text style={styles.nombre} numberOfLines={2}>
                  {producto.nombre}
                </Text>
                <Text style={styles.detalle}>
                  {formatearPrecio(producto.precio)} · {formatearPrecio(producto.precio * cantidad)}
                </Text>
                <Boton
                  texto="Quitar"
                  variante="fantasma"
                  compacto
                  onPress={() => onQuitar(producto.id)}
                  accessibilityLabel={`Quitar ${producto.nombre} de la solicitud`}
                  style={styles.botonQuitar}
                />
              </View>

              {/* No deja pasar del stock disponible; con "−" en 1 el producto se quita */}
              <SelectorCantidad
                valor={cantidad}
                min={0}
                max={disponibleDe(producto)}
                onMenos={() => onCambiarCantidad(producto.id, cantidad - 1)}
                onMas={() => onCambiarCantidad(producto.id, cantidad + 1)}
                etiqueta={producto.nombre}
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
    ...CENTRADO,
    padding: ESPACIO.xl, // El padding va dentro de la lista para que el scroll llegue a los bordes
    paddingTop: ESPACIO.xxl,
  },
  tarjeta: {
    flexDirection: 'row', // Foto, info y selector en una misma fila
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
  botonQuitar: {
    alignSelf: 'flex-start',
    marginLeft: -ESPACIO.sm, // Alinea el texto del botón con el detalle
  },
  tarjetaResumen: {
    padding: ESPACIO.xl,
    marginTop: ESPACIO.sm,
  },
  filaTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: ESPACIO.md,
    marginBottom: ESPACIO.lg,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  rotuloTotal: {
    ...TIPO.caption,
  },
  total: {
    ...TIPO.precio,
  },
  error: {
    color: COLORES.peligro,
    marginBottom: ESPACIO.lg,
  },
  botonSecundario: {
    marginTop: ESPACIO.sm,
  },
});
