/**
 * SolicitudesLocales — "Mis solicitudes" del cliente.
 *
 * Muestra las solicitudes del cliente guardadas en el servidor.
 * Es una pantalla "solo props": no llama al servidor, lo hacen los hooks de src/estado.
 *
 * Props:
 * - solicitudes: solo las del cliente que inició sesión
 * - cola, enviandoId, sincronizando, carritoOcupado, onSincronizar, onPasarAlCarrito,
 *   onDescartar: solicitudes por enviar (ver PorEnviar)
 * - onEditar: función (solicitud) que carga la solicitud en el carrito
 * - onCancelar: función (solicitud) que la cancela y devuelve el stock
 * - mensaje / onCerrarMensaje: aviso de la última acción (editar, cancelar, enviar)
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 * - guardando: true mientras se guarda en el servidor (bloquea los botones)
 *
 * Editar solo existe mientras la solicitud está Pendiente.
 * Cancelar existe mientras está Pendiente o En preparación (regla del servidor).
 */
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import PorEnviar from '../components/PorEnviar';
import TarjetaSolicitud from '../components/TarjetaSolicitud';
import Aviso from '../components/ui/Aviso';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import useFuncionEstable from '../estado/useFuncionEstable';
import { CENTRADO, ESPACIO } from '../theme';
import { ESTADOS_ACTIVOS } from '../utils/solicitudes';

export default function SolicitudesLocales({
  solicitudes,
  cola = [],
  enviandoId = null,
  sincronizando = false,
  carritoOcupado = false,
  onSincronizar,
  onPasarAlCarrito,
  onDescartar,
  onEditar,
  onCancelar,
  mensaje,
  onCerrarMensaje,
  refrescando = false,
  onRefrescar,
  guardando = false,
}) {
  // Id de la solicitud que espera confirmación para cancelarse (null = ninguna)
  const [confirmandoId, setConfirmandoId] = useState(null);

  // filter devuelve solo las que todavía están en curso
  const activas = solicitudes.filter((s) => ESTADOS_ACTIVOS.includes(s.estado)).length;

  const confirmarCancelacion = useFuncionEstable((solicitud) => {
    // La tarjeta cambia a "Cancelada" al recargar; cerramos la confirmación igual
    setConfirmandoId(null);
    return onCancelar(solicitud);
  });

  return (
    <View style={styles.container}>
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      <FlatList
        refreshing={refrescando}
        onRefresh={onRefrescar}
        data={solicitudes}
        // keyExtractor necesita un texto: el id del servidor es un número
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <View>
            <Encabezado
              titulo="Mis solicitudes"
              subtitulo={activas === 1 ? '1 solicitud en curso' : `${activas} solicitudes en curso`}
            />
            <PorEnviar
              entradas={cola}
              enviandoId={enviandoId}
              sincronizando={sincronizando}
              carritoOcupado={carritoOcupado}
              onSincronizar={onSincronizar}
              onPasarAlCarrito={onPasarAlCarrito}
              onDescartar={onDescartar}
            />
          </View>
        }
        contentContainerStyle={styles.lista}
        ListEmptyComponent={
          cola.length === 0 ? (
            <EstadoVacio
              titulo="Todavía no tienes solicitudes"
              detalle="Agrega productos desde el Catálogo y envía tu primera solicitud."
            />
          ) : null
        }
        renderItem={({ item }) => (
          <TarjetaSolicitud
            solicitud={item}
            confirmando={confirmandoId === item.id}
            guardando={guardando}
            onEditar={onEditar}
            onPedirConfirmacion={setConfirmandoId}
            onConfirmarCancelacion={confirmarCancelacion}
          />
        )}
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
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
  },
});
