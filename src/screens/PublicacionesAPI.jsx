/**
 * PublicacionesAPI — Consulta una API pública y muestra sus registros.
 *
 * La pantalla siempre está en uno de estos tres estados:
 * - 'cargando': la petición está en curso
 * - 'exito': llegaron los datos y se muestran en la lista
 * - 'error': falló la conexión o el servidor; se explica qué pasó
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Tarjeta from '../components/ui/Tarjeta';
import { COLORES, ESPACIO, TIPO } from '../theme';

// _limit=5 le pide al servidor solo cinco registros
const URL_API = 'https://jsonplaceholder.typicode.com/posts?_limit=5';

/**
 * Pide las publicaciones al servidor. Devuelve la lista o lanza un error
 * con un mensaje que se puede mostrar al usuario.
 */
async function obtenerPublicaciones() {
  let respuesta;
  try {
    respuesta = await fetch(URL_API);
  } catch {
    // fetch solo falla por sí mismo cuando no logra conectarse
    throw new Error('No hay conexión con el servidor. Revisa tu internet y vuelve a consultar.');
  }

  // Un 404 o un 500 NO hacen fallar a fetch: hay que revisar "ok" a mano
  if (!respuesta.ok) {
    throw new Error(`El servidor respondió con un error (código ${respuesta.status}).`);
  }
  return respuesta.json(); // Convierte el texto JSON en un array de JavaScript
}

export default function PublicacionesAPI() {
  const [estado, setEstado] = useState('cargando'); // 'cargando' | 'exito' | 'error'
  const [publicaciones, setPublicaciones] = useState([]);
  const [mensajeError, setMensajeError] = useState('');
  const [intento, setIntento] = useState(1); // Al cambiar, se repite la consulta

  // Se ejecuta al abrir la pantalla y cada vez que cambia "intento"
  useEffect(() => {
    let vigente = true; // Pasa a false si el usuario sale antes de que llegue la respuesta

    obtenerPublicaciones()
      .then((datos) => {
        if (!vigente) return;
        setPublicaciones(datos);
        setEstado('exito');
      })
      .catch((error) => {
        if (!vigente) return;
        setMensajeError(error.message);
        setEstado('error');
      });

    return () => {
      vigente = false;
    };
  }, [intento]);

  const volverAConsultar = () => {
    setEstado('cargando');
    setIntento(intento + 1);
  };

  const cabecera = (
    <View>
      <Encabezado titulo="Publicaciones" subtitulo="Información obtenida de una API externa" />
      <Boton
        texto="Volver a consultar"
        onPress={volverAConsultar}
        disabled={estado === 'cargando'} // Evita enviar dos consultas a la vez
        style={styles.boton}
      />
      {estado === 'exito' ? (
        <Text style={styles.resultados}>{publicaciones.length} publicaciones</Text>
      ) : null}
    </View>
  );

  return (
    <FlatList
      // Solo hay tarjetas en éxito; en carga y error se muestra ListEmptyComponent
      data={estado === 'exito' ? publicaciones : []}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={cabecera}
      contentContainerStyle={styles.lista}
      ListEmptyComponent={
        <View accessibilityLiveRegion="polite">
          {estado === 'cargando' ? (
            <EstadoVacio titulo="Consultando publicaciones...">
              <ActivityIndicator color={COLORES.primario} />
            </EstadoVacio>
          ) : estado === 'error' ? (
            <EstadoVacio titulo="No se pudo consultar" detalle={mensajeError} />
          ) : (
            <EstadoVacio titulo="No hay publicaciones" />
          )}
        </View>
      }
      renderItem={({ item }) => (
        <Tarjeta style={styles.tarjeta}>
          <Text style={styles.numero}>Publicación {item.id}</Text>
          <Text style={styles.titulo}>{item.title}</Text>
          <Text style={styles.cuerpo}>{item.body}</Text>
        </Tarjeta>
      )}
    />
  );
}

const styles = StyleSheet.create({
  lista: {
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
  },
  boton: {
    marginBottom: ESPACIO.xl,
  },
  resultados: {
    ...TIPO.caption,
    marginBottom: ESPACIO.md,
  },
  tarjeta: {
    gap: ESPACIO.xs,
  },
  numero: {
    ...TIPO.detalle,
  },
  titulo: {
    ...TIPO.cuerpoFuerte,
  },
  cuerpo: {
    ...TIPO.detalle,
  },
});
