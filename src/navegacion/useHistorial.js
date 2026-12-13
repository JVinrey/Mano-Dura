/**
 * useHistorial — Pantalla actual y camino recorrido para poder volver.
 *
 * - ir(pantalla): la abre. Si ya estaba en el camino no se repite: pasa al final.
 *   Ir a la pantalla inicial reinicia el camino, así "Atrás" desde ahí sale de
 *   la app, como en las demás apps de Android con pestañas.
 * - volver(): regresa a la anterior. Devuelve false si ya estaba en la inicial.
 */
import { useCallback, useState } from 'react';

// Camino que queda al abrir una pantalla
export function avanzar(camino, pantalla) {
  const [inicial, ...resto] = camino;
  if (pantalla === inicial) return [inicial];
  return [inicial, ...resto.filter((p) => p !== pantalla), pantalla];
}

export default function useHistorial(inicial) {
  const [camino, setCamino] = useState([inicial]);

  const ir = useCallback((pantalla) => setCamino((previo) => avanzar(previo, pantalla)), []);

  const volver = () => {
    if (camino.length === 1) return false;
    setCamino(camino.slice(0, -1));
    return true;
  };

  return { actual: camino[camino.length - 1], ir, volver };
}
