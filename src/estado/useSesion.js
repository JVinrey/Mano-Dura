/**
 * useSesion — Quién está usando la app.
 *
 * Al abrir recupera la sesión guardada y entra sin esperar al servidor, que la
 * confirma después (o cuando vuelva la red). Cada entrada recibe un "numero" nuevo:
 * App.js lo usa como key, así React descarta TODO el estado de la cuenta
 * anterior (datos, carrito, historial) al salir, sin tener que limpiarlo a mano.
 *
 * Al salir (no cuando la sesión expira) se borran también del celular el perfil de
 * esa cuenta (teléfono, dirección, cédula) y su foto si es un archivo de la app.
 * La cola y el borrador quedan: son pedidos que la persona todavía quiere enviar.
 * Si al salir el servidor no se enteró, la revocación del token queda pendiente y se
 * reintenta cuando vuelve la red (además de al abrir la app y al entrar, en sesion.js).
 *
 * Devuelve:
 * - activa: null | { numero, usuario, clienteVinculado }
 * - restaurando / error: lectura inicial de la sesión guardada
 * - avisoLogin: texto para el login (por ejemplo, sesión expirada)
 * - restaurar(), entrar(usuario, { clienteVinculado }), salir()
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { alSesionExpirada } from '../services/api';
import { borrarArchivoPropio } from '../services/archivos';
import { borrarCopia, borrarPerfil, leerCola, obtenerPerfil } from '../services/baseDatos';
import { mensajeDeError } from '../services/errores';
import * as servicio from '../services/sesion';
import useReconexion from './useReconexion';

const SESION_EXPIRADA = 'Tu sesión expiró. Inicia sesión de nuevo';

async function borrarPerfilLocal(usuarioId) {
  const perfil = await obtenerPerfil(usuarioId);
  if (!perfil) return;
  try {
    borrarArchivoPropio(perfil.imagen);
  } catch (e) {
    console.log('No se pudo borrar la foto del perfil:', e);
  }
  await borrarPerfil(usuarioId);
}

export default function useSesion() {
  const [activa, setActiva] = useState(null);
  const [restaurando, setRestaurando] = useState(true);
  const [error, setError] = useState('');
  const [avisoLogin, setAvisoLogin] = useState('');
  const [intento, setIntento] = useState(0); // cambia para volver a leer la sesión
  const numero = useRef(0);
  // Cuenta abierta: las respuestas tardías la comparan, sin esperar a otro dibujo
  const abierta = useRef(null); // null | { usuario, porConfirmar }
  // Cuenta que se cerró y lo que hay que borrar de ella: null | { usuarioId, perfil }
  const porBorrar = useRef(null);

  const entrar = useCallback((usuario, { clienteVinculado = false, porConfirmar = false } = {}) => {
    numero.current += 1;
    abierta.current = { usuario, porConfirmar };
    setAvisoLogin('');
    setActiva({ numero: numero.current, usuario, clienteVinculado });
  }, []);

  const cerrar = useCallback(({ conPerfil = false } = {}) => {
    if (abierta.current) porBorrar.current = { usuarioId: abierta.current.usuario.id, perfil: conPerfil };
    abierta.current = null;
    setActiva(null);
  }, []);

  // La copia se borra cuando la pantalla de la cuenta ya se desmontó: hasta ese
  // momento, una lectura que estaba en camino todavía podría guardarla otra vez.
  // La cola y el borrador quedan para cuando esa persona vuelva a entrar.
  useEffect(() => {
    if (activa || !porBorrar.current) return;
    const { usuarioId, perfil } = porBorrar.current;
    porBorrar.current = null;
    borrarCopia(usuarioId).catch((e) => console.log('No se pudo borrar la copia local:', e));
    if (perfil) borrarPerfilLocal(usuarioId).catch((e) => console.log('No se pudo borrar el perfil local:', e));
  }, [activa]);

  // Comprueba con el servidor una sesión que se abrió con lo guardado. Sin red no
  // pasa nada: se intenta de nuevo al volver. Un 401 lo atiende alSesionExpirada.
  const confirmar = useCallback(async () => {
    const cuenta = abierta.current;
    if (!cuenta?.porConfirmar) return;
    try {
      const usuario = await servicio.confirmarSesion();
      if (abierta.current !== cuenta) return;
      abierta.current = { usuario: usuario || cuenta.usuario, porConfirmar: false };
      if (!usuario || JSON.stringify(usuario) === JSON.stringify(cuenta.usuario)) return;
      // Con otro rol u otro cliente cambian las pantallas y los datos: se empieza de cero
      const { rol, clienteId } = cuenta.usuario;
      if (usuario.rol !== rol || usuario.clienteId !== clienteId) numero.current += 1;
      setActiva((previa) => previa && { ...previa, numero: numero.current, usuario });
    } catch {
      // Sigue con los datos guardados
    }
  }, []);

  // Al volver la red también se avisan los cierres de sesión que no llegaron al servidor
  useReconexion(() => {
    confirmar();
    servicio.reintentarCierresPendientes();
  });

  // Al abrir la app y en cada "Reintentar" ("restaurando" ya empieza en true)
  useEffect(() => {
    let vigente = true;
    servicio
      .restaurarSesion()
      .then((usuario) => {
        if (!vigente || !usuario) return;
        entrar(usuario, { porConfirmar: true });
        confirmar();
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
  }, [intento, entrar, confirmar]);

  const restaurar = () => {
    setRestaurando(true);
    setError('');
    setIntento((n) => n + 1);
  };

  // Si el servidor rechaza el token (401) se vuelve al login
  useEffect(
    () =>
      alSesionExpirada(() => {
        const usuarioId = abierta.current?.usuario.id;
        servicio.borrarSesionGuardada();
        cerrar();
        setAvisoLogin(SESION_EXPIRADA);
        if (!usuarioId) return;
        leerCola(usuarioId)
          .then((cola) => {
            if (cola.length === 0 || abierta.current) return;
            setAvisoLogin(`${SESION_EXPIRADA}. Tus solicitudes por enviar siguen guardadas en este dispositivo`);
          })
          .catch(() => {});
      }),
    [cerrar]
  );

  // La pantalla vuelve al login enseguida; el servidor se entera en segundo plano
  const salir = useCallback(() => {
    cerrar({ conPerfil: true });
    return servicio.cerrarSesion();
  }, [cerrar]);

  return { activa, restaurando, error, avisoLogin, restaurar, entrar, salir };
}
