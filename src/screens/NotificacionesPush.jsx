/**
 * NotificacionesPush — Permisos, token Expo y prueba de notificaciones.
 *
 * Uso en Mano Poderosa: el empleado activa los avisos una vez. Desde entonces,
 * cada solicitud registrada muestra una notificación local, y el dueño puede
 * enviarle avisos remotos (push) usando el ExpoPushToken de este celular.
 *
 * Flujo: 1) crear canal y pedir permiso  2) obtener token  3) probar avisos.
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import BotonAjustes from '../components/ui/BotonAjustes';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import Tarjeta from '../components/ui/Tarjeta';
import { ES_WEB, avisosPermitidos, notificarLocal, ocultarToken, registrarParaPush } from '../services/notificaciones';
import { CENTRADO, COLORES, ESPACIO, TIPO } from '../theme';

// Texto y color de la etiqueta según el estado del registro
const ESTADOS = {
  pendiente: { texto: 'Pendiente', tono: 'neutro' },
  ok: { texto: 'Activo', tono: 'exito' },
  error: { texto: 'Error', tono: 'peligro' },
};

// app.config.js anota si este build se compiló con google-services.json (Firebase)
const SIN_FIREBASE = Constants.expoConfig?.extra?.pushConfigurado === false;

const SIN_PEDIR = 'Todavía no se permitieron los avisos';

// onTokenObtenido: NavegadorAdmin registra el token en el servidor para recibir sus avisos
// tokenInicial: el que la app ya registró al entrar (se muestra sin pedirlo otra vez)
export default function NotificacionesPush({ tokenInicial = '', onTokenObtenido }) {
  const [estado, setEstado] = useState('pendiente'); // 'pendiente' | 'ok' | 'error'
  const [mensaje, setMensaje] = useState(SIN_PEDIR);
  const [cargando, setCargando] = useState(false);
  const [bloqueado, setBloqueado] = useState(false); // Permiso negado para siempre
  const [token, setToken] = useState(tokenInicial || '');
  const [tokenVisible, setTokenVisible] = useState(false); // Por defecto se muestra oculto
  const [ultimoAviso, setUltimoAviso] = useState(null); // Última notificación recibida
  const [ultimoToque, setUltimoToque] = useState(null); // Datos de la última notificación tocada
  const [resultadoLocal, setResultadoLocal] = useState('');

  // Escuchamos dos eventos mientras la pantalla está abierta:
  // - recibida: llegó una notificación con la app en primer plano
  // - respuesta: el usuario tocó una notificación
  useEffect(() => {
    if (ES_WEB) return;

    const recibida = Notifications.addNotificationReceivedListener((n) => {
      setUltimoAviso({
        titulo: n.request.content.title || 'Notificación recibida',
        cuerpo: n.request.content.body || '',
        hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    });
    const pulsada = Notifications.addNotificationResponseReceivedListener((r) => {
      setUltimoToque(r.notification.request.content.data || {});
    });

    // Al salir de la pantalla quitamos los listeners para no duplicarlos
    return () => {
      recibida.remove();
      pulsada.remove();
    };
  }, []);

  // Al entrar a la cuenta la app ya pidió el permiso: se muestra lo que se respondió
  useEffect(() => {
    let vigente = true;
    avisosPermitidos().then((permitidos) => {
      if (!vigente || !permitidos) return;
      setEstado((previo) => (previo === 'pendiente' ? 'ok' : previo));
      setMensaje((previo) => (previo === SIN_PEDIR ? 'Los avisos están permitidos en este celular' : previo));
    });
    return () => {
      vigente = false;
    };
  }, []);

  const registrar = async () => {
    setCargando(true);
    const resultado = await registrarParaPush();
    setCargando(false);
    setEstado(resultado.ok ? 'ok' : 'error');
    setMensaje(resultado.mensaje);
    setBloqueado(Boolean(resultado.bloqueado));
    if (resultado.token) {
      setToken(resultado.token);
      onTokenObtenido?.(resultado.token);
    }
  };

  const probarLocal = async () => {
    const resultado = await notificarLocal({
      title: 'Solicitud registrada',
      body: 'Esta es una notificación local de prueba.',
      data: { pantalla: 'misSolicitudes', tipo: 'prueba' },
    });
    setResultadoLocal(resultado.mensaje);
  };

  // En el navegador no hay notificaciones nativas: lo explicamos y listo
  if (ES_WEB) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Encabezado titulo="Avisos" subtitulo="Notificaciones locales y push" />
        <EstadoVacio
          titulo="Disponible solo en Android"
          detalle="Abre la app en un celular Android con la development build para probar las notificaciones."
        />
      </ScrollView>
    );
  }

  const infoEstado = ESTADOS[estado];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Encabezado titulo="Avisos" subtitulo="Notificaciones locales y push" />

      {SIN_FIREBASE ? (
        <Tarjeta plana style={styles.tarjeta}>
          <Text style={[styles.mensaje, styles.error]} accessibilityLiveRegion="polite">
            Esta versión de la app se compiló sin Firebase: los avisos push del servidor no van a llegar. Las
            notificaciones locales sí funcionan.
          </Text>
        </Tarjeta>
      ) : null}

      {/* ---------- Estado del registro ---------- */}
      <Tarjeta style={styles.tarjeta}>
        <View style={styles.fila}>
          <Text style={styles.caption}>Estado</Text>
          <Etiqueta texto={infoEstado.texto} tono={infoEstado.tono} />
        </View>
        <Text
          style={[styles.mensaje, estado === 'error' && styles.error]}
          accessibilityLiveRegion="polite"
        >
          {mensaje}
        </Text>
        {bloqueado ? <BotonAjustes style={styles.ajustes} /> : null}
        <Boton
          texto={token ? 'Volver a obtener token' : 'Solicitar permisos y obtener token'}
          onPress={registrar}
          cargando={cargando}
        />
      </Tarjeta>

      {/* ---------- Token del dispositivo ---------- */}
      <Tarjeta style={styles.tarjeta}>
        <Text style={styles.caption}>Expo Push Token</Text>
        {token ? (
          <>
            {/* selectable permite mantener presionado para copiarlo */}
            <Tarjeta plana style={styles.bloqueToken}>
              <Text style={styles.token} selectable>
                {tokenVisible ? token : ocultarToken(token)}
              </Text>
            </Tarjeta>
            <Text style={styles.detalle}>
              Identifica a este celular en Expo. No es una clave secreta, pero no lo
              compartas públicamente.
            </Text>
            <Boton
              texto={tokenVisible ? 'Ocultar' : 'Mostrar completo'}
              variante="fantasma"
              compacto
              onPress={() => setTokenVisible(!tokenVisible)}
              style={styles.botonIzquierda}
            />
          </>
        ) : (
          <Text style={styles.detalle}>Aún no disponible. Primero solicita los permisos.</Text>
        )}
      </Tarjeta>

      {/* ---------- Prueba local ---------- */}
      <Tarjeta style={styles.tarjeta}>
        <Text style={styles.caption}>Prueba local</Text>
        <Text style={[styles.detalle, styles.separado]}>
          Las solicitudes registradas también disparan este aviso.
        </Text>
        {resultadoLocal ? <Text style={styles.mensaje}>{resultadoLocal}</Text> : null}
        <Boton texto="Probar notificación local" variante="secundario" onPress={probarLocal} />
      </Tarjeta>

      {/* ---------- Último aviso recibido ---------- */}
      <Tarjeta style={styles.tarjeta}>
        <Text style={styles.caption}>Último aviso</Text>
        {ultimoAviso ? (
          <View style={styles.aviso}>
            <View style={styles.fila}>
              <Text style={styles.tituloAviso}>{ultimoAviso.titulo}</Text>
              <Text style={styles.detalle}>{ultimoAviso.hora}</Text>
            </View>
            {ultimoAviso.cuerpo ? <Text style={styles.detalle}>{ultimoAviso.cuerpo}</Text> : null}
          </View>
        ) : (
          <Text style={styles.detalle}>Sin notificaciones todavía.</Text>
        )}
        {ultimoToque ? (
          <Text style={[styles.detalle, styles.datos]} selectable>
            Datos al tocar: {JSON.stringify(ultimoToque)}
          </Text>
        ) : null}
      </Tarjeta>

      {/* ---------- Diferencia local vs push ---------- */}
      <View style={styles.notas}>
        <Text style={styles.nota}>Local: la app programa el aviso en el celular, sin servidor.</Text>
        <Text style={styles.nota}>Push: un servidor lo envía por Expo y Firebase (FCM) usando el token.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { ...CENTRADO, padding: ESPACIO.xl, paddingTop: ESPACIO.xxl },
  tarjeta: { padding: ESPACIO.xl },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.sm },
  caption: { ...TIPO.caption },
  mensaje: { ...TIPO.cuerpo, marginTop: ESPACIO.md, marginBottom: ESPACIO.lg },
  error: { color: COLORES.peligro },
  ajustes: { alignSelf: 'flex-start', marginBottom: ESPACIO.md },
  detalle: { ...TIPO.detalle, fontSize: 14, marginTop: ESPACIO.xs },
  separado: { marginBottom: ESPACIO.lg },
  bloqueToken: { marginTop: ESPACIO.md, marginBottom: ESPACIO.sm, padding: ESPACIO.md },
  token: { ...TIPO.cuerpoFuerte, fontSize: 14, fontVariant: ['tabular-nums'] },
  botonIzquierda: { alignSelf: 'flex-start', marginTop: ESPACIO.sm, marginLeft: -ESPACIO.sm },
  aviso: { marginTop: ESPACIO.md, gap: ESPACIO.xs },
  tituloAviso: { ...TIPO.cuerpoFuerte, flexShrink: 1 },
  datos: { marginTop: ESPACIO.md, fontSize: 12 },
  notas: { gap: ESPACIO.xs, paddingHorizontal: ESPACIO.xs, marginTop: ESPACIO.sm },
  nota: { ...TIPO.detalle, fontSize: 12 },
});
