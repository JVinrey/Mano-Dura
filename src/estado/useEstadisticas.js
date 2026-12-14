/**
 * useEstadisticas — Pedidos, entregas y ventas de los últimos 7 días (Inicio del admin).
 *
 * Va aparte de useDatosTienda a propósito: si /estadisticas falla, el resto de la
 * tienda se sigue viendo. Tampoco va a la copia local: la fecha de esa copia es la
 * que muestra la banda de conexión, y un gráfico viejo la haría parecer más vieja.
 * Lo último leído queda en memoria mientras dure la sesión.
 *
 * Devuelve { datos, estado, error, sinConexion, actualizadoEn, cargar() }
 * - datos: null | { dias: [{ fecha, pedidos, entregados, ventas }], totales }
 * - estado: 'cargando' (todavía no hay nada) | 'listo' | 'error'
 * - error: texto si la última lectura falló (con datos viejos, se siguen viendo)
 * - sinConexion: true si falló por la red (no por el servidor)
 * - cargar(): vuelve a pedirlas. Nunca lanza. Si ya hay una lectura en camino no sale
 *   otra en paralelo: se anota y se pide una sola vez más cuando esa termina (lo que
 *   cambió mientras tanto puede no estar en la respuesta que viene).
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { ErrorNegocio, mensajeDeError } from '../services/errores';
import * as tienda from '../services/tienda';

export const DIAS_GRAFICO = 7;

const ERRORES_DE_RED = ['SIN_CONEXION', 'TIEMPO_AGOTADO'];

export default function useEstadisticas() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [sinConexion, setSinConexion] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [actualizadoEn, setActualizadoEn] = useState(null);
  const [intento, setIntento] = useState(0); // cambia para volver a pedirlas
  const enCamino = useRef(false);
  const otraVez = useRef(false); // se pidió otra lectura mientras esta esperaba

  // Al entrar y en cada cargar(). Si dos lecturas se cruzan, vale la más nueva.
  useEffect(() => {
    let vigente = true;
    const leer = async () => {
      enCamino.current = true;
      try {
        const leidas = await tienda.obtenerEstadisticas(DIAS_GRAFICO);
        if (!Array.isArray(leidas?.dias)) {
          throw new ErrorNegocio('RESPUESTA_INVALIDA', 'No se entendió la respuesta del servidor');
        }
        if (!vigente) return;
        setDatos(leidas);
        setError('');
        setSinConexion(false);
        setActualizadoEn(Date.now());
      } catch (e) {
        if (!vigente) return;
        setError(mensajeDeError(e));
        setSinConexion(ERRORES_DE_RED.includes(e?.codigo));
      }
      enCamino.current = false;
      if (!vigente) return;
      if (otraVez.current) {
        otraVez.current = false;
        setIntento((n) => n + 1);
      } else {
        setCargando(false);
      }
    };
    leer();
    return () => {
      vigente = false;
    };
  }, [intento]);

  const cargar = useCallback(() => {
    if (enCamino.current) {
      otraVez.current = true;
      return;
    }
    setCargando(true);
    setIntento((n) => n + 1);
  }, []);

  const estado = datos ? 'listo' : cargando ? 'cargando' : error ? 'error' : 'cargando';
  return { datos, estado, error: cargando ? '' : error, sinConexion, actualizadoEn, cargando, cargar };
}
