/**
 * useAbrirPdf — Descarga un comprobante PDF con la sesión y lo abre con el visor.
 *
 * Devuelve { abriendo, error, abrir(url, nombre) }. abrir no lanza: el error queda
 * en "error" para mostrarlo junto al botón (y se borra al reintentar).
 */
import { useRef, useState } from 'react';

import { encabezadosArchivo } from '../services/api';
import { abrirPdf } from '../services/archivos';
import { mensajeDeError } from '../services/errores';
import useMontado from './useMontado';

export default function useAbrirPdf() {
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState('');
  const ocupado = useRef(false); // Corta un segundo toque antes de que el botón se apague
  const montado = useMontado();

  const abrir = async (url, nombre) => {
    if (ocupado.current) return;
    ocupado.current = true;
    setAbriendo(true);
    setError('');
    try {
      await abrirPdf(url, { nombre, encabezados: encabezadosArchivo() });
    } catch (e) {
      if (montado.current) setError(mensajeDeError(e));
    } finally {
      ocupado.current = false;
      if (montado.current) setAbriendo(false);
    }
  };

  return { abriendo, error, abrir };
}
