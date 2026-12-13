/**
 * useSesion — Quién está usando la app.
 *
 * Al abrir recupera la sesión guardada. Cada entrada recibe un "numero" nuevo:
 * App.js lo usa como key, así React descarta TODO el estado de la cuenta
 * anterior (datos, carrito, historial) al salir, sin tener que limpiarlo a mano.
 *
 * Devuelve:
 * - activa: null | { numero, usuario, clienteVinculado }
 * - restaurando / error: lectura inicial de la sesión guardada
 * - avisoLogin: texto para el login (por ejemplo, sesión expirada)
 * - restaurar(), entrar(usuario, { clienteVinculado }), salir()
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { alSesionExpirada } from '../services/api';
import { mensajeDeError } from '../services/errores';
import * as servicio from '../services/sesion';

export default function useSesion() {
  const [activa, setActiva] = useState(null);
  const [restaurando, setRestaurando] = useState(true);
  const [error, setError] = useState('');
  const [avisoLogin, setAvisoLogin] = useState('');
  const [intento, setIntento] = useState(0); // cambia para volver a leer la sesión
  const numero = useRef(0);

  const entrar = useCallback((usuario, { clienteVinculado = false } = {}) => {
    numero.current += 1;
    setAvisoLogin('');
    setActiva({ numero: numero.current, usuario, clienteVinculado });
  }, []);

  // Al abrir la app y en cada "Reintentar" ("restaurando" ya empieza en true)
  useEffect(() => {
    let vigente = true;
    servicio
      .restaurarSesion()
      .then((usuario) => {
        if (vigente && usuario) entrar(usuario);
      })
      .catch((e) => {
        if (vigente) setError(mensajeDeError(e));
      })
      .finally(() => {
        if (vigente) setRestaurando(false);
      });
    return () => {
      vigente = false;
    };
  }, [intento, entrar]);

  const restaurar = () => {
    setRestaurando(true);
    setError('');
    setIntento((n) => n + 1);
  };

  // Si el servidor rechaza el token (401) se vuelve al login
  useEffect(
    () =>
      alSesionExpirada(() => {
        servicio.borrarSesionGuardada();
        setActiva(null);
        setAvisoLogin('Tu sesión expiró. Inicia sesión de nuevo');
      }),
    []
  );

  // La pantalla vuelve al login enseguida; el servidor se entera en segundo plano
  const salir = useCallback(() => {
    setActiva(null);
    return servicio.cerrarSesion();
  }, []);

  return { activa, restaurando, error, avisoLogin, restaurar, entrar, salir };
}
