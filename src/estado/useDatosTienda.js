/**
 * useDatosTienda — Lo que dice el servidor para la cuenta en sesión, con respaldo local.
 *
 * El servidor es la única fuente de verdad: después de cada escritura se llama a
 * recargar(). Cada rol lee solo lo suyo (cliente: su cuenta; admin: clientes).
 *
 * Copia local: cada lectura correcta se guarda en el celular. Al abrir se muestra
 * esa copia en el acto y, a la vez, se pide la versión nueva: no hay que esperar
 * a que el servidor despierte. Si falla, la copia sigue en pantalla con su fecha.
 *
 * Dos recargas pueden cruzarse (por ejemplo, deslizar para actualizar mientras
 * se guarda). Cada una lleva un número: si una respuesta llega después de otra
 * más nueva, se descarta.
 *
 * Devuelve { productos, solicitudes, comprobantes, clientes, cuenta,
 *            cargando, errorCarga, conexion, cargar(), recargar(), marcarFalla(error) }
 * - conexion: { estado, actualizadoEn }. estado es 'alDia' | 'actualizando' (se ve
 *   la copia y falta la respuesta) | 'sinConexion' | 'sinRespuesta'
 * - cargar(): primera lectura, con "Cargando…" o error si no hay copia. No lanza.
 * - recargar(): relee sin ocultar lo que ya se ve. Lanza si falla.
 * - marcarFalla(error): otra parte de la app no pudo hablar con el servidor. Sin
 *   argumento: el celular avisó que perdió la red.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { guardarCopia, leerCopia } from '../services/baseDatos';
import { mensajeDeError } from '../services/errores';
import * as tienda from '../services/tienda';
import { mantenerIguales } from '../utils/listas';
import useMontado from './useMontado';

const SIN_DATOS = { productos: [], solicitudes: [], comprobantes: [], clientes: [], cuenta: null };

export default function useDatosTienda({ id, rol, clienteId }) {
  const [datos, setDatos] = useState(SIN_DATOS);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [conexion, setConexion] = useState({ estado: 'actualizando', actualizadoEn: null });
  const [intento, setIntento] = useState(0); // cambia para repetir la primera lectura
  const ultimaPedida = useRef(0);
  const ultimaAplicada = useRef(0);
  const montado = useMontado();

  const marcarFalla = useCallback((error) => {
    const estado = !error || error.codigo === 'SIN_CONEXION' ? 'sinConexion' : 'sinRespuesta';
    setConexion((previa) => ({ ...previa, estado }));
  }, []);

  const recargar = useCallback(async () => {
    const esAdmin = rol === 'admin';
    // El cliente lee su cuenta solo si su usuario tiene un cliente asociado
    const conCuenta = rol === 'cliente' && Boolean(clienteId);
    ultimaPedida.current += 1;
    const numero = ultimaPedida.current;

    let leidos;
    try {
      const [productos, solicitudes, comprobantes, clientes, cuenta] = await Promise.all([
        tienda.listarProductos(),
        tienda.listarSolicitudes(),
        esAdmin || conCuenta ? tienda.listarPagos() : [],
        esAdmin ? tienda.listarClientes() : [],
        conCuenta ? tienda.obtenerMiCuenta() : null,
      ]);
      leidos = { productos, solicitudes, comprobantes, clientes, cuenta };
    } catch (e) {
      // Una falla vieja no dice nada si ya llegó una respuesta más nueva
      if (numero > ultimaAplicada.current) {
        marcarFalla(e);
      }
      throw e;
    }

    if (numero < ultimaAplicada.current) return; // ya se mostró una respuesta más nueva
    ultimaAplicada.current = numero;
    const ahora = Date.now();
    // Lo que no cambió conserva su objeto: las filas con memo no se redibujan
    setDatos((previos) => ({
      productos: mantenerIguales(previos.productos, leidos.productos),
      solicitudes: mantenerIguales(previos.solicitudes, leidos.solicitudes),
      comprobantes: mantenerIguales(previos.comprobantes, leidos.comprobantes),
      clientes: mantenerIguales(previos.clientes, leidos.clientes),
      cuenta: leidos.cuenta,
    }));
    setConexion({ estado: 'alDia', actualizadoEn: ahora });
    // Sin esperar: si no se puede guardar la copia, la lectura igual sirvió. Si la
    // sesión se cerró no se guarda: su copia se acaba de borrar.
    if (montado.current) {
      guardarCopia(id, leidos, ahora).catch((e) => console.log('No se pudo guardar la copia local:', e));
    }
  }, [id, rol, clienteId, montado, marcarFalla]);

  // Al entrar y en cada "Reintentar" ("cargando" ya empieza en true)
  useEffect(() => {
    let vigente = true;

    // Devuelve true si ya hay algo que mostrar
    const mostrarCopia = async () => {
      const copia = await leerCopia(id).catch(() => null);
      if (!vigente || ultimaAplicada.current > 0) return true; // el servidor respondió antes
      if (!copia) return false;
      setDatos(copia.datos);
      setConexion((previa) => ({ ...previa, actualizadoEn: copia.actualizadoEn }));
      setCargando(false);
      return true;
    };

    const leer = async () => {
      const copiaMostrada = mostrarCopia(); // a la vez que el servidor, no antes
      try {
        await recargar();
      } catch (e) {
        const hayDatos = await copiaMostrada;
        // Si la sesión expiró, useSesion ya muestra el login con su aviso
        if (vigente && !hayDatos && e.codigo !== 'SESION_EXPIRADA') setErrorCarga(mensajeDeError(e));
      }
      if (vigente) setCargando(false);
    };
    leer();
    return () => {
      vigente = false;
    };
  }, [intento, id, recargar]);

  const cargar = () => {
    setCargando(true);
    setErrorCarga('');
    setIntento((n) => n + 1);
  };

  return { ...datos, cargando, errorCarga, conexion, cargar, recargar, marcarFalla };
}
