/**
 * useRefresco — "Deslizar para actualizar" de las listas.
 *
 * Si falla, lo que ya se veía queda en pantalla y el motivo aparece en el aviso.
 */
import { useCallback, useRef, useState } from 'react';

import { mensajeDeError } from '../services/errores';

export default function useRefresco({ recargar, mostrar }) {
  const [refrescando, setRefrescando] = useState(false);
  const enCurso = useRef(false);

  const refrescar = useCallback(async () => {
    if (enCurso.current) return;
    enCurso.current = true;
    setRefrescando(true);
    try {
      await recargar();
    } catch (e) {
      mostrar(`No se pudo actualizar. ${mensajeDeError(e)}`);
    } finally {
      enCurso.current = false;
      setRefrescando(false);
    }
  }, [recargar, mostrar]);

  return { refrescando, refrescar };
}
