/**
 * AutenticacionToken — Práctica de Bearer token, dentro de Cuenta.
 *
 * Inicia sesión contra DummyJSON, guarda el token (SecureStore o memoria),
 * consulta /auth/me, prueba un token inválido y borra la sesión de laboratorio.
 * No cierra la sesión de la tienda (admin / cliente).
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Tarjeta from '../components/ui/Tarjeta';
import {
  borrarToken,
  consultarPerfilProtegido,
  guardarToken,
  iniciarSesion,
  leerToken,
} from '../services/autenticacion';
import { COLORES, ESPACIO, TIPO } from '../theme';

const USUARIO_LABORATORIO = 'emilys';
const CLAVE_LABORATORIO = 'emilyspass';
const TOKEN_INVALIDO = 'token-invalido-de-prueba';

export default function AutenticacionToken() {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [sesion, setSesion] = useState(null); // { token, usuario, medio } o null
  const [revisando, setRevisando] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [estado, setEstado] = useState('inicial'); // inicial | cargando | autorizado | denegado
  const [perfil, setPerfil] = useState(null);
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    let vigente = true;
    leerToken()
      .then((token) => {
        if (!vigente || !token) return;
        setSesion({ token, usuario: null, medio: 'restaurado' });
      })
      .catch(() => {
        if (vigente) setError('No se pudo leer la sesión guardada');
      })
      .finally(() => {
        if (vigente) setRevisando(false);
      });
    return () => {
      vigente = false;
    };
  }, []);

  const entrar = async () => {
    if (!usuario.trim() || !clave) {
      setError('Ingresa el usuario y la contraseña de prueba.');
      return;
    }
    setCargando(true);
    setError('');
    try {
      const obtenida = await iniciarSesion(usuario.trim(), clave);
      const medio = await guardarToken(obtenida.token);
      setClave('');
      setSesion({ token: obtenida.token, usuario: obtenida.usuario, medio });
      setEstado('inicial');
      setPerfil(null);
      setMensaje('');
    } catch (e) {
      setError(e.message || 'No se pudo conectar con la API. Inténtalo de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const consultar = async (token, esPruebaInvalida = false) => {
    setCargando(true);
    setEstado('cargando');
    setPerfil(null);
    setMensaje('');
    setError('');
    try {
      const datos = await consultarPerfilProtegido(token);
      setPerfil(datos);
      setEstado('autorizado');
      setMensaje('El servidor autorizó la solicitud protegida.');
      if (sesion && !sesion.usuario && datos.username) {
        setSesion({
          ...sesion,
          usuario: {
            id: datos.id,
            username: datos.username,
            nombre: `${datos.firstName || ''} ${datos.lastName || ''}`.trim(),
          },
        });
      }
    } catch (e) {
      setEstado('denegado');
      if (e.status === 401 || e.status === 403) {
        setMensaje(
          `Acceso denegado por el servidor (HTTP ${e.status}). ${
            esPruebaInvalida ? 'El token de prueba no es válido.' : 'Tu sesión de laboratorio puede haber caducado.'
          }`
        );
      } else {
        setMensaje(e.message || 'No se pudo completar la solicitud. Revisa la conexión e inténtalo de nuevo.');
      }
    } finally {
      setCargando(false);
    }
  };

  const cerrarLaboratorio = async () => {
    setCargando(true);
    setError('');
    try {
      await borrarToken();
      setSesion(null);
      setEstado('inicial');
      setPerfil(null);
      setMensaje('');
      setClave('');
    } catch {
      setError('No se pudo borrar el token guardado. Vuelve a intentarlo.');
    } finally {
      setCargando(false);
    }
  };

  if (revisando) {
    return (
      <View style={styles.cargando} accessibilityLiveRegion="polite">
        <ActivityIndicator color={COLORES.texto} />
        <Text style={styles.detalle}>Buscando una sesión de laboratorio…</Text>
      </View>
    );
  }

  if (!sesion) {
    return (
      <Tarjeta>
        <Text style={styles.titulo}>Acceso de laboratorio</Text>
        <Text style={styles.detalle}>
          La API autentica las credenciales y devuelve un token. El de la tienda no cambia.
        </Text>
        <Boton
          texto="Usar credenciales de laboratorio"
          variante="fantasma"
          onPress={() => {
            setUsuario(USUARIO_LABORATORIO);
            setClave(CLAVE_LABORATORIO);
            setError('');
          }}
          disabled={cargando}
        />
        <CampoTexto
          etiqueta="Usuario"
          value={usuario}
          onChangeText={setUsuario}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!cargando}
          placeholder="Usuario de DummyJSON"
        />
        <CampoTexto
          etiqueta="Contraseña"
          value={clave}
          onChangeText={setClave}
          secureTextEntry
          autoCapitalize="none"
          editable={!cargando}
        />
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Boton texto="Iniciar sesión" onPress={entrar} cargando={cargando} />
      </Tarjeta>
    );
  }

  const nombreVisible = sesion.usuario?.nombre || sesion.usuario?.username || 'Sesión restaurada';
  const donde =
    sesion.medio === 'seguro'
      ? 'El token está en el almacén seguro del dispositivo y no se muestra.'
      : sesion.medio === 'memoria'
        ? 'En este navegador el token solo vive en memoria: se pierde al recargar.'
        : 'Hay un token guardado. No se muestra en pantalla.';

  return (
    <View>
      <Tarjeta>
        <Text style={styles.rotulo}>Sesión de laboratorio</Text>
        <Text style={styles.titulo}>{nombreVisible}</Text>
        <Text style={styles.detalle}>{donde}</Text>
        <Boton
          texto="Consultar recurso protegido"
          onPress={() => consultar(sesion.token)}
          cargando={cargando && estado === 'cargando'}
          disabled={cargando}
          style={styles.separado}
        />
        <Boton
          texto="Probar token inválido"
          variante="peligro"
          onPress={() => consultar(TOKEN_INVALIDO, true)}
          disabled={cargando}
          style={styles.separado}
        />
      </Tarjeta>

      {estado === 'cargando' ? (
        <Tarjeta>
          <ActivityIndicator color={COLORES.texto} />
          <Text style={styles.detalle}>Consultando API protegida…</Text>
        </Tarjeta>
      ) : null}
      {estado === 'autorizado' ? (
        <Tarjeta style={styles.ok}>
          <Text style={styles.estadoOk} accessibilityLiveRegion="polite">
            Acceso autorizado
          </Text>
          <Text style={styles.detalle}>{mensaje}</Text>
          {perfil ? (
            <Text style={styles.cuerpo}>
              Usuario: {perfil.firstName} {perfil.lastName} (@{perfil.username})
            </Text>
          ) : null}
        </Tarjeta>
      ) : null}
      {estado === 'denegado' ? (
        <Tarjeta style={styles.mal}>
          <Text style={styles.estadoMal} accessibilityLiveRegion="polite">
            Acceso denegado
          </Text>
          <Text style={styles.detalle}>{mensaje}</Text>
        </Tarjeta>
      ) : null}
      {estado === 'inicial' ? (
        <Text style={styles.detalle}>
          Prueba primero el acceso válido y después el token inválido para ver las dos respuestas.
        </Text>
      ) : null}

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Boton
        texto="Cerrar sesión de laboratorio"
        variante="fantasma"
        onPress={cerrarLaboratorio}
        disabled={cargando}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cargando: {
    alignItems: 'center',
    gap: ESPACIO.md,
    paddingVertical: ESPACIO.xxl,
  },
  titulo: {
    ...TIPO.cuerpoFuerte,
    fontSize: 18,
    marginBottom: ESPACIO.sm,
  },
  rotulo: {
    ...TIPO.caption,
    marginBottom: ESPACIO.xs,
  },
  detalle: {
    ...TIPO.detalle,
    lineHeight: 20,
    marginBottom: ESPACIO.md,
  },
  cuerpo: {
    ...TIPO.cuerpo,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 14,
    marginBottom: ESPACIO.md,
  },
  separado: {
    marginBottom: ESPACIO.sm,
  },
  ok: {
    backgroundColor: COLORES.exitoFondo,
    borderColor: COLORES.exito,
  },
  mal: {
    backgroundColor: COLORES.peligroFondo,
    borderColor: COLORES.peligro,
  },
  estadoOk: {
    ...TIPO.cuerpoFuerte,
    color: COLORES.exito,
    marginBottom: ESPACIO.xs,
  },
  estadoMal: {
    ...TIPO.cuerpoFuerte,
    color: COLORES.peligro,
    marginBottom: ESPACIO.xs,
  },
});
