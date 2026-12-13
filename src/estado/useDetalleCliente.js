/**
 * useDetalleCliente — Cliente abierto por el administrador, con sus movimientos.
 *
 * Devuelve { abiertoId, detalle, error, abrir(id), cerrar(), releer() }.
 * releer() actualiza el cliente abierto (si no hay, no hace nada) y lanza si falla.
 */
import { useCallback, useRef, useState } from 'react';

import { mensajeDeError } from '../services/errores';
import { obtenerCliente } from '../services/tienda';

export default function useDetalleCliente() {
  const [abiertoId, setAbiertoId] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState('');
  // Para descartar respuestas viejas: de otro cliente o de una lectura anterior
  const abierto = useRef(null);
  const ultimaPedida = useRef(0);
  const ultimaAplicada = useRef(0);

  const releer = useCallback(async () => {
    const id = abierto.current;
    if (!id) return;
    ultimaPedida.current += 1;
    const numero = ultimaPedida.current;
    const leido = await obtenerCliente(id);
    if (abierto.current !== id || numero < ultimaAplicada.current) return;
    ultimaAplicada.current = numero;
    setDetalle(leido);
  }, []);

  const abrir = useCallback(
    async (id) => {
      abierto.current = id;
      setAbiertoId(id);
      setDetalle(null);
      setError('');
      try {
        await releer();
      } catch (e) {
        if (abierto.current === id) setError(mensajeDeError(e));
      }
    },
    [releer]
  );

  const cerrar = useCallback(() => {
    abierto.current = null;
    setAbiertoId(null);
    setDetalle(null);
    setError('');
  }, []);

  return { abiertoId, detalle, error, abrir, cerrar, releer };
}
