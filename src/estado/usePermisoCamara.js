/**
 * usePermisoCamara — En qué situación está la cámara para poder escanear.
 *
 * Devuelve { estado, pedir(), marcarFalla() }. estado es:
 * - 'revisando': todavía no se sabe
 * - 'porPedir': nunca se pidió el permiso
 * - 'denegado': se negó, pero el sistema deja preguntar otra vez
 * - 'bloqueado': el sistema ya no pregunta; se cambia en los ajustes
 * - 'noDisponible': no hay cámara o no se pudo encender
 * - 'concedido'
 *
 * No usa useCameraPermissions de expo-camera: en web, sin la API de permisos, ese
 * hook se queda cargando para siempre. Al volver de los ajustes se revisa de nuevo.
 */
import { Camera, CameraView } from 'expo-camera';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import useMontado from './useMontado';

const enWeb = () => Platform.OS === 'web';

function estadoDe(permiso) {
  if (permiso.granted) return 'concedido';
  if (permiso.canAskAgain === false) return 'bloqueado';
  // El navegador siempre dice que se puede preguntar, pero después de un "no" ya no pregunta
  if (permiso.status === 'denied') return enWeb() ? 'bloqueado' : 'denegado';
  return 'porPedir';
}

// Estado actual sin preguntarle nada a la persona
async function consultar() {
  try {
    // En Android e iOS la falta de cámara se conoce recién al encenderla (marcarFalla)
    if (enWeb() && !(await CameraView.isAvailableAsync())) return 'noDisponible';
    return estadoDe(await Camera.getCameraPermissionsAsync());
  } catch {
    return 'porPedir'; // No se pudo consultar: al pedirlo se sabrá
  }
}

export default function usePermisoCamara() {
  const [estado, setEstado] = useState('revisando');
  const montado = useMontado();

  useEffect(() => {
    const revisar = () =>
      consultar().then((nuevo) => {
        if (montado.current) setEstado(nuevo);
      });
    revisar();
    const suscripcion = AppState.addEventListener('change', (fase) => {
      if (fase === 'active') revisar();
    });
    return () => suscripcion?.remove();
  }, [montado]);

  const pedir = async () => {
    let nuevo;
    try {
      nuevo = estadoDe(await Camera.requestCameraPermissionsAsync());
    } catch (e) {
      console.log('No se pudo pedir la cámara:', e);
      nuevo = 'noDisponible';
    }
    if (montado.current) setEstado(nuevo);
  };

  const marcarFalla = useCallback((e) => {
    console.log('No se pudo encender la cámara:', e?.message);
    setEstado('noDisponible');
  }, []);

  return { estado, pedir, marcarFalla };
}
