/**
 * useFoto — Foto elegida con la cámara o la galería, con sus permisos y errores.
 *
 * useFoto(inicial, destino). Devuelve { foto, error, bloqueado, aviso, tomar(), elegir(), quitar(), fijar(uri | funcion) }
 * - foto: URI (local o del servidor) o null
 * - bloqueado: true si el permiso se negó para siempre: solo se cambia en los ajustes
 * - destino / aviso: nombre del formulario; si Android cerró la app con la cámara
 *   abierta, al volver a abrirlo se recupera la foto y "aviso" lo cuenta (ver fotoPendiente)
 * Los errores se devuelven como texto porque Alert no funciona en web.
 */
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';

import { AVISO_FOTO_RECUPERADA, marcarDestino, olvidarDestino, useFotoPendiente } from './fotoPendiente';
import useMontado from './useMontado';

const OPCIONES = {
  mediaTypes: ['images'], // Solo fotos (no videos)
  allowsEditing: true, // Permite recortar la foto
  aspect: [1, 1], // Recorte cuadrado
  quality: 0.5, // Calidad media para que pese menos
};

export default function useFoto(inicial = null, destino = null) {
  const [foto, setFoto] = useState(inicial);
  const [falla, setFalla] = useState({ error: '', bloqueado: false });
  const [aviso, setAviso] = useState('');
  const montado = useMontado();

  useFotoPendiente(destino, (asset) => {
    setFoto(asset.uri);
    setAviso(AVISO_FOTO_RECUPERADA);
  });

  const obtener = async ({ pedirPermiso, abrir, donde }) => {
    try {
      const permiso = await pedirPermiso();
      if (!permiso.granted) {
        const bloqueado = permiso.canAskAgain === false;
        const error = bloqueado
          ? `El permiso para usar ${donde} está bloqueado. Actívalo en los ajustes del celular`
          : `Debes permitir el acceso a ${donde}`;
        if (montado.current) setFalla({ error, bloqueado });
        return;
      }
      marcarDestino(destino);
      const resultado = await abrir(OPCIONES);
      olvidarDestino();
      if (!montado.current || resultado.canceled) return;
      setFoto(resultado.assets[0].uri);
      setFalla({ error: '', bloqueado: false });
      setAviso('');
    } catch (e) {
      // Por ejemplo: el dispositivo no tiene cámara
      console.log(`Error al abrir ${donde}:`, e);
      if (montado.current) setFalla({ error: `No se pudo abrir ${donde}`, bloqueado: false });
    }
  };

  return {
    foto,
    ...falla,
    aviso,
    tomar: () =>
      obtener({
        pedirPermiso: ImagePicker.requestCameraPermissionsAsync,
        abrir: ImagePicker.launchCameraAsync,
        donde: 'la cámara',
      }),
    elegir: () =>
      obtener({
        pedirPermiso: ImagePicker.requestMediaLibraryPermissionsAsync,
        abrir: ImagePicker.launchImageLibraryAsync,
        donde: 'la galería',
      }),
    quitar: () => setFoto(null),
    fijar: setFoto,
  };
}
