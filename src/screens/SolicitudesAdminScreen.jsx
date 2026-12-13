/**
 * SolicitudesAdminScreen — Todas las solicitudes de los clientes y sus acciones.
 *
 * Props:
 * - solicitudes: todas las solicitudes
 * - errorAdmin: { solicitudId, texto } del último error (se muestra en esa tarjeta)
 * - guardando: true mientras se escribe en la base (bloquea los botones)
 * - mensaje / onCerrarMensaje: aviso de la última acción
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 * - onAvanzar: función (solicitud) que pasa al siguiente estado
 * - onCancelar: función (solicitud) que cancela y devuelve el stock
 * - onEntregar: función (solicitud, codigo, formaPago, montoPagado) que entrega si el código
 *   coincide; montoPagado es el texto escrito (solo con forma de pago "parcial")
 *
 * Ciclo: Pendiente -> En preparación -> Lista para retirar -> Entregada.
 * Entregada, Cancelada y Vencida son finales: no tienen acciones.
 *
 * El servidor NO le envía al admin el código de retiro: el cliente se lo dicta
 * y el servidor lo valida al entregar.
 */
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import TarjetaSolicitudAdmin, { ENTREGA_INICIAL } from '../components/TarjetaSolicitudAdmin';
import Aviso from '../components/ui/Aviso';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import useFuncionEstable from '../estado/useFuncionEstable';
import { useCuidarCambios } from '../navegacion/salidaCuidada';
import { CENTRADO, ESPACIO } from '../theme';
import { ESTADOS, ESTADOS_ACTIVOS } from '../utils/solicitudes';

export default function SolicitudesAdminScreen({
  solicitudes,
  errorAdmin,
  guardando = false,
  mensaje,
  onCerrarMensaje,
  refrescando = false,
  onRefrescar,
  onAvanzar,
  onCancelar,
  onEntregar,
}) {
  const [filtro, setFiltro] = useState('todas'); // 'todas' o un estado
  // Id de la solicitud que espera confirmación para cancelarse (null = ninguna)
  const [confirmandoId, setConfirmandoId] = useState(null);
  // Lo escrito para entregar cada solicitud: { solicitudId: { codigo, formaPago, montoPagado } }
  const [entregas, setEntregas] = useState({});
  useCuidarCambios(() => Object.values(entregas).some((e) => e.codigo || e.montoPagado));

  const contar = (estado) => solicitudes.filter((s) => s.estado === estado).length;

  const opcionesFiltro = [
    { clave: 'todas', texto: 'Todas', cantidad: solicitudes.length },
    ...Object.values(ESTADOS).map((estado) => ({ clave: estado, texto: estado, cantidad: contar(estado) })),
  ];

  // Primero lo que sigue activo (hay que atenderlo) y luego lo más reciente.
  // Se usa [...] para copiar el array: sort modifica el array sobre el que se llama.
  const visibles = [...solicitudes]
    .filter((s) => filtro === 'todas' || s.estado === filtro)
    .sort((a, b) => {
      const prioridadA = ESTADOS_ACTIVOS.includes(a.estado) ? 0 : 1;
      const prioridadB = ESTADOS_ACTIVOS.includes(b.estado) ? 0 : 1;
      if (prioridadA !== prioridadB) return prioridadA - prioridadB;
      return b.creadaEn - a.creadaEn;
    });

  const confirmarCancelacion = useFuncionEstable((solicitud) => {
    setConfirmandoId(null);
    return onCancelar(solicitud);
  });

  const cambiarEntrega = useFuncionEstable((id, cambios) =>
    setEntregas((previas) => ({ ...previas, [id]: { ...(previas[id] || ENTREGA_INICIAL), ...cambios } }))
  );

  const entregar = useFuncionEstable(async (solicitud, { codigo, formaPago, montoPagado }) => {
    const entregada = await onEntregar(solicitud, codigo, formaPago, montoPagado);
    if (entregada) cambiarEntrega(solicitud.id, { codigo: '', montoPagado: '' });
  });

  const cabecera = (
    <View>
      <Encabezado
        titulo="Solicitudes"
        subtitulo={
          contar(ESTADOS.PENDIENTE) === 1
            ? '1 solicitud pendiente'
            : `${contar(ESTADOS.PENDIENTE)} solicitudes pendientes`
        }
      />
      {solicitudes.length > 0 ? (
        <Chips
          etiqueta="Filtrar solicitudes por estado"
          opciones={opcionesFiltro}
          seleccionada={filtro}
          onCambiar={setFiltro}
        />
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      <FlatList
        refreshing={refrescando}
        onRefresh={onRefrescar}
        data={visibles}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={cabecera}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          solicitudes.length === 0 ? (
            <EstadoVacio
              titulo="No hay solicitudes todavía"
              detalle="Cuando un cliente envíe una solicitud, aparecerá aquí."
            />
          ) : (
            <EstadoVacio titulo="No hay solicitudes con este estado" />
          )
        }
        renderItem={({ item }) => (
          <TarjetaSolicitudAdmin
            solicitud={item}
            entrega={entregas[item.id] || ENTREGA_INICIAL}
            error={errorAdmin?.solicitudId === item.id ? errorAdmin.texto : ''}
            confirmando={confirmandoId === item.id}
            guardando={guardando}
            onCambiarEntrega={cambiarEntrega}
            onPedirConfirmacion={setConfirmandoId}
            onAvanzar={onAvanzar}
            onConfirmarCancelacion={confirmarCancelacion}
            onEntregar={entregar}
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
