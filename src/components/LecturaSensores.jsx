/**
 * LecturaSensores — Lectura cruda de GPS y acelerómetro.
 *
 * No cuenta inventario: muestra latitud, longitud, precisión y los ejes X/Y/Z.
 * La suscripción del acelerómetro se cancela al desmontar o al salir de la pestaña.
 */
import * as Location from 'expo-location';
import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';

import { COLORES, ESPACIO, TIPO } from '../theme';
import Boton from './ui/Boton';
import BotonAjustes from './ui/BotonAjustes';
import Tarjeta from './ui/Tarjeta';

export default function LecturaSensores({ activo = true }) {
  const [ubicacion, setUbicacion] = useState(null);
  const [consultandoUbicacion, setConsultandoUbicacion] = useState(false);
  const [aceleracion, setAceleracion] = useState(null);
  const [leyendo, setLeyendo] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [error, setError] = useState('');
  const [bloqueado, setBloqueado] = useState(false); // Permiso negado para siempre
  const suscripcion = useRef(null);
  const vigente = useRef(activo);

  useEffect(() => {
    vigente.current = activo;
    if (!activo && suscripcion.current) {
      suscripcion.current.remove();
      suscripcion.current = null;
      setLeyendo(false);
    }
    return () => {
      vigente.current = false;
      suscripcion.current?.remove();
      suscripcion.current = null;
    };
  }, [activo]);

  const obtenerUbicacion = async () => {
    setError('');
    setBloqueado(false);
    setConsultandoUbicacion(true);
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (!vigente.current) return;
      if (permiso.status !== 'granted') {
        const paraSiempre = permiso.canAskAgain === false;
        setBloqueado(paraSiempre);
        setError(
          paraSiempre
            ? 'El permiso de ubicación está bloqueado. Actívalo en los ajustes del celular'
            : 'Autoriza el acceso a tu ubicación para continuar'
        );
        return;
      }
      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (!vigente.current) return;
      setUbicacion({
        latitud: posicion.coords.latitude,
        longitud: posicion.coords.longitude,
        precision: posicion.coords.accuracy,
      });
    } catch (e) {
      console.log('Error al leer la ubicación:', e);
      setError(
        Platform.OS === 'web'
          ? 'El navegador no entregó la ubicación. Revisa el permiso del sitio.'
          : 'No se pudo obtener la ubicación actual'
      );
    } finally {
      setConsultandoUbicacion(false);
    }
  };

  const alternarAcelerometro = async () => {
    if (suscripcion.current) {
      suscripcion.current.remove();
      suscripcion.current = null;
      setLeyendo(false);
      return;
    }
    setError('');
    setBloqueado(false);
    setIniciando(true);
    try {
      if (Platform.OS === 'web') {
        setError('El acelerómetro no está disponible en el navegador. Ábrelo en un celular.');
        return;
      }
      const permiso = await Accelerometer.requestPermissionsAsync();
      if (!vigente.current) return;
      if (!permiso.granted) {
        setBloqueado(permiso.canAskAgain === false);
        setError('Autoriza el acceso al movimiento del dispositivo');
        return;
      }
      const disponible = await Accelerometer.isAvailableAsync();
      if (!vigente.current) return;
      if (!disponible) {
        setError('Este dispositivo no permite leer el acelerómetro');
        return;
      }
      Accelerometer.setUpdateInterval(250);
      suscripcion.current = Accelerometer.addListener((medicion) => {
        if (vigente.current) setAceleracion(medicion);
      });
      setLeyendo(true);
    } catch (e) {
      console.log('Error al leer el acelerómetro:', e);
      setError('No se pudo iniciar la lectura del acelerómetro');
    } finally {
      setIniciando(false);
    }
  };

  return (
    <>
      <Tarjeta>
        <Text style={styles.titulo}>Ubicación</Text>
        <Text style={styles.detalle}>Una lectura de latitud, longitud y precisión.</Text>
        <Boton
          texto={consultandoUbicacion ? 'Consultando ubicación…' : 'Obtener ubicación'}
          onPress={obtenerUbicacion}
          cargando={consultandoUbicacion}
        />
        {ubicacion ? (
          <Tarjeta plana style={styles.lectura}>
            <Text style={styles.valor}>Latitud: {ubicacion.latitud.toFixed(6)}</Text>
            <Text style={styles.valor}>Longitud: {ubicacion.longitud.toFixed(6)}</Text>
            <Text style={styles.detalle}>
              Precisión aproximada:{' '}
              {ubicacion.precision == null ? 'no disponible' : `${Math.round(ubicacion.precision)} m`}
            </Text>
          </Tarjeta>
        ) : null}
      </Tarjeta>

      <Tarjeta>
        <Text style={styles.titulo}>Acelerómetro</Text>
        <Text style={styles.detalle}>Ejes X, Y y Z en g, mientras esta vista sigue abierta.</Text>
        <Boton
          texto={iniciando ? 'Iniciando acelerómetro…' : leyendo ? 'Detener acelerómetro' : 'Activar acelerómetro'}
          variante={leyendo ? 'secundario' : 'primario'}
          onPress={alternarAcelerometro}
          cargando={iniciando}
        />
        {aceleracion ? (
          <Tarjeta plana style={styles.lectura}>
            <Text style={styles.valor}>X: {aceleracion.x.toFixed(3)} g</Text>
            <Text style={styles.valor}>Y: {aceleracion.y.toFixed(3)} g</Text>
            <Text style={styles.valor}>Z: {aceleracion.z.toFixed(3)} g</Text>
          </Tarjeta>
        ) : null}
      </Tarjeta>

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {error && bloqueado ? <BotonAjustes style={styles.ajustes} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  titulo: {
    ...TIPO.cuerpoFuerte,
    fontSize: 17,
    marginBottom: ESPACIO.xs,
  },
  detalle: {
    ...TIPO.detalle,
    lineHeight: 20,
    marginBottom: ESPACIO.md,
  },
  valor: {
    ...TIPO.cuerpo,
    fontVariant: ['tabular-nums'],
    marginBottom: ESPACIO.xs,
  },
  lectura: {
    marginTop: ESPACIO.lg,
    marginBottom: 0,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 14,
    marginBottom: ESPACIO.lg,
  },
  ajustes: {
    alignSelf: 'flex-start',
    marginBottom: ESPACIO.lg,
  },
});
