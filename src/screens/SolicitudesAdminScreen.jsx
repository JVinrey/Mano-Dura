/**
 * SolicitudesAdminScreen — Todas las solicitudes de los clientes y sus acciones.
 *
 * Props:
 * - solicitudes: todas las solicitudes (viene del estado de App.js)
 * - errorAdmin: { solicitudId, texto } del último error (se muestra en esa tarjeta)
 * - guardando: true mientras se escribe en la base (bloquea los botones)
 * - mensaje / onCerrarMensaje: aviso de la última acción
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
import { FlatList, StyleSheet, Text, View } from 'react-native';

import ComparacionListas from '../components/ComparacionListas';
import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import Tarjeta from '../components/ui/Tarjeta';
import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import {
  ESTADOS,
  ESTADOS_ACTIVOS,
  SIGUIENTE_ESTADO,
  TONO_ESTADO,
  formatearFechaHora,
  totalSolicitud,
} from '../utils/solicitudes';

// Formas de pago al entregar (el servidor las exige).
// "Parcial": paga una parte (montoPagado) y el resto queda como deuda.
const FORMAS_PAGO = [
  { clave: 'efectivo', texto: 'Efectivo' },
  { clave: 'transferencia', texto: 'Transferencia' },
  { clave: 'credito', texto: 'Crédito' },
  { clave: 'parcial', texto: 'Parcial' },
];
const FORMA_PAGO_INICIAL = 'efectivo';

// Nombre del cliente que viene con la solicitud (o su número si no llegó)
const nombreCliente = (solicitud) => solicitud.clienteNombre || `Cliente ${solicitud.cliente ?? ''}`.trim();

export default function SolicitudesAdminScreen({
  solicitudes,
  errorAdmin,
  guardando = false,
  mensaje,
  onCerrarMensaje,
  onAvanzar,
  onCancelar,
  onEntregar,
}) {
  const [vista, setVista] = useState('operacion'); // 'operacion' | 'volumen'
  const [filtro, setFiltro] = useState('todas'); // 'todas' o un estado
  // Id de la solicitud que espera confirmación para cancelarse (null = ninguna)
  const [confirmandoId, setConfirmandoId] = useState(null);
  // Código escrito para cada solicitud: { solicitudId: '4821' }
  const [codigos, setCodigos] = useState({});
  // Forma de pago elegida para cada solicitud: { solicitudId: 'efectivo' }
  const [formasPago, setFormasPago] = useState({});
  // Monto pagado escrito para cada solicitud con pago parcial: { solicitudId: '2.50' }
  const [montosPagados, setMontosPagados] = useState({});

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

  const confirmarCancelacion = async (solicitud) => {
    setConfirmandoId(null);
    await onCancelar(solicitud);
  };

  // Solo deja escribir dígitos (máximo 4, lo limita maxLength)
  const escribirCodigo = (id, texto) => {
    setCodigos({ ...codigos, [id]: texto.replace(/\D/g, '') });
  };

  const entregar = async (solicitud) => {
    const formaPago = formasPago[solicitud.id] || FORMA_PAGO_INICIAL;
    const entregada = await onEntregar(
      solicitud,
      codigos[solicitud.id] || '',
      formaPago,
      montosPagados[solicitud.id] || ''
    );
    if (entregada) {
      setCodigos({ ...codigos, [solicitud.id]: '' });
      setMontosPagados({ ...montosPagados, [solicitud.id]: '' });
    }
  };

  if (vista === 'volumen') {
    return <ComparacionListas onVolverOperacion={() => setVista('operacion')} />;
  }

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
      <Chips
        etiqueta="Vista de solicitudes"
        opciones={[
          { clave: 'operacion', texto: 'Operación' },
          { clave: 'volumen', texto: 'Volumen' },
        ]}
        seleccionada={vista}
        onCambiar={setVista}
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
        renderItem={({ item }) => {
          const activa = ESTADOS_ACTIVOS.includes(item.estado);
          const siguiente = SIGUIENTE_ESTADO[item.estado];
          const esLista = item.estado === ESTADOS.LISTA;
          const confirmando = confirmandoId === item.id;
          const errorAqui = errorAdmin && errorAdmin.solicitudId === item.id ? errorAdmin.texto : '';
          return (
            <Tarjeta>
              {/* Cliente y fecha a la izquierda; total y estado a la derecha */}
              <View style={styles.cabecera}>
                <View style={styles.info}>
                  <Text style={[styles.nombre, !activa && styles.textoCerrada]} numberOfLines={2}>
                    {nombreCliente(item)}
                  </Text>
                  <Text style={styles.detalle}>
                    Solicitud #{item.id} · {formatearFechaHora(item.creadaEn)}
                  </Text>
                </View>
                <View style={styles.lado}>
                  <Text style={[styles.total, !activa && styles.textoCerrada]}>
                    {formatearPrecio(totalSolicitud(item))}
                  </Text>
                  <Etiqueta texto={item.estado} tono={TONO_ESTADO[item.estado] || 'neutro'} />
                </View>
              </View>

              {/* Productos de la solicitud */}
              <View style={styles.items}>
                {item.items.map((i) => (
                  <Text key={i.productoId} style={styles.textoItem} numberOfLines={1}>
                    {i.cantidad} × {i.nombre}
                  </Text>
                ))}
              </View>
              {item.nota ? <Text style={styles.detalle}>Nota: {item.nota}</Text> : null}

              {/* Lista para retirar: el admin escribe el código que dicta el cliente */}
              {esLista && !confirmando && (
                <View style={styles.bloqueCodigo}>
                  <CampoTexto
                    etiqueta="Código de retiro"
                    placeholder="4 dígitos"
                    value={codigos[item.id] || ''}
                    onChangeText={(texto) => escribirCodigo(item.id, texto)}
                    keyboardType="number-pad"
                    maxLength={4}
                    estilo={styles.campoCodigo}
                  />
                  <Text style={styles.rotulo}>Forma de pago</Text>
                  <Chips
                    etiqueta="Forma de pago"
                    opciones={FORMAS_PAGO}
                    seleccionada={formasPago[item.id] || FORMA_PAGO_INICIAL}
                    onCambiar={(clave) => setFormasPago({ ...formasPago, [item.id]: clave })}
                  />
                  {formasPago[item.id] === 'parcial' ? (
                    <CampoTexto
                      etiqueta={`Monto pagado (menor que ${formatearPrecio(totalSolicitud(item))})`}
                      placeholder="0.00"
                      value={montosPagados[item.id] || ''}
                      onChangeText={(texto) => setMontosPagados({ ...montosPagados, [item.id]: texto })}
                      keyboardType="decimal-pad"
                      estilo={styles.campoCodigo}
                    />
                  ) : null}
                </View>
              )}

              {errorAqui ? (
                <Text style={styles.error} accessibilityLiveRegion="polite">
                  {errorAqui}
                </Text>
              ) : null}

              {/* Acciones solo mientras la solicitud sigue activa */}
              {activa && !confirmando && (
                <View style={styles.acciones}>
                  {esLista ? (
                    <Boton
                      texto="Entregar"
                      onPress={() => entregar(item)}
                      disabled={guardando}
                      compacto
                      style={styles.botonAccion}
                      accessibilityLabel={`Entregar solicitud ${item.id}`}
                    />
                  ) : (
                    <Boton
                      texto={`Pasar a ${siguiente}`}
                      onPress={() => onAvanzar(item)}
                      disabled={guardando}
                      compacto
                      style={styles.botonAccion}
                    />
                  )}
                  {/* Acción destructiva: rojo suave para no confundirla */}
                  <Boton
                    texto="Cancelar"
                    variante="peligro"
                    onPress={() => setConfirmandoId(item.id)}
                    disabled={guardando}
                    compacto
                    style={styles.botonAccion}
                    accessibilityLabel={`Cancelar solicitud ${item.id}`}
                  />
                </View>
              )}

              {/* Confirmación en la misma tarjeta (Alert no funciona en web) */}
              {activa && confirmando && (
                <View style={styles.confirmacion} accessibilityLiveRegion="polite">
                  <Text style={styles.textoConfirmacion}>
                    ¿Cancelar la solicitud? Se devolverán los productos al stock.
                  </Text>
                  <View style={styles.acciones}>
                    <Boton
                      texto="Sí, cancelar"
                      variante="peligro"
                      onPress={() => confirmarCancelacion(item)}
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
    flex: 1, // Si el nombre es largo, no empuja el total fuera de la tarjeta
    gap: 3,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
  },
  textoCerrada: {
    color: COLORES.textoSuave, // Lo ya cerrado queda en segundo plano
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  lado: {
    alignItems: 'flex-end',
    gap: 6,
  },
  total: {
    ...TIPO.precio,
  },
  items: {
    marginTop: ESPACIO.md,
    marginBottom: ESPACIO.xs,
    gap: ESPACIO.xs,
  },
  textoItem: {
    ...TIPO.cuerpo,
  },
  bloqueCodigo: {
    marginTop: ESPACIO.md,
    paddingTop: ESPACIO.md,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  campoCodigo: {
    marginBottom: 0,
  },
  rotulo: {
    ...TIPO.caption,
    marginTop: ESPACIO.md,
    marginBottom: ESPACIO.sm,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 13,
    marginTop: ESPACIO.sm,
  },
  acciones: {
    flexDirection: 'row', // Botones uno al lado del otro
    gap: ESPACIO.sm,
    marginTop: ESPACIO.lg,
  },
  botonAccion: {
    flex: 1, // Los dos botones ocupan el mismo ancho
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
