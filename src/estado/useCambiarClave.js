/**
 * useCambiarClave — Cambiar la contraseña de la cuenta en sesión.
 *
 * Valida aquí lo mismo que el servidor (para no esperar la red por un error que
 * ya se ve) y pone cada error junto a su campo, también los que responde el
 * servidor (VALIDACION con detalles por campo).
 *
 * Devuelve { guardando, errores, error, cambiar(textos), limpiarError(campo) }
 * - cambiar({ actual, nueva, confirmacion }): promesa con true si se cambió
 */
import { useRef, useState } from 'react';

import { mensajeDeError } from '../services/errores';
import { cambiarClave } from '../services/sesion';
import { hayErrores, validarCambioClave } from '../utils/cuenta';
import useMontado from './useMontado';

const SIN_ERRORES = { actual: '', nueva: '', confirmacion: '' };
// Campo del servidor -> campo del formulario
const CAMPOS = { claveActual: 'actual', claveNueva: 'nueva' };

export default function useCambiarClave() {
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState(SIN_ERRORES);
  const [error, setError] = useState('');
  const ocupado = useRef(false); // Corta un segundo toque antes de que el botón se apague
  const montado = useMontado();

  const cambiar = async (textos) => {
    if (ocupado.current) return false;
    const nuevos = validarCambioClave(textos);
    setErrores(nuevos);
    setError('');
    if (hayErrores(nuevos)) return false;

    ocupado.current = true;
    setGuardando(true);
    try {
      await cambiarClave({ claveActual: textos.actual, claveNueva: textos.nueva });
      return montado.current;
    } catch (e) {
      if (!montado.current) return false;
      const detalles = Array.isArray(e.detalles) ? e.detalles : [];
      const porCampo = { ...SIN_ERRORES };
      for (const { campo, mensaje } of detalles) {
        if (CAMPOS[campo] && mensaje && !porCampo[CAMPOS[campo]]) porCampo[CAMPOS[campo]] = mensaje;
      }
      if (hayErrores(porCampo)) setErrores(porCampo);
      else setError(mensajeDeError(e));
      return false;
    } finally {
      ocupado.current = false;
      if (montado.current) setGuardando(false);
    }
  };

  const limpiarError = (campo) => {
    setErrores((previos) => (previos[campo] ? { ...previos, [campo]: '' } : previos));
    setError('');
  };

  const reiniciar = () => {
    setErrores(SIN_ERRORES);
    setError('');
  };

  return { guardando, errores, error, cambiar, limpiarError, reiniciar };
}
