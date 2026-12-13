/**
 * RevisionComprobantes — Comprobantes de pago de los clientes (administrador).
 *
 * Es el chip "Comprobantes" de la pestaña Clientes. Filtra por estado (los
 * "Por aprobar" primero), muestra la captura privada y permite Aprobar (con
 * confirmación) o Rechazar (con motivo obligatorio).
 *
 * Props:
 * - comprobantes: todos los comprobantes ({ id, clienteNombre, monto, estado, nota, motivoRechazo, archivoUrl, creadoEn })
 * - guardando: true mientras se guarda (bloquea botones)
 * - onAprobar: (comprobante) => Promise<string> ('' = guardado, o el texto del error)
 * - onRechazar: (comprobante, motivo) => Promise<string>
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useCuidarCambios } from '../navegacion/salidaCuidada';
import { COLORES, ESPACIO, TIPO, formatearPrecio } from '../theme';
import {
  ESTADOS_PAGO,
  MINIMO_TEXTO_OBLIGATORIO,
  TEXTO_ESTADO_PAGO,
  TONO_ESTADO_PAGO,
  ordenarComprobantes,
} from '../utils/cuenta';
import { formatearFechaHora } from '../utils/solicitudes';
import ImagenComprobante from './ImagenComprobante';
import Boton from './ui/Boton';
import CampoTexto from './ui/CampoTexto';
import Chips from './ui/Chips';
import Confirmacion from './ui/Confirmacion';
import EstadoVacio from './ui/EstadoVacio';
import Etiqueta from './ui/Etiqueta';
import Tarjeta from './ui/Tarjeta';

const FILTROS = [ESTADOS_PAGO.POR_APROBAR, ESTADOS_PAGO.APROBADO, ESTADOS_PAGO.RECHAZADO];
const TEXTO_FILTRO = {
  [ESTADOS_PAGO.POR_APROBAR]: 'Por aprobar',
  [ESTADOS_PAGO.APROBADO]: 'Aprobados',
  [ESTADOS_PAGO.RECHAZADO]: 'Rechazados',
};

export default function RevisionComprobantes({ comprobantes, guardando = false, onAprobar, onRechazar }) {
  const [filtro, setFiltro] = useState(ESTADOS_PAGO.POR_APROBAR);
  // Acción que espera confirmación: { id, accion: 'aprobar' | 'rechazar' } o null
  const [confirmando, setConfirmando] = useState(null);
  const [motivos, setMotivos] = useState({}); // { comprobanteId: 'texto' }
  const [errores, setErrores] = useState({}); // { comprobanteId: 'texto' }
  useCuidarCambios(() => Object.values(motivos).some((texto) => texto.trim()));

  const opciones = FILTROS.map((estado) => ({
    clave: estado,
    texto: TEXTO_FILTRO[estado],
    cantidad: comprobantes.filter((p) => p.estado === estado).length,
  }));
  const visibles = ordenarComprobantes(comprobantes.filter((p) => p.estado === filtro));

  const fijarError = (id, texto) => setErrores((actuales) => ({ ...actuales, [id]: texto }));

  const pedirRechazo = (p) => {
    const motivo = (motivos[p.id] || '').trim();
    if (motivo.length < MINIMO_TEXTO_OBLIGATORIO) {
      fijarError(p.id, 'Escribe el motivo del rechazo');
      return;
    }
    fijarError(p.id, '');
    setConfirmando({ id: p.id, accion: 'rechazar' });
  };

  const confirmar = async (p) => {
    const accion = confirmando.accion;
    const problema =
      accion === 'aprobar' ? await onAprobar(p) : await onRechazar(p, (motivos[p.id] || '').trim());
    setConfirmando(null);
    fijarError(p.id, problema);
    if (!problema && accion === 'rechazar') setMotivos((actuales) => ({ ...actuales, [p.id]: '' }));
  };

  return (
    <View>
      <Chips etiqueta="Filtrar comprobantes por estado" opciones={opciones} seleccionada={filtro} onCambiar={setFiltro} />
      {visibles.length === 0 ? (
        <EstadoVacio
          titulo={filtro === ESTADOS_PAGO.POR_APROBAR ? 'No hay comprobantes por aprobar' : 'No hay comprobantes con este estado'}
          detalle={filtro === ESTADOS_PAGO.POR_APROBAR ? 'Cuando un cliente suba un comprobante, aparecerá aquí.' : undefined}
        />
      ) : (
        visibles.map((p) => {
          const pendiente = p.estado === ESTADOS_PAGO.POR_APROBAR;
          const confirmandoAqui = confirmando?.id === p.id ? confirmando.accion : null;
          return (
            <Tarjeta key={p.id}>
              <View style={styles.cabecera}>
                <View style={styles.info}>
                  <Text style={styles.nombre} numberOfLines={2}>
                    {p.clienteNombre || `Cliente ${p.clienteId ?? ''}`}
                  </Text>
                  <Text style={styles.detalle}>
                    Comprobante #{p.id} · {p.creadoEn ? formatearFechaHora(p.creadoEn) : ''}
                  </Text>
                </View>
                <View style={styles.lado}>
                  <Text style={styles.monto}>{formatearPrecio(p.monto)}</Text>
                  <Etiqueta texto={TEXTO_ESTADO_PAGO[p.estado] || p.estado} tono={TONO_ESTADO_PAGO[p.estado] || 'neutro'} />
                </View>
              </View>
              {p.nota ? <Text style={styles.detalle}>Nota: {p.nota}</Text> : null}
              {p.estado === ESTADOS_PAGO.RECHAZADO && p.motivoRechazo ? (
                <Text style={styles.motivo}>Motivo: {p.motivoRechazo}</Text>
              ) : null}

              <ImagenComprobante url={p.archivoUrl} />

              {pendiente && confirmandoAqui !== 'aprobar' ? (
                <CampoTexto
                  etiqueta="Motivo si lo rechazas"
                  placeholder="Ej.: la captura no es legible"
                  value={motivos[p.id] || ''}
                  onChangeText={(texto) => {
                    setMotivos((actuales) => ({ ...actuales, [p.id]: texto }));
                    if (errores[p.id]) fijarError(p.id, '');
                  }}
                  maxLength={300}
                  editable={!confirmandoAqui}
                  estilo={styles.campoMotivo}
                />
              ) : null}

              {errores[p.id] ? (
                <Text style={styles.error} accessibilityLiveRegion="polite">
                  {errores[p.id]}
                </Text>
              ) : null}

              {pendiente && !confirmandoAqui ? (
                <View style={styles.acciones}>
                  <Boton
                    texto="Aprobar"
                    onPress={() => {
                      fijarError(p.id, '');
                      setConfirmando({ id: p.id, accion: 'aprobar' });
                    }}
                    disabled={guardando}
                    compacto
                    style={styles.boton}
                    accessibilityLabel={`Aprobar comprobante ${p.id}`}
                  />
                  <Boton
                    texto="Rechazar"
                    variante="peligro"
                    onPress={() => pedirRechazo(p)}
                    disabled={guardando}
                    compacto
                    style={styles.boton}
                    accessibilityLabel={`Rechazar comprobante ${p.id}`}
                  />
                </View>
              ) : null}

              {pendiente && confirmandoAqui ? (
                <Confirmacion
                  texto={
                    confirmandoAqui === 'aprobar'
                      ? `¿Aprobar ${formatearPrecio(p.monto)} de ${p.clienteNombre}? Se registrará el pago y bajará su deuda.`
                      : `¿Rechazar el comprobante de ${p.clienteNombre}? El cliente verá el motivo.`
                  }
                  textoConfirmar={confirmandoAqui === 'aprobar' ? 'Sí, aprobar' : 'Sí, rechazar'}
                  peligro={confirmandoAqui === 'rechazar'}
                  onConfirmar={() => confirmar(p)}
                  onVolver={() => setConfirmando(null)}
                  cargando={guardando}
                />
              ) : null}
            </Tarjeta>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  lado: {
    alignItems: 'flex-end',
    gap: 6,
  },
  monto: {
    ...TIPO.precio,
  },
  motivo: {
    color: COLORES.peligro,
    fontSize: 13,
    marginTop: ESPACIO.xs,
  },
  campoMotivo: {
    marginTop: ESPACIO.md,
    marginBottom: 0,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 13,
    marginTop: ESPACIO.sm,
  },
  acciones: {
    flexDirection: 'row',
    gap: ESPACIO.sm,
    marginTop: ESPACIO.lg,
  },
  boton: {
    flex: 1,
  },
});
