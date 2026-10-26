/**
 * ReservasScreen — Lista de reservas y sus acciones.
 *
 * Props:
 * - reservas: lista de reservas (viene del estado de App.js)
 * - onEntregar: función que marca una reserva como Entregada
 * - onCancelar: función que cancela una reserva y devuelve el stock
 *
 * Estados posibles de una reserva: Pendiente · Entregada · Cancelada
 */
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import Tarjeta from '../components/ui/Tarjeta';
import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';

// Tono de la etiqueta según el estado: lo pendiente en negro porque requiere atención
const TONO_ESTADO = {
  Pendiente: 'fuerte',
  Entregada: 'exito',
  Cancelada: 'neutro',
};

/**
 * Convierte una fecha en milisegundos a "HH:MM" (ej.: 09:05).
 */
const formatearHora = (fecha) => {
  const d = new Date(fecha);
  const dosDigitos = (n) => String(n).padStart(2, '0');
  return `${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;
};

export default function ReservasScreen({ reservas, onEntregar, onCancelar }) {
  const [filtro, setFiltro] = useState('todas'); // 'todas' | 'Pendiente' | 'Entregada' | 'Cancelada'
  // Id de la reserva que está esperando confirmación para cancelarse (null = ninguna)
  const [confirmandoId, setConfirmandoId] = useState(null);

  // filter devuelve solo las reservas que cumplen la condición
  const contar = (estado) => reservas.filter((r) => r.estado === estado);
  const pendientes = contar('Pendiente');
  const entregadas = contar('Entregada');

  // reduce suma los totales: empieza en 0 y va acumulando cada r.total
  const montoPendiente = pendientes.reduce((suma, r) => suma + r.total, 0);
  const montoEntregado = entregadas.reduce((suma, r) => suma + r.total, 0);

  const opcionesFiltro = [
    { clave: 'todas', texto: 'Todas', cantidad: reservas.length },
    { clave: 'Pendiente', texto: 'Pendientes', cantidad: pendientes.length },
    { clave: 'Entregada', texto: 'Entregadas', cantidad: entregadas.length },
    { clave: 'Cancelada', texto: 'Canceladas', cantidad: contar('Cancelada').length },
  ];

  // Primero las pendientes (lo que hay que atender) y luego las más recientes.
  // Se usa [...] para copiar el array: sort modifica el array sobre el que se llama.
  const visibles = [...reservas]
    .filter((r) => filtro === 'todas' || r.estado === filtro)
    .sort((a, b) => {
      const prioridadA = a.estado === 'Pendiente' ? 0 : 1;
      const prioridadB = b.estado === 'Pendiente' ? 0 : 1;
      if (prioridadA !== prioridadB) return prioridadA - prioridadB;
      return (b.fecha || 0) - (a.fecha || 0);
    });

  const confirmarCancelacion = (reserva) => {
    onCancelar(reserva);
    setConfirmandoId(null);
  };

  const cabecera = (
    <View>
      <Encabezado
        titulo="Reservas"
        subtitulo={
          pendientes.length === 1
            ? '1 reserva pendiente de entrega'
            : `${pendientes.length} reservas pendientes de entrega`
        }
      />

      {/* Resumen: cuánto falta entregar y cuánto ya se entregó */}
      {reservas.length > 0 ? (
        <Tarjeta style={styles.resumen}>
          <View style={styles.dato}>
            <Text style={styles.nombreDato}>Por entregar</Text>
            <Text style={styles.valorDato} adjustsFontSizeToFit numberOfLines={1}>
              {formatearPrecio(montoPendiente)}
            </Text>
          </View>
          <View style={styles.separador} />
          <View style={styles.dato}>
            <Text style={styles.nombreDato}>Entregado</Text>
            <Text style={[styles.valorDato, styles.valorSuave]} adjustsFontSizeToFit numberOfLines={1}>
              {formatearPrecio(montoEntregado)}
            </Text>
          </View>
        </Tarjeta>
      ) : null}

      {reservas.length > 0 ? (
        <Chips
          etiqueta="Filtrar reservas por estado"
          opciones={opcionesFiltro}
          seleccionada={filtro}
          onCambiar={setFiltro}
        />
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={visibles}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={cabecera}
        contentContainerStyle={styles.lista}
        // Se muestra cuando la lista está vacía
        ListEmptyComponent={
          reservas.length === 0 ? (
            <EstadoVacio
              titulo="No hay reservas todavía"
              detalle="Cuando reserves un producto en el Catálogo, aparecerá aquí."
            />
          ) : (
            <EstadoVacio titulo="No hay reservas con este estado" />
          )
        }
        renderItem={({ item }) => {
          const pendiente = item.estado === 'Pendiente';
          const confirmando = confirmandoId === item.id;
          const unidades = `${item.cantidad} ${item.cantidad === 1 ? 'unidad' : 'unidades'}`;
          return (
            <Tarjeta>
              {/* Nombre y detalle a la izquierda; total a la derecha */}
              <View style={styles.cabecera}>
                <View style={styles.info}>
                  <Text style={[styles.nombre, !pendiente && styles.nombreCerrada]} numberOfLines={2}>
                    {item.nombre}
                  </Text>
                  <Text style={styles.detalle}>
                    {unidades}
                    {item.fecha ? ` · ${formatearHora(item.fecha)}` : ''}
                  </Text>
                </View>
                <View style={styles.lado}>
                  <Text style={[styles.total, !pendiente && styles.totalCerrada]}>
                    {formatearPrecio(item.total)}
                  </Text>
                  <Etiqueta texto={item.estado} tono={TONO_ESTADO[item.estado] || 'neutro'} />
                </View>
              </View>

              {/* Solo las reservas pendientes se pueden entregar o cancelar.
                  Con && el bloque se dibuja únicamente si la condición es verdadera. */}
              {pendiente && !confirmando && (
                <View style={styles.acciones}>
                  {/* Acción principal: botón negro */}
                  <Boton
                    texto="Entregar"
                    onPress={() => onEntregar(item)}
                    compacto
                    style={styles.botonAccion}
                    accessibilityLabel={`Entregar ${item.nombre}`}
                  />
                  {/* Acción destructiva: rojo suave para no confundirla */}
                  <Boton
                    texto="Cancelar"
                    variante="peligro"
                    onPress={() => setConfirmandoId(item.id)}
                    compacto
                    style={styles.botonAccion}
                    accessibilityLabel={`Cancelar reserva de ${item.nombre}`}
                  />
                </View>
              )}

              {/* Confirmación en la misma tarjeta (Alert no funciona en web) */}
              {pendiente && confirmando && (
                <View style={styles.confirmacion} accessibilityLiveRegion="polite">
                  <Text style={styles.textoConfirmacion}>
                    ¿Cancelar la reserva? Se devolverán {unidades} al stock.
                  </Text>
                  <View style={styles.acciones}>
                    <Boton
                      texto="Sí, cancelar"
                      variante="peligro"
                      onPress={() => confirmarCancelacion(item)}
                      compacto
                      style={styles.botonAccion}
                    />
                    <Boton
                      texto="Volver"
                      variante="secundario"
                      onPress={() => setConfirmandoId(null)}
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
  resumen: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  dato: {
    flex: 1,
    paddingHorizontal: ESPACIO.sm,
    gap: ESPACIO.xs,
  },
  separador: {
    width: LINEA,
    backgroundColor: COLORES.borde,
    marginHorizontal: ESPACIO.md,
  },
  nombreDato: {
    ...TIPO.caption,
  },
  valorDato: {
    ...TIPO.numeroGrande,
  },
  valorSuave: {
    color: COLORES.textoSuave, // Lo ya entregado pesa menos que lo pendiente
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
  nombreCerrada: {
    color: COLORES.textoSuave, // Las reservas cerradas quedan en segundo plano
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
  totalCerrada: {
    color: COLORES.textoSuave,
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
