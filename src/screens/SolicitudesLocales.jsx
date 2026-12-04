/**
 * SolicitudesLocales — "Mis solicitudes" del cliente.
 *
 * Muestra las solicitudes guardadas en SQLite (dentro del celular, funciona sin
 * internet). Cada una tiene la marca "sincronizado":
 * - 0 = pendiente de sincronizar: todavía no se envió a un servidor
 * - 1 = sincronizado
 * En esta versión no hay servidor, así que toda solicitud queda en 0 y el
 * contador del encabezado dice cuántas faltan sincronizar.
 *
 * Es una pantalla "solo props": no toca la base de datos, App.js lo hace.
 *
 * Props:
 * - solicitudes: solo las del cliente que inició sesión (vienen de App.js)
 * - onEditar: función (solicitud) que carga la solicitud en el carrito
 * - onEliminar: función (solicitud) que la elimina y devuelve el stock
 * - mensaje / onCerrarMensaje: aviso de la última acción (editar, eliminar, enviar)
 * - guardando: true mientras se escribe en la base (bloquea los botones)
 *
 * Editar y Eliminar solo existen mientras la solicitud está Pendiente.
 */
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import Tarjeta from '../components/ui/Tarjeta';
import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import { ESTADOS, TONO_ESTADO, formatearFechaHora, totalSolicitud } from '../utils/solicitudes';

export default function SolicitudesLocales({
  solicitudes,
  onEditar,
  onEliminar,
  mensaje,
  onCerrarMensaje,
  guardando = false,
}) {
  // Id de la solicitud que espera confirmación para eliminarse (null = ninguna)
  const [confirmandoId, setConfirmandoId] = useState(null);

  // filter devuelve solo las que todavía no se sincronizaron
  const pendientesSync = solicitudes.filter((s) => s.sincronizado === 0).length;

  const confirmarEliminacion = async (solicitud) => {
    // La fila desaparece de la lista al recargar; cerramos la confirmación igual
    setConfirmandoId(null);
    await onEliminar(solicitud);
  };

  return (
    <View style={styles.container}>
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      <FlatList
        data={solicitudes}
        // keyExtractor necesita un texto: el id de SQLite es un número
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <Encabezado titulo="Mis solicitudes" subtitulo={`Sincronización pendiente: ${pendientesSync}`} />
        }
        contentContainerStyle={styles.lista}
        ListEmptyComponent={
          <EstadoVacio
            titulo="Todavía no tienes solicitudes"
            detalle="Agrega productos desde el Catálogo y envía tu primera solicitud."
          />
        }
        renderItem={({ item }) => {
          const pendiente = item.estado === ESTADOS.PENDIENTE;
          const confirmando = confirmandoId === item.id;
          const cerrada = item.estado === ESTADOS.ENTREGADA || item.estado === ESTADOS.CANCELADA;
          return (
            <Tarjeta>
              {/* Código y fecha a la izquierda; estado a la derecha */}
              <View style={styles.cabecera}>
                <View style={styles.info}>
                  <Text style={[styles.codigo, cerrada && styles.textoCerrada]}>Código {item.codigo}</Text>
                  <Text style={styles.detalle}>{formatearFechaHora(item.creadaEn)}</Text>
                </View>
                <View style={styles.lado}>
                  <Etiqueta texto={item.estado} tono={TONO_ESTADO[item.estado] || 'neutro'} />
                  {item.sincronizado === 0 ? <Etiqueta texto="Sin sincronizar" /> : null}
                </View>
              </View>

              {/* Productos de la solicitud */}
              <View style={styles.items}>
                {item.items.map((i) => (
                  <View key={i.productoId} style={styles.filaItem}>
                    <Text style={styles.textoItem} numberOfLines={1}>
                      {i.cantidad} × {i.nombre}
                    </Text>
                    <Text style={styles.detalle}>{formatearPrecio(i.precio * i.cantidad)}</Text>
                  </View>
                ))}
              </View>
              {item.nota ? <Text style={styles.nota}>Nota: {item.nota}</Text> : null}
              <View style={styles.filaTotal}>
                <Text style={styles.rotulo}>Total</Text>
                <Text style={[styles.total, cerrada && styles.textoCerrada]}>
                  {formatearPrecio(totalSolicitud(item))}
                </Text>
              </View>

              {/* Solo se puede editar o eliminar mientras está Pendiente */}
              {pendiente && !confirmando && (
                <View style={styles.acciones}>
                  <Boton
                    texto="Editar"
                    variante="secundario"
                    onPress={() => onEditar(item)}
                    disabled={guardando}
                    compacto
                    style={styles.botonAccion}
                    accessibilityLabel={`Editar solicitud ${item.codigo}`}
                  />
                  <Boton
                    texto="Eliminar"
                    variante="peligro"
                    onPress={() => setConfirmandoId(item.id)}
                    disabled={guardando}
                    compacto
                    style={styles.botonAccion}
                    accessibilityLabel={`Eliminar solicitud ${item.codigo}`}
                  />
                </View>
              )}

              {/* Confirmación en la misma tarjeta (Alert no funciona en web) */}
              {pendiente && confirmando && (
                <View style={styles.confirmacion} accessibilityLiveRegion="polite">
                  <Text style={styles.textoConfirmacion}>
                    ¿Eliminar la solicitud? Se devolverán los productos al stock.
                  </Text>
                  <View style={styles.acciones}>
                    <Boton
                      texto="Sí, eliminar"
                      variante="peligro"
                      onPress={() => confirmarEliminacion(item)}
                      cargando={guardando}
                      compacto
                      style={styles.botonAccion}
                    />
                    <Boton
                      texto="Volver"
                      variante="secundario"
                      onPress={() => setConfirmandoId(null)}
                      disabled={guardando}
                      compacto
                      style={styles.botonAccion}
                    />
                  </View>
                </View>
              )}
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
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ESPACIO.md,
  },
  info: {
    flex: 1, // Si el texto es largo, no empuja las etiquetas fuera de la tarjeta
    gap: 3,
  },
  lado: {
    alignItems: 'flex-end',
    gap: 6,
  },
  codigo: {
    ...TIPO.cuerpoFuerte,
    fontVariant: ['tabular-nums'],
  },
  textoCerrada: {
    color: COLORES.textoSuave, // Lo ya cerrado queda en segundo plano
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  items: {
    marginTop: ESPACIO.md,
    gap: ESPACIO.xs,
  },
  filaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ESPACIO.md,
  },
  textoItem: {
    ...TIPO.cuerpo,
    flex: 1,
  },
  nota: {
    ...TIPO.detalle,
    marginTop: ESPACIO.sm,
  },
  filaTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: ESPACIO.md,
    paddingTop: ESPACIO.md,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  rotulo: {
    ...TIPO.caption,
  },
  total: {
    ...TIPO.precio,
  },
  acciones: {
    flexDirection: 'row', // Botones uno al lado del otro
    gap: ESPACIO.sm,
    marginTop: ESPACIO.lg,
  },
  botonAccion: {
    flex: 1, // Los botones ocupan el mismo ancho
  },
  confirmacion: {
    marginTop: ESPACIO.lg,
  },
  textoConfirmacion: {
    color: COLORES.peligro,
    fontSize: 14,
    fontWeight: '600',
  },
});
