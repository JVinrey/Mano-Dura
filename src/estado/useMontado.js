/**
 * useMontado — Referencia que dice si el componente sigue en pantalla.
 *
 * Una respuesta del servidor puede llegar después de cerrar la sesión. Antes de
 * seguir (avisar, releer, navegar) se revisa montado.current.
 */
import { useEffect, useRef } from 'react';

export default function useMontado() {
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  return montado;
}
