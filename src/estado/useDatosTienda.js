/**
 * useDatosTienda — Copia en memoria de lo que dice el servidor para la cuenta en sesión.
 *
 * El servidor es la única fuente de verdad: después de cada escritura se llama
 * a recargar(). Cada rol lee solo lo suyo (cliente: su cuenta; admin: clientes).
 *
 * Dos recargas pueden cruzarse (por ejemplo, deslizar para actualizar mientras
 * se guarda). Cada una lleva un número: si una respuesta llega después de otra
 * más nueva, se descarta.
 *
 * Devuelve { productos, solicitudes, comprobantes, clientes, cuenta,
 *            cargando, errorCarga, cargar(), recargar() }
 * - cargar(): primera lectura, con "Cargando…" o error. No lanza.
 * - recargar(): relee sin ocultar lo que ya se ve. Lanza si falla.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { mensajeDeError } from '../services/errores';
import * as tienda from '../services/tienda';
import { mantenerIguales } from '../utils/listas';

const SIN_DATOS = { productos: [], solicitudes: [], comprobantes: [], clientes: [], cuenta: null };

export default function useDatosTienda({ rol, clienteId }) {
  const [datos, setDatos] = useState(SIN_DATOS);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [intento, setIntento] = useState(0); // cambia para repetir la primera lectura
  const ultimaPedida = useRef(0);
  const ultimaAplicada = useRef(0);

  const recargar = useCallback(async () => {
    const esAdmin = rol === 'admin';
    // El cliente lee su cuenta solo si su usuario tiene un cliente asociado
    const conCuenta = rol === 'cliente' && Boolean(clienteId);
    ultimaPedida.current += 1;
    const numero = ultimaPedida.current;

    const [productos, solicitudes, comprobantes, clientes, cuenta] = await Promise.all([
      tienda.listarProductos(),
      tienda.listarSolicitudes(),
      esAdmin || conCuenta ? tienda.listarPagos() : [],
      esAdmin ? tienda.listarClientes() : [],
      conCuenta ? tienda.obtenerMiCuenta() : null,
    ]);

    if (numero < ultimaAplicada.current) return; // ya se mostró una respuesta más nueva
    ultimaAplicada.current = numero;
    // Lo que no cambió conserva su objeto: las filas con memo no se redibujan
    setDatos((previos) => ({
      productos: mantenerIguales(previos.productos, productos),
      solicitudes: mantenerIguales(previos.solicitudes, solicitudes),
      comprobantes: mantenerIguales(previos.comprobantes, comprobantes),
      clientes: mantenerIguales(previos.clientes, clientes),
      cuenta,
    }));
  }, [rol, clienteId]);

  // Al entrar y en cada "Reintentar" ("cargando" ya empieza en true)
  useEffect(() => {
    let vigente = true;
    recargar()
      .catch((e) => {
        // Si la sesión expiró, useSesion ya muestra el login con su aviso
        if (vigente && e.codigo !== 'SESION_EXPIRADA') setErrorCarga(mensajeDeError(e));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [intento, recargar]);

  const cargar = () => {
    setCargando(true);
    setErrorCarga('');
    setIntento((n) => n + 1);
  };

  return { ...datos, cargando, errorCarga, cargar, recargar };
}
