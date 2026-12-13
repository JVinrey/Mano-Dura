/**
 * MenuInferior — Barra de navegación fija en la parte inferior.
 *
 * Es genérica: no sabe nada de roles. Cada navegador decide qué opciones mostrar.
 *
 * Props:
 * - opciones: lista de { clave, texto, icono, contador? }
 *     · clave: nombre de la pantalla que abre
 *     · texto: lo que ve el usuario
 *     · icono: nombre base de Ionicons (se usa "icono-outline" cuando no está activa)
 *     · contador: número en un globo sobre el icono (no se dibuja si es 0 o no existe)
 * - actual: clave de la opción activa (para resaltarla)
 * - onCambiar: función que recibe la clave de la opción tocada
 */
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import useMargenes from '../estado/useMargenes';
import { COLORES, LINEA, MENU_MAXIMO_NORMAL, RADIO, TIPO } from '../theme';

export default function MenuInferior({ opciones, actual, onCambiar }) {
  // Con más de 5 pestañas el texto y el icono se achican para que entren en ~360 dp
  const compacto = opciones.length > MENU_MAXIMO_NORMAL;
  // Debajo de las pestañas: el alto de la barra de gestos o de los botones del sistema
  const { abajo } = useMargenes();
  return (
    <View style={[styles.barraMenu, { paddingBottom: abajo }]} accessibilityRole="tablist">
      {/* map recorre las opciones y crea un botón por cada una */}
      {opciones.map((opcion) => {
        const activo = actual === opcion.clave;
        const contador = opcion.contador > 0 ? opcion.contador : 0;
        return (
          <Pressable
            key={opcion.clave} // React necesita una key única en cada elemento de una lista
            // flex: 1 reparte el ancho en partes iguales, así entran todas las opciones
            style={({ pressed }) => [styles.opcion, pressed && styles.opcionPresionada]}
            onPress={() => onCambiar(opcion.clave)}
            // Información para lectores de pantalla
            accessibilityRole="tab"
            accessibilityState={{ selected: activo }}
            accessibilityLabel={contador ? `${opcion.texto}, ${contador}` : opcion.texto}
          >
            <View style={[styles.zonaIcono, compacto && styles.zonaIconoCompacta]}>
              <Ionicons
                name={activo ? opcion.icono : `${opcion.icono}-outline`}
                size={compacto ? 20 : 22}
                color={activo ? COLORES.texto : COLORES.textoSuave}
              />
              {/* Globo negro en la esquina del icono (99+ si son muchas) */}
              {contador ? (
                <View style={styles.globo}>
                  <Text style={styles.textoGlobo}>{contador > 99 ? '99+' : contador}</Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[styles.texto, compacto && styles.textoCompacto, activo && styles.textoActivo]}
              numberOfLines={1} // Nunca ocupa dos líneas en celulares angostos
              adjustsFontSizeToFit // Si aun así no entra, achica un poco la letra (Android/iOS)
              minimumFontScale={0.85}
            >
              {opcion.texto}
            </Text>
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
    paddingHorizontal: 2,
    paddingTop: 10,
  },
  opcion: {
    flex: 1, // Todas las opciones miden lo mismo
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 48, // Área táctil cómoda para el dedo
  },
  opcionPresionada: {
    opacity: 0.6, // Respuesta visual al tocar
  },
  zonaIcono: {
    // El globo se posiciona respecto de esta zona
    paddingHorizontal: 6,
  },
  zonaIconoCompacta: {
    paddingHorizontal: 4,
  },
  texto: {
    ...TIPO.menu,
    maxWidth: '100%',
  },
  textoCompacto: {
    ...TIPO.menuCompacto,
  },
  textoActivo: {
    color: COLORES.texto,
    fontWeight: '700',
  },
  globo: {
    position: 'absolute',
    top: -6,
    right: -8,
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
