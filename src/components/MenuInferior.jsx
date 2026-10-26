/**
 * MenuInferior — Barra de navegación fija en la parte inferior.
 *
 * Props:
 * - pantallaActual: pantalla que se está mostrando (para resaltar su botón)
 * - cambiarPantalla: función que cambia de pantalla (es setPantallaActual de App.js)
 * - pendientes: cantidad de reservas pendientes (se muestra como número en "Reservas")
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORES, LINEA, RADIO } from '../theme';

// Opciones del menú: "clave" es el valor que se guarda en pantallaActual
// y "texto" es lo que ve el usuario.
const OPCIONES = [
  { clave: 'catalogo', texto: 'Catálogo' },
  { clave: 'reservas', texto: 'Reservas' },
  { clave: 'inventario', texto: 'Inventario' },
  { clave: 'sensores', texto: 'Sensores' },
  { clave: 'notificaciones', texto: 'Avisos' },
];

export default function MenuInferior({ pantallaActual, cambiarPantalla, pendientes = 0 }) {
  return (
    <View style={styles.barraMenu} accessibilityRole="tablist">
      {/* map recorre las opciones y crea un botón por cada una */}
      {OPCIONES.map((opcion) => {
        const activo = pantallaActual === opcion.clave;
        // Solo la pestaña Reservas lleva el contador de pendientes
        const contador = opcion.clave === 'reservas' && pendientes > 0 ? pendientes : 0;
        return (
          <Pressable
            key={opcion.clave} // React necesita una key única en cada elemento de una lista
            // flex: 1 reparte el ancho en partes iguales, así entran todas las opciones
            style={({ pressed }) => [styles.opcion, pressed && styles.opcionPresionada]}
            onPress={() => cambiarPantalla(opcion.clave)}
            // Información para lectores de pantalla
            accessibilityRole="tab"
            accessibilityState={{ selected: activo }}
            accessibilityLabel={
              contador ? `${opcion.texto}, ${contador} pendientes` : opcion.texto
            }
          >
            <View style={styles.filaTexto}>
              <Text
                style={[styles.texto, activo && styles.textoActivo]}
                numberOfLines={1} // Nunca ocupa dos líneas en celulares angostos
              >
                {opcion.texto}
              </Text>
              {/* Globo negro con el número de pendientes (99+ si son muchas) */}
              {contador ? (
                <View style={styles.globo}>
                  <Text style={styles.textoGlobo}>{contador > 99 ? '99+' : contador}</Text>
                </View>
              ) : null}
            </View>
            {/* Punto negro debajo de la opción activa */}
            <View style={[styles.punto, activo && styles.puntoActivo]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barraMenu: {
    flexDirection: 'row', // Botones en horizontal
    backgroundColor: COLORES.superficie,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
    paddingHorizontal: 4,
    paddingTop: 10,
    paddingBottom: 24, // Espacio para la barra de gestos del celular
  },
  opcion: {
    flex: 1, // Todas las opciones miden lo mismo
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48, // Área táctil cómoda para el dedo
  },
  opcionPresionada: {
    opacity: 0.6, // Respuesta visual al tocar
  },
  filaTexto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  texto: {
    flexShrink: 1, // Si el texto no entra, se recorta con "..."
    fontSize: 12, // 5 opciones: 12 px entra completo en celulares de 360 px
    fontWeight: '500',
    color: COLORES.textoSuave,
  },
  textoActivo: {
    color: COLORES.texto,
    fontWeight: '700',
  },
  punto: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 6,
  },
  puntoActivo: {
    backgroundColor: COLORES.primario,
  },
  globo: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: RADIO.pill,
    backgroundColor: COLORES.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoGlobo: {
    color: COLORES.sobrePrimario,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
