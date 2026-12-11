/**
 * CuentaScreen — Perfil local y prueba de token, sin una pestaña extra.
 *
 * Se abre desde la barra superior. El menú inferior sigue igual.
 *
 * Props:
 * - usuarioId: id de la cuenta en el servidor (texto); el perfil se guarda por cuenta
 * - nombreSesion: nombre para rellenar el perfil la primera vez
 */
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import FormularioPerfil from '../components/FormularioPerfil';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import { ESPACIO } from '../theme';
import AutenticacionToken from './AutenticacionToken';

const SECCIONES = [
  { clave: 'perfil', texto: 'Perfil' },
  { clave: 'token', texto: 'Token' },
];

export default function CuentaScreen({ usuarioId, nombreSesion }) {
  const [seccion, setSeccion] = useState('perfil');

  return (
    <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
      <Encabezado
        titulo="Cuenta"
        subtitulo={
          seccion === 'token'
            ? 'Práctica de autenticación con Bearer token'
            : 'Datos del perfil guardados en este dispositivo'
        }
      />
      <Chips etiqueta="Sección de cuenta" opciones={SECCIONES} seleccionada={seccion} onCambiar={setSeccion} />
      {seccion === 'token' ? (
        <AutenticacionToken />
      ) : (
        <FormularioPerfil usuarioId={usuarioId} nombreSesion={nombreSesion} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: {
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
    paddingBottom: ESPACIO.xxl,
  },
});
