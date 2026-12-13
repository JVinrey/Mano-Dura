/**
 * useFuncionEstable — Devuelve siempre la MISMA función, que por dentro llama a
 * la versión más reciente de "funcion".
 *
 * Sirve para pasar acciones a filas con memo: si la función cambiara en cada
 * dibujo, memo no evitaría nada. Solo para eventos y efectos, nunca para
 * calcular algo mientras se dibuja.
 */
import { useCallback, useLayoutEffect, useRef } from 'react';

export default function useFuncionEstable(funcion) {
  const reciente = useRef(funcion);
  useLayoutEffect(() => {
    reciente.current = funcion;
  });
  return useCallback((...argumentos) => reciente.current(...argumentos), []);
}
