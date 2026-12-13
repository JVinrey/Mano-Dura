/**
 * ConteoSacudidas — Conteo de inventario con el acelerómetro.
 *
 * Uso en Mano Poderosa: al hacer el conteo de inventario, el empleado sacude
 * el celular por cada unidad que cuenta, sin tener que tocar la pantalla.
 * Al terminar, aplica el conteo al stock del producto elegido.
 * Se muestra dentro de Inventario, en el modo "Contar" (ya no es una pestaña).
 * No trae su propio scroll ni encabezado: los pone la pantalla que lo usa.
 *
 * Props:
 * - productos: lista de productos (para elegir a cuál aplicar el conteo)
 * - onAjustarStock: función (productoId, nuevoStock) que reemplaza el stock;
 *   devuelve una promesa con true si el servidor lo guardó
 *
 * Flujo: 1) pedir permiso  2) escuchar el sensor  3) detectar sacudidas  4) aplicar al stock.
 */
import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import Boton from './ui/Boton';
import BotonAjustes from './ui/BotonAjustes';
import Chips from './ui/Chips';
import Tarjeta from './ui/Tarjeta';
import { COLORES, ESPACIO, LINEA, TIPO } from '../theme';

// Si la fuerza total supera 1.8g lo tomamos como sacudida (en reposo vale ~1g por la gravedad)
const UMBRAL_SACUDIDA = 1.8;
// Tamaño del círculo del nivel y de la bolita que se mueve con la inclinación
const NIVEL = 132;
const BOLITA = 20;

