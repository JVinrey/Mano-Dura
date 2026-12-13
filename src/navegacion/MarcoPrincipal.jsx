/**
 * MarcoPrincipal — Lo que rodea a todas las pantallas: barra superior y menú.
 *
 * Props:
 * - opciones: pestañas del rol (ver MenuInferior)
 * - actual: pantalla abierta
 * - onIr: función (pantalla)
 * - onSalir: cierra la sesión
 * - banda: aviso fijo debajo de la barra superior (opcional)
 * - children: la pantalla
 *
 * Márgenes: la barra superior deja el alto de la barra de estado y el menú el de
 * la barra de navegación (useMargenes). Las pantallas no suman nada propio.
 *
 * Teclado: un solo ContenedorTeclado envuelve el contenido de todas las pantallas.
 * Queda entre la barra superior y el menú, así el relleno descuenta el menú.
 */
import { StyleSheet, Text, View } from 'react-native';

import ErrorBoundary from '../components/ErrorBoundary';
import MenuInferior from '../components/MenuInferior';
import Boton from '../components/ui/Boton';
import ContenedorTeclado from '../components/ui/ContenedorTeclado';
import useMargenes from '../estado/useMargenes';
import { COLORES, ESPACIO, LINEA } from '../theme';

export default function MarcoPrincipal({ opciones, actual, onIr, onSalir, banda = null, children }) {
  const { arriba } = useMargenes();
  return (
    <View style={styles.marco}>
      <View style={[styles.barraSuperior, { paddingTop: arriba }]}>
        <Text style={styles.marca} accessibilityRole="header">
          MANO PODEROSA
        </Text>
        <View style={styles.acciones}>
          <Boton
            texto="Cuenta"
            variante="fantasma"
            compacto
            onPress={() => onIr('cuenta')}
            accessibilityLabel="Abrir cuenta y perfil"
          />
          <Boton texto="Salir" variante="fantasma" compacto onPress={onSalir} accessibilityLabel="Cerrar sesión" />
        </View>
      </View>

      {banda}

      {/* Si una pantalla falla, el menú sigue funcionando. La key hace que el
          error de una pantalla no se quede pegado al abrir otra. */}
      <ContenedorTeclado>
        <ErrorBoundary key={actual}>{children}</ErrorBoundary>
      </ContenedorTeclado>

      <MenuInferior opciones={opciones} actual={actual} onCambiar={onIr} />
    </View>
  );
}

const styles = StyleSheet.create({
  marco: {
    flex: 1,
  },
  barraSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: ESPACIO.xs,
    paddingLeft: ESPACIO.xl,
    paddingRight: ESPACIO.md,
    borderBottomWidth: LINEA,
    borderBottomColor: COLORES.borde,
  },
  acciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.sm,
  },
  marca: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3, // Letras separadas: se lee como un logotipo
    color: COLORES.texto,
  },
});
