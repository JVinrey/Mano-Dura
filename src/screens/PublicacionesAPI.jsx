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
import { URL_FALLA, URL_PUBLICACIONES, consultarPublicaciones } from '../services/publicaciones';
import { COLORES, ESPACIO, TIPO } from '../theme';

export default function PublicacionesAPI() {
  const [estado, setEstado] = useState('cargando'); // 'cargando' | 'exito' | 'error'
  const [publicaciones, setPublicaciones] = useState([]);
  const [mensajeError, setMensajeError] = useState('');
  const [registro, setRegistro] = useState(null);
  const [usarFalla, setUsarFalla] = useState(false);
  const [intento, setIntento] = useState(1); // Al cambiar, se repite la consulta

  // try / catch / finally: la carga siempre termina, haya datos o un fallo.
  useEffect(() => {
    let vigente = true;
    const url = usarFalla ? URL_FALLA : URL_PUBLICACIONES;
    const tecnico = { destino: '', resultado: '', detalle: '' };

    async function consultar() {
      try {
        const datos = await consultarPublicaciones(url);
        if (!vigente) return;
        setPublicaciones(Array.isArray(datos) ? datos : []);
        setMensajeError('');
        setEstado('exito');
        tecnico.resultado = 'correcta';
        tecnico.detalle = `${Array.isArray(datos) ? datos.length : 0} registros`;
      } catch (error) {
        if (!vigente) return;
        setPublicaciones([]);
        setMensajeError(error.message);
        setEstado('error');
        tecnico.resultado = 'fallo';
        tecnico.detalle = error.registro
          ? `${error.registro.tipo}${error.registro.codigo ? ` ${error.registro.codigo}` : ''}${error.registro.nombre ? ` ${error.registro.nombre}` : ''}`
          : error.name || 'Error';
        tecnico.destino = error.registro?.destino || '';
      } finally {
        if (!vigente) return;
        if (!tecnico.destino) {
          try {
            tecnico.destino = new URL(url).host;
          } catch {
            tecnico.destino = 'destino desconocido';
          }
        }
        setRegistro(tecnico);
      }
    }

    consultar();
    return () => {
      vigente = false;
    };
  }, [intento, usarFalla]);

  const reintentar = () => {
    setUsarFalla(false);
    setEstado('cargando');
    setIntento((n) => n + 1);
  };

  const simularFalla = () => {
    setUsarFalla(true);
    setEstado('cargando');
    setIntento((n) => n + 1);
  };

  const cabecera = (
    <View>
      <Encabezado titulo="Publicaciones" subtitulo="Información obtenida de una API externa" />
      <View style={styles.acciones}>
        <Boton
          texto="Reintentar"
          onPress={reintentar}
          disabled={estado === 'cargando'}
          style={styles.boton}
        />
        <Boton
          texto="Simular falla"
          variante="secundario"
          onPress={simularFalla}
          disabled={estado === 'cargando'}
          style={styles.boton}
        />
      </View>
      {registro ? (
        <Text style={styles.registro} accessibilityLiveRegion="polite">
          Registro: {registro.resultado} · {registro.destino}
          {registro.detalle ? ` · ${registro.detalle}` : ''}
        </Text>
      ) : null}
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
  acciones: {
    flexDirection: 'row',
    gap: ESPACIO.sm,
    marginBottom: ESPACIO.md,
  },
  boton: {
    flex: 1,
  },
  registro: {
    ...TIPO.detalle,
    color: COLORES.texto,
    marginBottom: ESPACIO.md,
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
