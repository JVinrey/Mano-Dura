/**
 * useEscritura — Pasos comunes de toda acción que guarda algo en el servidor.
 *
 *   guardar -> avisar -> releer los datos
 *
 * Solo corre una a la vez ("guardando" bloquea los botones). Si el cambio se
 * guardó pero falla la lectura posterior, la acción cuenta como guardada: decir
 * lo contrario haría que la persona la repita y la duplique.
 *
 * escribir(accion, { exito, alGuardar, debeReleer }) devuelve una promesa que nunca falla:
 * - accion: función que llama al servidor
 * - exito: texto del aviso, o función (valor) => texto
 * - alGuardar: función (valor) que corre apenas se guardó, antes de releer
 * - debeReleer: función (valor); false si el servidor todavía no recibió nada
 * Resultado: { ok, valor, error, ocupado }. ocupado = había otra en curso.
 */
import { useCallback, useRef, useState } from 'react';

import { mensajeDeError, mensajeDeEscritura } from '../services/errores';
import useMontado from './useMontado';

// Texto para cuando se guardó pero no se pudo volver a leer
export const avisoSinActualizar = (exito, e) =>
  `${exito || 'Guardado'}. No se pudo actualizar la lista: ${mensajeDeError(e)}`;

export default function useEscritura({ recargar, mostrar }) {
  const [guardando, setGuardando] = useState(false);
  // La referencia bloquea en el acto; el estado recién se ve en el siguiente dibujo
  const ocupado = useRef(false);
  const montado = useMontado();

  const escribir = useCallback(
    async (accion, { exito = '', alGuardar, debeReleer = () => true } = {}) => {
      if (ocupado.current) {
        return { ok: false, ocupado: true, error: 'Espera a que termine la operación anterior' };
      }
      ocupado.current = true;
      setGuardando(true);
      try {
        let valor;
        try {
          valor = await accion();
        } catch (e) {
          return { ok: false, error: mensajeDeEscritura(e) };
        }
        // La sesión se cerró mientras se guardaba: no hay a quién avisarle
        if (!montado.current) return { ok: false, error: '' };

        const texto = typeof exito === 'function' ? exito(valor) : exito;
        if (texto) mostrar(texto);
        alGuardar?.(valor);
        try {
          if (debeReleer(valor)) await recargar();
        } catch (e) {
          mostrar(avisoSinActualizar(texto, e));
        }
        return { ok: montado.current, valor, error: '' };
      } finally {
        ocupado.current = false;
        setGuardando(false);
      }
    },
    [recargar, mostrar, montado]
  );

  return { guardando, escribir };
}
