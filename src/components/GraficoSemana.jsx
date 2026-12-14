/**
 * GraficoSemana — Barras de los últimos 7 días (vendido o pedidos), dibujadas con Views.
 *
 * Sin librería de gráficos: cada día es una columna que se puede tocar. El día
 * elegido (hoy, al abrir) muestra sus números debajo; los demás solo la barra, para
 * que a 320 px no se encimen los textos.
 *
 * Accesibilidad: cada columna es un botón con el día completo ("miércoles 10/12:
 * 5 pedidos, 3 entregados, $45.20 vendido") y el total lleva un resumen de la
 * semana para lectores de pantalla.
 *
 * Props:
 * - datos: { dias: [{ fecha, pedidos, entregados, ventas }], totales } | null
 * - estado: 'cargando' | 'listo' | 'error'
 * - error: texto del último fallo ('' = ninguno)
 * - sinConexion: el fallo fue por la red
 * - cargando: hay una lectura en curso (con datos viejos en pantalla)
 * - onReintentar
 */
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import { fechaLocal } from '../utils/vencimiento';
import Boton from './ui/Boton';
import Chips from './ui/Chips';
import Tarjeta from './ui/Tarjeta';

const ALTO_BARRAS = 112;
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const MEDIDAS = [
  // "Vendido": total de lo entregado, también fiado o con pago parcial (no es lo cobrado)
  { clave: 'ventas', texto: 'Vendido' },
  { clave: 'pedidos', texto: 'Pedidos' },
];

// "2026-12-10" -> { corto: 'mié', largo: 'miércoles', diaMes: '10/12' } (sin pasar por UTC)
function nombreDelDia(fecha) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const semana = new Date(anio, mes - 1, dia).getDay();
  return { corto: DIAS_CORTOS[semana], largo: DIAS_LARGOS[semana], diaMes: `${dia}/${mes}` };
}

const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const textoDia = (d) =>
  `${plural(d.pedidos, 'pedido', 'pedidos')}, ${plural(d.entregados, 'entregado', 'entregados')}, ${formatearPrecio(d.ventas)} vendido`;

