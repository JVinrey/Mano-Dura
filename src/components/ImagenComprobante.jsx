/**
 * ImagenComprobante — Muestra la captura privada de un comprobante.
 *
 * El archivo es privado: el servidor solo lo entrega con el token de la sesión.
 * - Android/iOS: primero pregunta el tipo (HEAD) y luego usa <Image> con el
 *   encabezado Authorization.
 * - Web: <img> no puede enviar encabezados, así que se descarga con fetch y se
 *   muestra como URL "blob:" (se libera al salir).
 * - PDF: no se previsualiza; "Abrir PDF" lo descarga con la sesión y lo abre con el
 *   visor del sistema (en web, en otra pestaña). Ver useAbrirPdf.
 * - Si no se pudo cargar (sin red, por ejemplo), "Reintentar" la pide de nuevo.
 *
 * Props:
 * - url: URL absoluta del archivo (o null)
 * - tamano: alto de la vista previa (por defecto 180)
 */
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import useAbrirPdf from '../estado/useAbrirPdf';
import { encabezadosArchivo, pedirArchivo } from '../services/api';
import { COLORES, ESPACIO, RADIO, TIPO } from '../theme';
import Boton from './ui/Boton';

const ES_WEB = Platform.OS === 'web';

export default function ImagenComprobante({ url, tamano = 180 }) {
  // Resultado de la última carga: { url, estado: 'imagen' | 'pdf' | 'error', fuente }.
  // Mientras la URL no coincide con la del resultado, se muestra "cargando".
  const [resultado, setResultado] = useState(null);
  const [intento, setIntento] = useState(0); // Cambia con "Reintentar" para volver a cargarla
  const vigenteAqui = resultado && resultado.url === url && resultado.intento === intento;
  const estado = !url ? 'error' : vigenteAqui ? resultado.estado : 'cargando';
  const fuente = vigenteAqui ? resultado.fuente : null;
  const pdf = useAbrirPdf();

  useEffect(() => {
    if (!url) return undefined;
    let vigente = true; // evita actualizar el estado si el componente ya se desmontó
    let urlBlob = null;
    const terminar = (nuevoEstado, nuevaFuente = null) => {
      if (vigente) setResultado({ url, intento, estado: nuevoEstado, fuente: nuevaFuente });
    };

    const cargar = async () => {
      try {
        if (ES_WEB) {
          const { tipo, blob } = await pedirArchivo(url);
          if (!vigente) return;
          if (tipo === 'application/pdf') {
            terminar('pdf');
            return;
          }
          urlBlob = URL.createObjectURL(blob);
          terminar('imagen', { uri: urlBlob });
        } else {
          const { tipo } = await pedirArchivo(url, { metodo: 'HEAD' });
          if (tipo === 'application/pdf') {
            terminar('pdf');
            return;
          }
          // Arreglo y no objeto: en Android, Image solo envía los encabezados si la fuente es una lista
          terminar('imagen', [{ uri: url, headers: encabezadosArchivo() }]);
        }
      } catch (e) {
        console.log('No se pudo cargar el comprobante:', e);
        terminar('error');
      }
    };
    cargar();

    return () => {
      vigente = false;
      if (urlBlob) URL.revokeObjectURL(urlBlob);
    };
  }, [url, intento]);

  if (estado === 'imagen' && fuente) {
    return (
      <Image
        source={fuente}
        style={[styles.marco, { height: tamano }]}
        resizeMode="contain"
        accessibilityLabel="Captura del comprobante"
        onError={() => setResultado({ url, intento, estado: 'error', fuente: null })}
      />
    );
  }

  const textos = {
    cargando: 'Cargando captura…',
    pdf: 'PDF',
    error: 'No se pudo mostrar la captura',
  };
  return (
    <View style={[styles.marco, styles.vacio, { minHeight: estado === 'pdf' ? 72 : tamano / 2 }]}>
      <Text style={estado === 'pdf' ? styles.textoPdf : styles.texto}>{textos[estado]}</Text>
      {estado === 'pdf' ? (
        <>
          <Text style={styles.texto}>Documento PDF (sin vista previa)</Text>
          <Boton
            texto="Abrir PDF"
            variante="secundario"
            compacto
            onPress={() => {
              pdf.abrir(url, `comprobante-${url.split('/').pop().replace(/[^\w-]/g, '')}`);
            }}
            cargando={pdf.abriendo}
            accessibilityLabel="Abrir el comprobante en PDF"
          />
          {pdf.error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {pdf.error}
            </Text>
          ) : null}
        </>
      ) : null}
      {estado === 'error' && url ? (
        <Boton
          texto="Reintentar"
          variante="secundario"
          compacto
          onPress={() => setIntento((n) => n + 1)}
          accessibilityLabel="Reintentar cargar la captura"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  marco: {
    width: '100%',
    borderRadius: RADIO.sm,
    backgroundColor: COLORES.relleno,
    marginTop: ESPACIO.md,
  },
  vacio: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: ESPACIO.xs,
    padding: ESPACIO.sm,
  },
  texto: {
    ...TIPO.detalle,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 13,
    textAlign: 'center',
  },
  textoPdf: {
    ...TIPO.cuerpoFuerte,
    letterSpacing: 2,
  },
});
