/**
 * CuentaScreen — Perfil de la cuenta, guardado en este dispositivo.
 *
 * Se abre desde la barra superior. El menú inferior sigue igual.
 *
 * Props:
 * - usuarioId: id de la cuenta en el servidor (texto); el perfil se guarda por cuenta
 * - nombreSesion: nombre para rellenar el perfil la primera vez
 */
import { ScrollView, StyleSheet } from 'react-native';

import FormularioPerfil from '../components/FormularioPerfil';
import Encabezado from '../components/ui/Encabezado';
import { CENTRADO, ESPACIO } from '../theme';

export default function CuentaScreen({ usuarioId, nombreSesion }) {
  return (
    <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
      <Encabezado titulo="Cuenta" subtitulo="Datos del perfil guardados en este dispositivo" />
      <FormularioPerfil usuarioId={usuarioId} nombreSesion={nombreSesion} />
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
