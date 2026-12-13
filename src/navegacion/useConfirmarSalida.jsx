/**
 * useConfirmarSalida — Pregunta antes de cerrar la sesión si al salir se pierde algo.
 *
 * - Perfil guardado en el celular: al salir se borra (ver useSesion).
 * - Solicitudes por enviar (solo clientes): quedan guardadas, pero nadie las envía
 *   hasta que esa cuenta vuelva a entrar.
 * Si no hay nada que advertir, sale directamente.
 *
 * Devuelve { pedir(), aviso }: "aviso" es la pregunta (o null) para mostrar debajo
 * de la barra superior.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import Confirmacion from '../components/ui/Confirmacion';
import { obtenerPerfil } from '../services/baseDatos';
import { COLORES, ESPACIO } from '../theme';

const textoPorEnviar = (cantidad) =>
  `Tienes ${cantidad === 1 ? '1 solicitud' : `${cantidad} solicitudes`} por enviar. Si sales, quedan guardadas en ` +
  'este dispositivo y se enviarán cuando vuelvas a entrar con esta cuenta.';

const TEXTO_PERFIL =
  'Al salir se borra de este dispositivo tu perfil (teléfono, dirección, cédula y foto). Si vuelves a entrar, tendrás que cargarlo de nuevo.';

export default function useConfirmarSalida({ usuarioId, porEnviar = 0, onSalir }) {
  const [texto, setTexto] = useState('');

  const pedir = async () => {
    let perfil = null;
    try {
      perfil = await obtenerPerfil(usuarioId);
    } catch {
      // Si no se puede leer, tampoco hay nada que mostrar sobre él
    }
    const partes = [porEnviar > 0 ? textoPorEnviar(porEnviar) : '', perfil ? TEXTO_PERFIL : ''].filter(Boolean);
    if (partes.length === 0) onSalir();
    else setTexto(partes.join(' '));
  };

  const aviso = texto ? (
    <View style={styles.salida}>
      <Confirmacion texto={texto} textoConfirmar="Salir" onConfirmar={onSalir} onVolver={() => setTexto('')} />
    </View>
  ) : null;

  return { pedir, aviso };
}

const styles = StyleSheet.create({
  salida: {
    paddingHorizontal: ESPACIO.xl,
    paddingBottom: ESPACIO.md,
    backgroundColor: COLORES.superficie,
  },
});
