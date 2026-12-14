/**
 * useHoy — Fecha del calendario del celular ("AAAA-MM-DD") que cambia sola a la medianoche.
 *
 * Las etiquetas de vencimiento ("Vence hoy", "Vencido") dependen del día. Sin esto, una
 * pantalla abierta desde ayer (o una fila con memo) seguiría mostrando la etiqueta de ayer.
 * Se revisa con un temporizador hasta la próxima medianoche y al volver la app a primer
 * plano (en segundo plano los temporizadores pueden no correr).
 */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { fechaLocal } from '../utils/vencimiento';

// Milisegundos hasta la próxima medianoche local (más un segundo de margen)
export function hastaMedianoche(ahora = new Date()) {
  const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1);
  return manana.getTime() - ahora.getTime() + 1000;
}

export default function useHoy() {
  const [hoy, setHoy] = useState(() => fechaLocal());

  useEffect(() => {
    const revisar = () => setHoy(fechaLocal()); // si es el mismo texto, React no redibuja
    const temporizador = setTimeout(revisar, hastaMedianoche());
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') revisar();
    });
    return () => {
      clearTimeout(temporizador);
      suscripcion?.remove();
    };
  }, [hoy]); // con el día nuevo se programa la próxima medianoche

  return hoy;
}
