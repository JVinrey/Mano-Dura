/**
 * useReconexion — Avisa cuándo conviene volver a hablar con el servidor.
 *
 * - alVolver(): apareció una red, o la app volvió a primer plano
 * - alPerder(): el celular se quedó sin ninguna red
 *
 * No afirma que haya internet: solo dispara un intento, y su resultado lo dirá.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { alCambiarRed } from '../services/conexion';
import useFuncionEstable from './useFuncionEstable';

const nada = () => {};

export default function useReconexion(alVolver, alPerder = nada) {
  const volver = useFuncionEstable(alVolver);
  const perder = useFuncionEstable(alPerder);

  useEffect(() => alCambiarRed((hayRed) => (hayRed ? volver() : perder())), [volver, perder]);

  useEffect(() => {
    // En iOS bajar el centro de control pasa por "inactive": solo cuenta haber salido
    let enFondo = false;
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') enFondo = true;
      if (estado !== 'active' || !enFondo) return;
      enFondo = false;
      volver();
    });
    return () => suscripcion.remove();
  }, [volver]);
}
