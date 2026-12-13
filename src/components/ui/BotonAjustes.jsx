/**
 * BotonAjustes — "Abrir ajustes" para un permiso que el sistema ya no vuelve a pedir.
 *
 * Cuando la persona negó un permiso para siempre, la app no puede preguntarlo otra
 * vez: solo se cambia en los ajustes del celular. En web no se dibuja (cada navegador
 * tiene su propio lugar para los permisos del sitio).
 *
 * Props: style.
 */
import { Linking, Platform } from 'react-native';

import Boton from './Boton';

const abrir = () => Linking.openSettings().catch((e) => console.log('No se pudieron abrir los ajustes:', e));

export default function BotonAjustes({ style }) {
  if (Platform.OS === 'web') return null;
  return <Boton texto="Abrir ajustes" variante="secundario" compacto onPress={abrir} style={style} />;
}
