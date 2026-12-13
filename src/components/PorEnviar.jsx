/**
 * PorEnviar — Sección de "Mis solicitudes" con las que la tienda todavía no confirmó.
 *
 * Props:
 * - entradas: solicitudes en la cola (si no hay, no se dibuja nada)
 * - enviandoId: id de la que se está enviando (null = ninguna)
 * - sincronizando: true mientras se recorre la cola
 * - carritoOcupado: true si pasar una al carrito reemplazaría lo que hay en él
 * - onSincronizar: envía ahora
 * - onPasarAlCarrito / onDescartar: función (entrada)
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import { resumenItems } from '../utils/cola';
import { formatearFechaHora, totalSolicitud } from '../utils/solicitudes';
import Boton from './ui/Boton';
import Confirmacion from './ui/Confirmacion';
import Etiqueta from './ui/Etiqueta';
import Tarjeta from './ui/Tarjeta';

// Etiqueta y explicación de cada situación
function describir(entrada, enviando) {
  if (enviando) return { etiqueta: 'Enviando…', tono: 'neutro', detalle: 'Esperando la respuesta de la tienda.' };
  if (entrada.estado === 'rechazada') return { etiqueta: 'No aceptada', tono: 'peligro', detalle: entrada.error };
  if (entrada.incierta) {
    return {
      etiqueta: 'Sin confirmar',
      tono: 'aviso',
      detalle:
        'Se intentó enviar, pero no llegó la respuesta: la tienda pudo haberla recibido. Lo confirmaremos al volver la conexión, sin duplicarla.',
    };
  }
  return { etiqueta: 'Por enviar', tono: 'fuerte', detalle: 'Se enviará sola cuando vuelva la conexión.' };
}

// Qué pasa al descartar: nunca decir que no se envió si pudo haber llegado
function preguntaDescartar(entrada) {
  if (entrada.estado === 'rechazada') return '¿Descartar esta solicitud? La tienda no la aceptó.';
  if (entrada.incierta) {
    return 'La tienda pudo haber recibido esta solicitud. Descartarla solo la quita de este dispositivo: no la cancela. Si llegó, aparecerá en la lista de abajo y podrás cancelarla ahí. Para saberlo, usa "Sincronizar ahora".';
  }
  return '¿Descartar esta solicitud? Todavía no se envió a la tienda.';
}

export default function PorEnviar({
  entradas,
  enviandoId,
  sincronizando = false,
  carritoOcupado = false,
  onSincronizar,
  onPasarAlCarrito,
  onDescartar,
}) {
  const [confirmando, setConfirmando] = useState(null); // null | { id, accion: 'descartar' | 'carrito' }
  if (entradas.length === 0) return null;

  const hayPendientes = entradas.some((e) => e.estado === 'pendiente');

  const pasar = (entrada) => {
    if (carritoOcupado) setConfirmando({ id: entrada.id, accion: 'carrito' });
    else onPasarAlCarrito(entrada);
  };

  const confirmar = (entrada) => {
    const { accion } = confirmando;
    setConfirmando(null);
    if (accion === 'carrito') onPasarAlCarrito(entrada);
    else onDescartar(entrada);
  };

  return (
    <View style={styles.seccion}>
      <View style={styles.cabecera}>
        <Text style={styles.rotulo}>Por enviar · {entradas.length}</Text>
        {hayPendientes ? (
          <Boton
            texto="Sincronizar ahora"
            variante="secundario"
            compacto
            onPress={onSincronizar}
            cargando={sincronizando}
          />
        ) : null}
      </View>

      {entradas.map((entrada) => {
        const enviando = entrada.id === enviandoId;
        const { etiqueta, tono, detalle } = describir(entrada, enviando);
        const rechazada = entrada.estado === 'rechazada';
        const legible = entrada.items.length > 0;
        const nombre = legible ? resumenItems(entrada.items) : 'ilegible';
        const pregunta = confirmando?.id === entrada.id && !enviando ? confirmando.accion : null;
        return (
          <Tarjeta key={entrada.id}>
            <View style={styles.fila}>
              <Text style={styles.fecha}>{formatearFechaHora(entrada.creadaEn)}</Text>
              <Etiqueta texto={etiqueta} tono={tono} />
            </View>

            {legible ? (
              <>
                {entrada.items.map((i) => (
                  <View key={i.productoId} style={styles.fila}>
                    <Text style={styles.item} numberOfLines={1}>
                      {i.cantidad} × {i.nombre}
                    </Text>
                    <Text style={styles.fecha}>{formatearPrecio(i.precio * i.cantidad)}</Text>
                  </View>
                ))}
                {entrada.nota ? <Text style={styles.fecha}>Nota: {entrada.nota}</Text> : null}
                <View style={[styles.fila, styles.filaTotal]}>
                  <Text style={styles.rotulo}>Total estimado</Text>
                  <Text style={styles.total}>{formatearPrecio(totalSolicitud(entrada))}</Text>
                </View>
                <Text style={styles.ayuda}>Los precios y el stock se confirman al enviar.</Text>
              </>
            ) : null}

            <Text style={[styles.detalle, rechazada && styles.motivo]}>
              {rechazada ? `Motivo: ${detalle}` : detalle}
            </Text>

            {pregunta ? (
              <Confirmacion
                texto={
                  pregunta === 'carrito'
                    ? 'Tu carrito tiene productos. ¿Reemplazarlos por los de esta solicitud?'
                    : preguntaDescartar(entrada)
                }
                textoConfirmar={pregunta === 'carrito' ? 'Sí, reemplazar' : 'Sí, descartar'}
                peligro={pregunta === 'descartar'}
                onConfirmar={() => confirmar(entrada)}
                onVolver={() => setConfirmando(null)}
              />
            ) : (
              <View style={styles.acciones}>
                {rechazada && legible ? (
                  <Boton
                    texto="Pasar al carrito"
                    variante="secundario"
                    compacto
                    onPress={() => pasar(entrada)}
                    style={styles.boton}
                    accessibilityLabel={`Pasar al carrito la solicitud ${nombre}`}
                  />
                ) : null}
                <Boton
                  texto="Descartar"
                  variante="peligro"
                  compacto
                  disabled={enviando}
                  onPress={() => setConfirmando({ id: entrada.id, accion: 'descartar' })}
                  style={styles.boton}
                  accessibilityLabel={`Descartar la solicitud ${nombre}`}
                />
              </View>
            )}
          </Tarjeta>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: {
    marginBottom: ESPACIO.lg,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    marginBottom: ESPACIO.md,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACIO.md,
    marginBottom: ESPACIO.xs,
  },
  filaTotal: {
    marginTop: ESPACIO.sm,
    paddingTop: ESPACIO.sm,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  rotulo: {
    ...TIPO.caption,
  },
  total: {
    ...TIPO.precio,
  },
  fecha: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  item: {
    ...TIPO.cuerpo,
    flex: 1,
  },
  ayuda: {
    ...TIPO.detalle,
    fontSize: 12,
  },
  detalle: {
    ...TIPO.detalle,
    lineHeight: 18,
    marginTop: ESPACIO.sm,
  },
  motivo: {
    color: COLORES.peligro,
  },
  acciones: {
    flexDirection: 'row',
    gap: ESPACIO.sm,
    marginTop: ESPACIO.md,
  },
  boton: {
    flex: 1,
  },
});