export default function GraficoSemana({ datos, estado, error = '', sinConexion = false, cargando = false, onReintentar }) {
  const [medida, setMedida] = useState('ventas');
  const [elegida, setElegida] = useState(null); // fecha tocada (null = la última)

  if (estado !== 'listo' || !datos) {
    return (
      <Tarjeta style={styles.vacio}>
        <Text style={styles.titulo}>Últimos 7 días</Text>
        {estado === 'cargando' ? (
          <View style={styles.fila} accessibilityLiveRegion="polite">
            <ActivityIndicator color={COLORES.textoSuave} />
            <Text style={styles.detalle}>Cargando estadísticas…</Text>
          </View>
        ) : (
          <>
            <Text style={styles.detalle} accessibilityLiveRegion="polite">
              {sinConexion ? 'Sin conexión: el gráfico se actualiza cuando vuelva la red.' : error}
            </Text>
            <Boton
              texto="Reintentar"
              variante="secundario"
              compacto
              onPress={onReintentar}
              style={styles.alInicio}
              accessibilityLabel="Reintentar cargar las estadísticas"
            />
          </>
        )}
      </Tarjeta>
    );
  }

  const { dias, totales } = datos;
  const hoy = fechaLocal();
  const valor = (d) => d[medida];
  const maximo = Math.max(0, ...dias.map(valor));
  const seleccionado = dias.find((d) => d.fecha === elegida) || dias[dias.length - 1];
  const sinMovimiento = totales.pedidos === 0 && totales.entregados === 0 && totales.ventas === 0;
  const mejor = dias.reduce((a, d) => (d.ventas > (a?.ventas ?? 0) ? d : a), null);
  const resumen =
    `Últimos 7 días: ${textoDia(totales)}.` +
    (mejor ? ` Día en que más se vendió: ${nombreDelDia(mejor.fecha).largo} ${nombreDelDia(mejor.fecha).diaMes}, ${formatearPrecio(mejor.ventas)}.` : '');

  return (
    <Tarjeta>
      <Text style={styles.titulo} accessibilityRole="header">
        Últimos 7 días
      </Text>
      <Text style={styles.total} accessibilityLabel={resumen}>
        {formatearPrecio(totales.ventas)} vendido · {plural(totales.pedidos, 'pedido', 'pedidos')} ·{' '}
        {plural(totales.entregados, 'entregado', 'entregados')}
      </Text>

      <Chips etiqueta="Qué muestra el gráfico" opciones={MEDIDAS} seleccionada={medida} onCambiar={setMedida} />

      {/* Columnas: la barra crece desde abajo; el día elegido va en negro y los demás en gris */}
      <View style={styles.barras}>
        {dias.map((d) => {
          const nombre = nombreDelDia(d.fecha);
          const esHoy = d.fecha === hoy;
          const activo = d.fecha === seleccionado?.fecha;
          const alto = maximo > 0 ? Math.max(valor(d) > 0 ? 4 : 0, Math.round((valor(d) / maximo) * ALTO_BARRAS)) : 0;
          return (
            <Pressable
              key={d.fecha}
              style={styles.columna}
              onPress={() => setElegida(d.fecha)}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={`${esHoy ? 'Hoy, ' : ''}${nombre.largo} ${nombre.diaMes}: ${textoDia(d)}`}
            >
              <View style={styles.pista}>
                <View style={[styles.barra, activo && styles.barraActiva, { height: alto }]} />
              </View>
              <Text style={[styles.dia, activo && styles.diaActivo]} numberOfLines={1}>
                {esHoy ? 'hoy' : nombre.corto}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {seleccionado ? (
        <Text style={styles.detalleDia} accessibilityLiveRegion="polite">
          <Text style={styles.fuerte}>
            {mayuscula(nombreDelDia(seleccionado.fecha).largo)} {nombreDelDia(seleccionado.fecha).diaMes}:
          </Text>{' '}
          {textoDia(seleccionado)}
        </Text>
      ) : null}
      {sinMovimiento ? <Text style={styles.detalle}>Sin pedidos ni nada vendido en estos días.</Text> : null}
      {error ? (
        <View style={styles.fila}>
          <Text style={[styles.detalle, styles.flexible]}>
            {sinConexion ? 'Sin conexión: se ven los últimos datos leídos.' : `No se pudo actualizar: ${error}`}
          </Text>
          <Boton
            texto="Reintentar"
            variante="fantasma"
            compacto
            onPress={onReintentar}
            cargando={cargando}
            accessibilityLabel="Reintentar cargar las estadísticas"
          />
        </View>
      ) : null}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  vacio: {
    gap: ESPACIO.sm,
  },
  titulo: {
    ...TIPO.caption,
    marginBottom: ESPACIO.xs,
  },
  total: {
    ...TIPO.precio,
    marginBottom: ESPACIO.md,
  },
  barras: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2, // Separación entre barras vecinas
    borderBottomWidth: LINEA,
    borderBottomColor: COLORES.borde,
    paddingBottom: ESPACIO.xs,
  },
  columna: {
    flex: 1,
    alignItems: 'center',
    minHeight: 44,
  },
  pista: {
    height: ALTO_BARRAS,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barra: {
    width: '70%',
    maxWidth: 28,
    backgroundColor: COLORES.textoTenue,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  barraActiva: {
    backgroundColor: COLORES.primario,
  },
  dia: {
    ...TIPO.detalle,
    fontSize: 12,
    marginTop: ESPACIO.xs,
  },
  diaActivo: {
    color: COLORES.texto,
    fontWeight: '700',
  },
  detalleDia: {
    ...TIPO.cuerpo,
    marginTop: ESPACIO.md,
  },
  fuerte: {
    fontWeight: '600',
  },
  detalle: {
    ...TIPO.detalle,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.sm,
    marginTop: ESPACIO.sm,
  },
  flexible: {
    flex: 1,
  },
  alInicio: {
    alignSelf: 'flex-start',
  },
});
