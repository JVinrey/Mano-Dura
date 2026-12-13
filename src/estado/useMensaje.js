/**
 * useMensaje — Aviso de la última acción: aparece y se oculta solo a los 3 segundos.
 */
import { useCallback, useEffect, useState } from 'react';

const DURACION_MENSAJE = 3000; // milisegundos

export default function useMensaje(inicial = '') {
  const [mensaje, setMensaje] = useState(inicial);

  // Si llega un mensaje nuevo antes de tiempo, la limpieza cancela el temporizador anterior
  useEffect(() => {
    if (!mensaje) return undefined;
    const temporizador = setTimeout(() => setMensaje(''), DURACION_MENSAJE);
    return () => clearTimeout(temporizador);
  }, [mensaje]);

  const cerrar = useCallback(() => setMensaje(''), []);

  return { mensaje, mostrar: setMensaje, cerrar };
}
