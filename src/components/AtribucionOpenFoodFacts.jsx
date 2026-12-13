/**
 * AtribucionOpenFoodFacts — Crédito que exigen las licencias de Open Food Facts:
 * ODbL para los datos y CC BY-SA para las fotos.
 *
 * Props:
 * - codigo: si viene, es el crédito de ese producto y enlaza a su ficha. Sin él es el
 *   crédito general para las listas, donde algunas fotos pueden venir de allí.
 */
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { ESPACIO, TIPO } from '../theme';

const SITIO = 'https://world.openfoodfacts.org';
const ODBL = 'https://opendatacommons.org/licenses/odbl/1-0/';
const CC_BY_SA = 'https://creativecommons.org/licenses/by-sa/3.0/deed.es';

function Enlace({ texto, url, descripcion }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.enlace, pressed && styles.presionado]}
      onPress={() => Linking.openURL(url).catch((e) => console.log('No se pudo abrir el enlace:', e))}
      accessibilityRole="link"
      accessibilityLabel={descripcion}
    >
      <Text style={styles.textoEnlace}>{texto}</Text>
    </Pressable>
  );
}

export default function AtribucionOpenFoodFacts({ codigo }) {
  return (
    <View style={styles.contenedor}>
      <Text style={styles.texto}>
        {codigo
          ? 'Datos y foto de los colaboradores de Open Food Facts.'
          : 'Algunos nombres y fotos son de los colaboradores de Open Food Facts.'}
      </Text>
      <View style={styles.enlaces}>
        <Enlace
          texto="Open Food Facts"
          url={codigo ? `${SITIO}/product/${codigo}` : SITIO}
          descripcion={codigo ? 'Ver este producto en Open Food Facts' : 'Abrir Open Food Facts'}
        />
        <Enlace texto="Datos: ODbL" url={ODBL} descripcion="Ver la licencia ODbL de los datos" />
        <Enlace texto="Fotos: CC BY-SA" url={CC_BY_SA} descripcion="Ver la licencia CC BY-SA de las fotos" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    marginTop: ESPACIO.md,
  },
  texto: {
    ...TIPO.detalle,
    fontSize: 12,
  },
  enlaces: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: ESPACIO.lg,
  },
  enlace: {
    minHeight: 44,
    justifyContent: 'center',
  },
  presionado: {
    opacity: 0.6,
  },
  textoEnlace: {
    ...TIPO.detalle,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});
