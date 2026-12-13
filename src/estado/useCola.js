/**
 * useCola — Solicitudes por enviar de la cuenta en sesión.
 *
 * Toda solicitud nueva pasa por la cola, también con conexión: se guarda con su
 * clave antes del primer intento. Así, cerrar la app o perder la respuesta a
 * mitad del envío no la pierde ni la duplica (ver services/sincronizacion.js).
 *
 * Parámetros:
 * - usuarioId
 * - alSincronizar(resumen, { recargar }): hubo envíos o rechazos que no se
 *   pidieron desde el carrito. recargar = false si quien lo pidió ya va a releer.
 * - alFallar(error): un envío no pudo hablar con el servidor
 *
 * Devuelve:
 * - entradas: las de la cola, de la más antigua a la más nueva
 * - unidades: { productoId: cantidad } que ya están pedidas en las pendientes
 * - enviandoId / sincronizando
 * - enviar({ items, nota }): guarda y envía. Promesa con { tipo: 'enviada', solicitud, entrada }
 *   | { tipo: 'rechazada', error } (no queda en la cola) | { tipo: 'pendiente' }.
 *   Lanza si no se pudo guardar en el celular: en ese caso no se envió nada.
 * - sincronizar({ automatica, recargar }): promesa con el resumen
 * - descartar(id): promesa con true, o false si se está enviando
 * - pasarABorrador(id): la saca de la cola. Promesa con { carrito, nota } o null
 */
import { useEffect, useRef, useState } from 'react';

import * as base from '../services/baseDatos';
import { ErrorNegocio } from '../services/errores';
import { ESTADOS_COLA } from '../services/registrosLocales';
import * as servicio from '../services/sincronizacion';
import { nuevaClave } from '../utils/uuid';
import useFuncionEstable from './useFuncionEstable';
import useMontado from './useMontado';

const SIN_RESULTADOS = { enviadas: [], rechazadas: [], error: null, reintentarEn: null };

export default function useCola({ usuarioId, alSincronizar, alFallar }) {
  const [entradas, setEntradas] = useState([]);
  const [enviandoId, setEnviandoId] = useState(null);
  const [sincronizando, setSincronizando] = useState(false);
  const [delCarritoId, setDelCarritoId] = useState(null); // la que se está enviando desde el carrito
  const [espera, setEspera] = useState(null); // { ms } hasta el próximo intento automático
  const montado = useMontado();
  const enCurso = useRef(0);
  // Resultado de las enviadas desde el carrito. Puede procesarlas una
  // sincronización que ya estaba corriendo, por eso se anotan aquí.
  const delCarrito = useRef(new Map());

  const releer = useFuncionEstable(async () => {
    try {
      const cola = await base.leerCola(usuarioId);
      if (montado.current) setEntradas(cola);
    } catch (e) {
      console.log('No se pudo leer la cola:', e);
    }
  });

  const sincronizar = useFuncionEstable(async ({ automatica = false, recargar = true } = {}) => {
    if (automatica && enCurso.current > 0) return SIN_RESULTADOS; // la que corre ya se ocupa
    enCurso.current += 1;
    setEspera(null);
    setSincronizando(true);
    let resumen = SIN_RESULTADOS;
    try {
      resumen = await servicio.sincronizar({
        usuarioId,
        vigente: () => montado.current,
        alCambiar: (id) => montado.current && setEnviandoId(id),
        automatica,
      });
    } catch (e) {
      console.log('No se pudo sincronizar:', e);
    } finally {
      enCurso.current -= 1;
    }

    const propia = ({ id }) => delCarrito.current.has(id);
    const { enviadas, rechazadas } = resumen;
    const ajenas = {
      ...resumen,
      enviadas: enviadas.filter((r) => !propia(r)),
      rechazadas: rechazadas.filter((r) => !propia(r)),
    };
    enviadas
      .filter(propia)
      .forEach((r) => delCarrito.current.set(r.id, { tipo: 'enviada', solicitud: r, entrada: r.entrada }));
    rechazadas.filter(propia).forEach((r) => delCarrito.current.set(r.id, { tipo: 'rechazada', error: r.error }));

    if (!montado.current) return resumen;
    if (enCurso.current === 0) setSincronizando(false);
    // Un error interno es de esa solicitud: la tienda sí respondió
    if (resumen.error && resumen.error.codigo !== 'ERROR_INTERNO') alFallar(resumen.error);
    if (resumen.reintentarEn && resumen.error?.codigo !== 'SESION_EXPIRADA') {
      setEspera({ ms: resumen.reintentarEn });
    }
    await releer();
    if (montado.current && ajenas.enviadas.length + ajenas.rechazadas.length > 0) alSincronizar(ajenas, { recargar });
    return resumen;
  });

  // Al entrar a la cuenta: muestra lo que quedó de antes y lo envía
  useEffect(() => {
    const empezar = async () => {
      await releer();
      if (montado.current) sincronizar();
    };
    empezar();
  }, [releer, sincronizar, montado]);

  // Tras una falla pasajera se vuelve a intentar solo, cada vez más espaciado
  useEffect(() => {
    if (!espera) return undefined;
    const temporizador = setTimeout(() => sincronizar({ automatica: true }), espera.ms);
    return () => clearTimeout(temporizador);
  }, [espera, sincronizar]);

  const enviar = async ({ items, nota }) => {
    const id = nuevaClave();
    try {
      await base.encolar(usuarioId, { id, items, nota });
    } catch (e) {
      console.log('No se pudo guardar la solicitud en la cola:', e);
      throw new ErrorNegocio(
        'SIN_ALMACENAMIENTO',
        'No se pudo guardar la solicitud en este dispositivo, por eso no se envió. Intenta de nuevo'
      );
    }
    delCarrito.current.set(id, { tipo: 'pendiente' });
    if (montado.current) setDelCarritoId(id);
    releer(); // sin esperar: si tarda, la persona la ve en Mis solicitudes como "Enviando…"
    try {
      await sincronizar();
      const resultado = delCarrito.current.get(id);
      // Rechazada con la persona mirando: se explica en el carrito y no queda en la
      // cola. Si ya salió de la cuenta, queda en la cola con su motivo.
      if (resultado.tipo === 'rechazada' && montado.current) {
        await base.devolverAlBorrador(usuarioId, id);
        await releer();
      }
      return resultado;
    } finally {
      delCarrito.current.delete(id);
      if (montado.current) setDelCarritoId(null);
    }
  };

  const descartar = async (id) => {
    const quitada = await servicio.descartar(usuarioId, id);
    await releer();
    return quitada;
  };

  const pasarABorrador = async (id) => {
    const borrador = await base.devolverAlBorrador(usuarioId, id);
    await releer();
    return borrador;
  };

  const unidades = {};
  entradas
    // La del carrito todavía se ve ahí: contarla dos veces mostraría un tope falso
    .filter((e) => e.estado === ESTADOS_COLA.PENDIENTE && e.id !== delCarritoId)
    .forEach((e) => e.items.forEach((i) => (unidades[i.productoId] = (unidades[i.productoId] || 0) + i.cantidad)));

  return { entradas, unidades, enviandoId, sincronizando, enviar, sincronizar, descartar, pasarABorrador };
}
