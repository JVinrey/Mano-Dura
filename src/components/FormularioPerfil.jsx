/**
 * FormularioPerfil — Datos personales guardados en la base local.
 *
 * Nombre, correo, teléfono, dirección, cédula y una foto de la cámara o de
 * la galería. Los errores se muestran en el formulario (también en web).
 */
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { guardarPerfil, obtenerPerfil } from '../services/baseDatos';
import { ErrorNegocio } from '../services/errores';
import { COLORES, ESPACIO, TIPO } from '../theme';
import Boton from './ui/Boton';
import CampoTexto from './ui/CampoTexto';
import Miniatura from './ui/Miniatura';
import Tarjeta from './ui/Tarjeta';

const SIN_ERRORES = { nombre: '', correo: '', telefono: '', direccion: '', cedula: '' };

export default function FormularioPerfil({ usuarioId, nombreSesion = '' }) {
  const [nombre, setNombre] = useState(nombreSesion);
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [cedula, setCedula] = useState('');
  const [imagen, setImagen] = useState(null);
  const [errores, setErrores] = useState(SIN_ERRORES);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    obtenerPerfil(usuarioId)
      .then((perfil) => {
        if (!vigente || !perfil) return;
        setNombre(perfil.nombre);
        setCorreo(perfil.correo);
        setTelefono(perfil.telefono);
        setDireccion(perfil.direccion);
        setCedula(perfil.cedula);
        setImagen(perfil.imagen);
      })
      .catch(() => {
        if (vigente) setError('No se pudo leer el perfil guardado');
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  const cambiar = (campo, setter) => (valor) => {
    setter(valor);
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
    setExito('');
  };

  const elegirImagen = async (origen) => {
    setError('');
    if (origen === 'camara' && Platform.OS === 'web') {
      setError('La cámara no está disponible en el navegador. Elige una imagen de tu equipo.');
      return;
    }
    try {
      const permiso =
        origen === 'camara'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) {
        setError(origen === 'camara' ? 'Debes permitir el acceso a la cámara' : 'Debes permitir el acceso a la galería');
        return;
      }
      const resultado =
        origen === 'camara'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.5,
            });
      if (!resultado.canceled && resultado.assets?.length) {
        setImagen(resultado.assets[0].uri);
        setExito('');
      }
    } catch (e) {
      console.log('Error al elegir la imagen del perfil:', e);
      setError(origen === 'camara' ? 'No se pudo tomar la foto' : 'No se pudo seleccionar la imagen');
    }
  };

  const validar = () => {
    const nuevos = { ...SIN_ERRORES };
    if (!nombre.trim()) nuevos.nombre = 'Escribe el nombre';
    if (!correo.trim() || !correo.includes('@')) nuevos.correo = 'Escribe un correo válido';
    if (telefono.trim() && !/^[0-9+\s()-]{7,20}$/.test(telefono.trim())) {
      nuevos.telefono = 'Revisa el teléfono';
    }
    return nuevos;
  };

  const guardar = async () => {
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.values(nuevos).some((mensaje) => mensaje)) return;

    setGuardando(true);
    setError('');
    setExito('');
    try {
      await guardarPerfil({
        usuarioId,
        nombre,
        correo,
        telefono,
        direccion,
        cedula,
        imagen,
      });
      setExito('Perfil guardado en este dispositivo');
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No se pudo guardar el perfil');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Tarjeta>
      <Text style={styles.titulo}>Perfil</Text>
      <Text style={styles.detalle}>
        {Platform.OS === 'web'
          ? 'En el navegador estos datos se pierden al recargar la página.'
          : 'Se guardan en la base local, aparte del inventario y las solicitudes.'}
      </Text>

      <View style={styles.foto}>
        <Miniatura imagen={imagen} nombre={nombre || 'Perfil'} tamano={88} />
        <View style={styles.botonesFoto}>
          <Boton texto="Tomar foto" variante="secundario" compacto onPress={() => elegirImagen('camara')} />
          <Boton texto="Galería" variante="secundario" compacto onPress={() => elegirImagen('galeria')} />
          {imagen ? <Boton texto="Quitar" variante="fantasma" compacto onPress={() => setImagen(null)} /> : null}
        </View>
      </View>

      <CampoTexto etiqueta="Nombre" value={nombre} onChangeText={cambiar('nombre', setNombre)} error={errores.nombre} />
      <CampoTexto
        etiqueta="Correo"
        value={correo}
        onChangeText={cambiar('correo', setCorreo)}
        error={errores.correo}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      <CampoTexto
        etiqueta="Teléfono"
        value={telefono}
        onChangeText={cambiar('telefono', setTelefono)}
        error={errores.telefono}
        keyboardType="phone-pad"
      />
      <CampoTexto etiqueta="Dirección" value={direccion} onChangeText={cambiar('direccion', setDireccion)} />
      <CampoTexto etiqueta="Cédula" value={cedula} onChangeText={cambiar('cedula', setCedula)} keyboardType="number-pad" />

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {exito ? (
        <Text style={styles.exito} accessibilityLiveRegion="polite">
          {exito}
        </Text>
      ) : null}
      <Boton texto="Guardar perfil" onPress={guardar} cargando={guardando || cargando} />
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  titulo: {
    ...TIPO.cuerpoFuerte,
    fontSize: 18,
    marginBottom: ESPACIO.xs,
  },
  detalle: {
    ...TIPO.detalle,
    lineHeight: 20,
    marginBottom: ESPACIO.lg,
  },
  foto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.lg,
    marginBottom: ESPACIO.xl,
  },
  botonesFoto: {
    flex: 1,
    gap: ESPACIO.sm,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 14,
    marginBottom: ESPACIO.md,
  },
  exito: {
    color: COLORES.exito,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: ESPACIO.md,
  },
});
