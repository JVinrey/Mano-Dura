/**
 * useUbicacion — Lectura del GPS para registrar dónde se guarda un producto.
 *
 * Devuelve { ubicacion, consultando, error, bloqueado, obtener(), quitar() }
 * - ubicacion: { latitud, longitud, precision } o null
 * - bloqueado: true si el permiso se negó para siempre: solo se cambia en los ajustes
 */
import * as Location from 'expo-location';
import { useState } from 'react';

import { leerUbicacion } from '../services/ubicacion';
import useMontado from './useMontado';

export default function useUbicacion(inicial = null) {
  const [ubicacion, setUbicacion] = useState(inicial);
  const [consultando, setConsultando] = useState(false);
  const [falla, setFalla] = useState({ error: '', bloqueado: false });
  const montado = useMontado();

  const obtener = async () => {
    setConsultando(true);
    setFalla({ error: '', bloqueado: false });
    try {
      // Permiso solo mientras se usa la app: no hace falta en segundo plano
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (!montado.current) return;
      if (permiso.status !== 'granted') {
        const bloqueado = permiso.canAskAgain === false;
        setFalla({
          error: bloqueado
            ? 'El permiso de ubicación está bloqueado. Actívalo en los ajustes del celular'
            : 'Autoriza el acceso a tu ubicación para registrarla',
          bloqueado,
        });
        return;
      }
      const posicion = await leerUbicacion();
      if (!montado.current) return;
      setUbicacion(posicion);
    } catch (e) {
      console.log('Error al obtener ubicación:', e);
      if (montado.current) setFalla({ error: 'No se pudo obtener la ubicación actual', bloqueado: false });
    } finally {
      if (montado.current) setConsultando(false);
    }
  };

  return { ubicacion, consultando, ...falla, obtener, quitar: () => setUbicacion(null) };
}
