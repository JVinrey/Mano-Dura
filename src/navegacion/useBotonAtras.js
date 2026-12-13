/**
 * useBotonAtras — Atiende el botón (o gesto) Atrás de Android.
 *
 * alPresionar devuelve true si hizo algo, o false para dejar que Android siga
 * con lo suyo (salir de la app). React Native llama primero a quien se suscribió
 * último: un componente que se abre encima puede usar este mismo hook y tendrá
 * prioridad sobre el navegador.
 *
 * En iOS no existe el botón y en web lo maneja el navegador.
 */
import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

import useFuncionEstable from '../estado/useFuncionEstable';

export default function useBotonAtras(alPresionar) {
  const atender = useFuncionEstable(alPresionar);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', atender);
    return () => suscripcion.remove();
  }, [atender]);
}
