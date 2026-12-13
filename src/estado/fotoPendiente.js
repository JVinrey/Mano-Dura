/**
 * fotoPendiente — Recupera la foto si Android cerró la pantalla de la app mientras
 * la cámara o la galería estaban abiertas.
 *
 * Con poca memoria Android puede destruir la actividad de la app mientras la cámara
 * está en primer plano. Al volver, la pantalla se dibuja de cero (se pierde lo que
 * estaba en memoria de React) y la foto queda guardada en expo-image-picker:
 * ImagePicker.getPendingResultAsync() la entrega una sola vez.
 *
 * Para no darle la foto al formulario equivocado, antes de abrir la cámara se anota
 * quién la pidió (marcarDestino) y solo ese formulario la recupera al volver a abrirse.
 * Límite: si Android cerró también el proceso, se pierden la anotación y la foto
 * (ni la app ni expo-image-picker la conservan); hay que tomarla de nuevo.
 */
import * as ImagePicker from 'expo-image-picker';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import useFuncionEstable from './useFuncionEstable';

let destinoPendiente = null;

/** Quién espera la foto que se está por tomar o elegir ('perfil', 'comprobante', ...). */
export function marcarDestino(destino) {
  destinoPendiente = destino;
}

/** La cámara o la galería respondió normalmente: no queda nada pendiente. */
export function olvidarDestino() {
  destinoPendiente = null;
}

export const AVISO_FOTO_RECUPERADA = 'Recuperamos la foto que elegiste antes de que el celular cerrara la app.';

/**
 * Si la foto pendiente era para "destino", llama a alRecuperar(asset) una vez al montar.
 */
export function useFotoPendiente(destino, alRecuperar) {
  const entregar = useFuncionEstable(alRecuperar);
  useEffect(() => {
    if (Platform.OS !== 'android' || !destino || destinoPendiente !== destino) return undefined;
    let vigente = true;
    ImagePicker.getPendingResultAsync()
      .then((resultado) => {
        if (destinoPendiente === destino) destinoPendiente = null;
        const asset = resultado && !resultado.canceled ? resultado.assets?.[0] : null;
        if (vigente && asset?.uri) entregar(asset);
      })
      .catch((e) => console.log('No se pudo recuperar la foto pendiente:', e));
    return () => {
      vigente = false;
    };
  }, [destino, entregar]);
}
