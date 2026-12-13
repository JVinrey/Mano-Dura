/**
 * ContenedorTeclado — Deja lugar para el teclado en las pantallas con campos.
 *
 * Android dibuja la app de borde a borde y, desde entonces, la ventana ya no se
 * achica sola al abrir el teclado: lo que estaba abajo queda tapado. Este
 * contenedor agrega abajo un relleno igual a la parte de él que el teclado tapa;
 * el ScrollView de adentro se achica y Android lleva el campo enfocado a la vista.
 *
 * - behavior "padding" en Android y en iOS (es lo que recomienda Expo).
 * - Se usa UNA vez por ventana: MarcoPrincipal lo pone alrededor de todas las
 *   pantallas, y lo usan también el login y el escáner (un Modal es otra ventana).
 *   Dos anidados sumarían el teclado dos veces.
 * - Debe quedar en la parte de arriba de la pantalla (su posición se mide respecto
 *   de quien lo contiene). Como envuelve solo el contenido, la parte que tapa el
 *   teclado ya descuenta el menú inferior.
 * - No combinarlo con android.softwareKeyboardLayoutMode "pan": la ventana se
 *   movería y además se agregaría el relleno.
 * - Al cerrar el teclado el relleno vuelve a 0. En web no hace nada.
 */
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

export default function ContenedorTeclado({ style, children }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.lleno, style]} testID="contenedor-teclado">
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  lleno: {
    flex: 1,
  },
});
