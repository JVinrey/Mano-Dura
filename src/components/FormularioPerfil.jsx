/**
 * FormularioPerfil — Datos personales guardados en la base local.
 *
 * Nombre, correo, teléfono, dirección, cédula y una foto de la cámara o de
 * la galería. Los errores se muestran en el formulario (también en web).
 */
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import useFoto from '../estado/useFoto';
import { useCuidarCambios } from '../navegacion/salidaCuidada';
import { guardarPerfil, obtenerPerfil } from '../services/baseDatos';
import { ErrorNegocio } from '../services/errores';
import { COLORES, ESPACIO, TIPO } from '../theme';
import Boton from './ui/Boton';
import BotonAjustes from './ui/BotonAjustes';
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
  const { foto: imagen, error: errorFoto, fijar: setImagen, ...camara } = useFoto(null, `perfil:${usuarioId}`);
  const [errores, setErrores] = useState(SIN_ERRORES);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  // Lo último leído o guardado: lo distinto a esto se perdería al salir
  const [guardado, setGuardado] = useState(null);
  const actual = { nombre, correo, telefono, direccion, cedula, imagen };
  const base = guardado ?? { nombre: nombreSesion };
  useCuidarCambios(() => !cargando && Object.keys(actual).some((campo) => (actual[campo] ?? '') !== (base[campo] ?? '')));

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
        setGuardado(perfil);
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
  }, [usuarioId, setImagen]);

  const cambiar = (campo, setter) => (valor) => {
    setter(valor);
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
    setExito('');
  };

  const tomarFoto = () => {
    setError('');
    setExito('');
    if (Platform.OS === 'web') setError('La cámara no está disponible en el navegador. Elige una imagen de tu equipo.');
    else camara.tomar();
  };

  const elegirFoto = () => {
    setError('');
    setExito('');
    camara.elegir();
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
      setGuardado(actual);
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
          <Boton texto="Tomar foto" variante="secundario" compacto onPress={tomarFoto} />
          <Boton texto="Galería" variante="secundario" compacto onPress={elegirFoto} />
          {imagen ? <Boton texto="Quitar" variante="fantasma" compacto onPress={camara.quitar} /> : null}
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

      {error || errorFoto ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error || errorFoto}
        </Text>
      ) : null}
      {!error && errorFoto && camara.bloqueado ? <BotonAjustes style={styles.ajustes} /> : null}
      {camara.aviso && !exito ? (
        <Text style={styles.exito} accessibilityLiveRegion="polite">
          {camara.aviso}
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
  ajustes: {
    alignSelf: 'flex-start',
    marginBottom: ESPACIO.md,
  },
  exito: {
    color: COLORES.exito,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: ESPACIO.md,
  },
});
