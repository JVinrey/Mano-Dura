/**
 * useSugerencia — Consulta Open Food Facts para el alta de un producto.
 *
 * Devuelve { fase, sugerencia, mensaje, buscar(codigo) }
 * - fase: 'nada' | 'buscando' | 'lista' | 'sinDatos' | 'fallo'
 * - sugerencia: { codigo, nombre, fotoUrl, foto } cuando fase es 'lista'. "foto" es la
 *   URI local ya descargada, o null
 * - mensaje: qué pasó, en palabras para la persona
 * - buscar(codigo): promesa con la sugerencia, o null si no hay o si llegó otra
 *   consulta. Nunca lanza: sin ayuda el alta sigue siendo posible.
 *
 * Al cerrar el formulario o buscar otro código se cancela lo que esté en camino.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { mensajeDeError } from '../services/errores';
import { consultarProducto, descargarFoto } from '../services/openFoodFacts';
import { esCodigoInterno } from '../utils/codigoBarras';

const INICIAL = { fase: 'nada', sugerencia: null, mensaje: '' };

export default function useSugerencia() {
  const [estado, setEstado] = useState(INICIAL);
  const control = useRef(null);

  useEffect(() => () => control.current?.abort(), []);

  const buscar = useCallback(async (codigo) => {
    control.current?.abort();
    const propio = new AbortController();
    control.current = propio;
    const senal = propio.signal;

    if (esCodigoInterno(codigo)) {
      setEstado({ ...INICIAL, fase: 'sinDatos', mensaje: 'Es un código interno de la tienda. Escribe sus datos.' });
      return null;
    }
    setEstado({ ...INICIAL, fase: 'buscando' });
    try {
      const encontrado = await consultarProducto(codigo, { senal });
      if (senal.aborted) return null;
      if (!encontrado || (!encontrado.nombre && !encontrado.fotoUrl)) {
        setEstado({ ...INICIAL, fase: 'sinDatos', mensaje: 'Open Food Facts no tiene este producto. Escribe sus datos.' });
        return null;
      }

      // Sin la foto la sugerencia igual sirve
      let foto = null;
      if (encontrado.fotoUrl) {
        try {
          foto = await descargarFoto(encontrado, { senal });
        } catch (e) {
          console.log('No se pudo bajar la foto sugerida:', e);
        }
        if (senal.aborted) return null;
      }
      const sugerencia = { ...encontrado, foto };
      const avisos = [
        encontrado.nombre ? '' : 'No tiene el nombre de este producto: escríbelo.',
        encontrado.fotoUrl && !foto ? 'No se pudo bajar la foto.' : '',
      ];
      setEstado({ fase: 'lista', sugerencia, mensaje: avisos.filter(Boolean).join(' ') });
      return sugerencia;
    } catch (e) {
      if (senal.aborted) return null;
      setEstado({ ...INICIAL, fase: 'fallo', mensaje: `${mensajeDeError(e)}. Puedes escribir los datos.` });
      return null;
    }
  }, []);

  return { ...estado, buscar };
}