export default function ConteoSacudidas({ productos = [], onAjustarStock }) {
  const [permiso, setPermiso] = useState(null); // null = todavía no se pidió
  const [bloqueado, setBloqueado] = useState(false); // Negado para siempre: solo en ajustes
  const [datos, setDatos] = useState({ x: 0, y: 0, z: 0 });
  const [unidades, setUnidades] = useState(0);
  const [recienSumado, setRecienSumado] = useState(false); // Para pintar de verde un instante
  const [productoId, setProductoId] = useState(null); // Producto al que se aplicará el conteo
  const [aplicado, setAplicado] = useState(''); // Mensaje después de actualizar el stock
  const [aplicando, setAplicando] = useState(false); // Esperando al servidor
  const ultimaSacudida = useRef(0); // useRef no vuelve a dibujar la pantalla al cambiar

  const pedirPermiso = async () => {
    const respuesta = await Accelerometer.requestPermissionsAsync();
    setPermiso(respuesta.granted);
    setBloqueado(!respuesta.granted && respuesta.canAskAgain === false);
  };

  // Solo escuchamos el sensor si hay permiso
  useEffect(() => {
    if (!permiso) return;

    let temporizador = null;
    Accelerometer.setUpdateInterval(100); // 10 lecturas por segundo
    const suscripcion = Accelerometer.addListener((medicion) => {
      setDatos(medicion);
      const fuerza = Math.sqrt(medicion.x ** 2 + medicion.y ** 2 + medicion.z ** 2);
      // Esperamos 1 segundo entre sacudidas para no contar la misma dos veces
      if (fuerza > UMBRAL_SACUDIDA && Date.now() - ultimaSacudida.current > 1000) {
        ultimaSacudida.current = Date.now();
        setUnidades((n) => n + 1);
        setAplicado('');
        setRecienSumado(true);
        clearTimeout(temporizador);
        temporizador = setTimeout(() => setRecienSumado(false), 600);
      }
    });

    // Al salir de la pantalla dejamos de escuchar el sensor (ahorra batería)
    return () => {
      suscripcion.remove();
      clearTimeout(temporizador);
    };
  }, [permiso]);

  // Posición de la bolita: la inclinación (-1g a 1g) se convierte en píxeles dentro del círculo
  const limitar = (v) => Math.max(-1, Math.min(1, v));
  const recorrido = (NIVEL - BOLITA) / 2;
  const bolitaX = limitar(-datos.x) * recorrido;
  const bolitaY = limitar(datos.y) * recorrido;

  const productoElegido = productos.find((p) => p.id === productoId);

  /**
   * Reemplaza el stock del producto elegido por las unidades contadas.
   */
  const aplicarConteo = async () => {
    if (!productoElegido || aplicando) return;
    setAplicando(true);
    const guardado = await onAjustarStock(productoElegido.id, unidades);
    setAplicando(false);
    if (!guardado) return; // El conteo no se pierde: el error aparece arriba y se puede reintentar
    setAplicado(`Stock de ${productoElegido.nombre} actualizado a ${unidades}`);
    setUnidades((n) => Math.max(0, n - unidades)); // Conserva lo que se contó mientras se guardaba
  };

  return (
    <View>
      {!permiso ? (
        // ---------- Sin permiso todavía ----------
        <Tarjeta style={styles.tarjeta}>
          <Text style={styles.caption}>Permiso de movimiento</Text>
          <Text style={[styles.detalle, styles.separado]}>
            La app necesita leer el acelerómetro para detectar cuando sacudes el celular.
          </Text>
          {permiso === false && (
            <Text style={styles.error}>Permiso denegado. Actívalo en los ajustes del celular.</Text>
          )}
          {bloqueado ? (
            <BotonAjustes style={styles.separado} />
          ) : (
            <Boton texto="Permitir acceso" onPress={pedirPermiso} />
          )}
        </Tarjeta>
      ) : (
        <>
          {/* ---------- Contador de unidades ---------- */}
          <Tarjeta style={[styles.tarjeta, styles.centrado, recienSumado && styles.tarjetaExito]}>
            <Text style={styles.caption}>Unidades contadas</Text>
            <Text style={[styles.contador, recienSumado && styles.contadorExito]} accessibilityLiveRegion="polite">
              {unidades}
            </Text>
            <Text style={styles.detalle}>Sacude el celular para sumar 1</Text>

            {/* Corrección manual por si una sacudida se contó de más */}
            <View style={styles.filaBotones}>
              <Boton
                texto="−1"
                variante="secundario"
                onPress={() => setUnidades((n) => Math.max(0, n - 1))}
                disabled={unidades === 0}
                compacto
                style={styles.botonFila}
                accessibilityLabel="Restar 1 unidad al conteo"
              />
              <Boton
                texto="Reiniciar"
                variante="secundario"
                onPress={() => setUnidades(0)}
                disabled={unidades === 0}
                compacto
                style={styles.botonFila}
                accessibilityLabel="Reiniciar conteo"
              />
            </View>
          </Tarjeta>

          {/* ---------- Aplicar el conteo al inventario ---------- */}
          <Tarjeta style={styles.tarjeta}>
            <Text style={styles.caption}>Aplicar al inventario</Text>
            <Text style={[styles.detalle, styles.separado]}>
              Elige el producto que contaste. Su stock se reemplazará por el conteo.
            </Text>

            {productos.length === 0 ? (
              <Text style={[styles.detalle, styles.separado]}>No hay productos en el inventario.</Text>
            ) : (
              <Chips
                etiqueta="Producto a actualizar"
                opciones={productos.map((p) => ({ clave: p.id, texto: p.nombre }))}
                seleccionada={productoId}
                onCambiar={(id) => {
                  setProductoId(id);
                  setAplicado('');
                }}
              />
            )}

            {/* Comparación antes / después en números grandes */}
            {productoElegido ? (
              <View
                style={styles.comparacion}
                accessible
                accessibilityLabel={`Stock actual ${productoElegido.stock}, contado ${unidades}`}
              >
                <View style={styles.dato}>
                  <Text style={styles.caption}>Actual</Text>
                  <Text style={[styles.numero, styles.numeroSuave]}>{productoElegido.stock}</Text>
                </View>
                <Text style={styles.flecha}>→</Text>
                <View style={styles.dato}>
                  <Text style={styles.caption}>Contado</Text>
                  <Text style={styles.numero}>{unidades}</Text>
                </View>
              </View>
            ) : null}

            {aplicado ? (
              <Text style={styles.exito} accessibilityLiveRegion="polite">
                {aplicado}
              </Text>
            ) : null}

            <Boton texto="Actualizar stock" onPress={aplicarConteo} disabled={!productoElegido} cargando={aplicando} />
          </Tarjeta>

          {/* ---------- Lectura en vivo ---------- */}
          <Tarjeta style={[styles.tarjeta, styles.centrado]}>
            <Text style={[styles.caption, styles.separado]}>Lectura en vivo</Text>
            <View style={styles.nivel} accessible={false}>
              <View style={styles.cruzH} />
              <View style={styles.cruzV} />
              <View style={[styles.bolita, { transform: [{ translateX: bolitaX }, { translateY: bolitaY }] }]} />
            </View>

            {/* Tres columnas simples: eje arriba, valor abajo */}
            <View style={styles.filaEjes}>
              {['x', 'y', 'z'].map((eje) => (
                <View key={eje} style={styles.eje}>
                  <Text style={styles.caption}>{eje}</Text>
                  <Text style={styles.valorEje}>{datos[eje].toFixed(2)}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.nota}>Valores en g (1 g = 9,81 m/s²)</Text>
          </Tarjeta>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { padding: ESPACIO.xl },
  tarjetaExito: { backgroundColor: COLORES.exitoFondo, borderColor: COLORES.exitoFondo },
  centrado: { alignItems: 'center' },
  caption: { ...TIPO.caption },
  detalle: { ...TIPO.detalle, fontSize: 14, marginTop: ESPACIO.xs },
  separado: { marginBottom: ESPACIO.lg },
  error: { color: COLORES.peligro, marginBottom: ESPACIO.lg },
  exito: { color: COLORES.exito, fontWeight: '600', marginBottom: ESPACIO.lg },
  // Número enorme y fino: es lo más importante de la tarjeta
  contador: {
    fontSize: 96,
    fontWeight: '200',
    letterSpacing: -2,
    color: COLORES.texto,
    fontVariant: ['tabular-nums'],
  },
  contadorExito: { color: COLORES.exito },
  filaBotones: { flexDirection: 'row', gap: ESPACIO.sm, marginTop: ESPACIO.xl, alignSelf: 'stretch' },
  botonFila: { flex: 1 },
  comparacion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.lg,
    marginBottom: ESPACIO.lg,
  },
  dato: { flex: 1, gap: ESPACIO.xs },
  numero: { ...TIPO.numeroGrande },
  numeroSuave: { color: COLORES.textoSuave },
  flecha: { fontSize: 22, color: COLORES.textoTenue },
  nivel: {
    width: NIVEL,
    height: NIVEL,
    borderRadius: NIVEL / 2,
    borderWidth: LINEA,
    borderColor: COLORES.textoTenue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ESPACIO.xl,
  },
  cruzH: { position: 'absolute', width: NIVEL, height: LINEA, backgroundColor: COLORES.borde },
  cruzV: { position: 'absolute', width: LINEA, height: NIVEL, backgroundColor: COLORES.borde },
  bolita: { width: BOLITA, height: BOLITA, borderRadius: BOLITA / 2, backgroundColor: COLORES.primario },
  filaEjes: { flexDirection: 'row', alignSelf: 'stretch' },
  eje: { flex: 1, alignItems: 'center', gap: ESPACIO.xs },
  valorEje: { ...TIPO.cuerpoFuerte, fontSize: 17, fontVariant: ['tabular-nums'] },
  nota: { ...TIPO.detalle, fontSize: 12, marginTop: ESPACIO.lg },
});
