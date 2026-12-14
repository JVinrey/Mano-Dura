/**
 * CuentaScreen — Perfil de la cuenta (guardado en este dispositivo) y contraseña.
 *
 * Se abre desde la barra superior. El menú inferior sigue igual.
 *
 * Props:
 * - usuarioId: id de la cuenta en el servidor (texto); el perfil se guarda por cuenta
 * - nombreSesion: nombre para rellenar el perfil la primera vez
 * - sinConexion: la contraseña se cambia en el servidor; avisa si no hay conexión
 */
import { ScrollView, StyleSheet } from 'react-native';

import FormularioClave from '../components/FormularioClave';
import FormularioPerfil from '../components/FormularioPerfil';
import Encabezado from '../components/ui/Encabezado';
import { CENTRADO, ESPACIO } from '../theme';

export default function CuentaScreen({ usuarioId, nombreSesion, sinConexion = false }) {
  return (
    <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
      <Encabezado titulo="Cuenta" subtitulo="Tu perfil y tu contraseña" />
      <FormularioPerfil usuarioId={usuarioId} nombreSesion={nombreSesion} />
      <FormularioClave sinConexion={sinConexion} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: {
    ...CENTRADO,
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
    paddingBottom: ESPACIO.xxl,
  },
});
