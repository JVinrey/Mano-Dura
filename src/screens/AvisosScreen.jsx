/**
 * AvisosScreen — Avisos de la tienda en este celular (administrador).
 *
 * Antes era la pantalla de prueba del taller de notificaciones (token, prueba local);
 * ahora muestra solo lo que sirve para atender la tienda:
 * 1. Si los avisos están activos en este celular, con "Activar avisos" (o "Abrir
 *    ajustes" si el sistema ya no vuelve a preguntar).
 * 2. Qué avisos recibe el administrador.
 * 3. Los avisos que llegaron en esta sesión: tocarlos lleva a su pantalla.
 *
 * El registro del celular en el servidor sigue igual por debajo: al activar se
 * obtiene el ExpoPushToken y se entrega con onTokenObtenido (no se muestra).
 *
 * Props:
 * - tokenInicial: token que la app ya registró al entrar ('' si no pudo)
 * - onTokenObtenido(token): lo registra en el servidor
 * - avisos: [{ id, titulo, cuerpo, datos, recibidoEn }] (useHistorialAvisos)
 * - onAbrirAviso(datos): lleva a la pantalla del aviso
 */
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import BotonAjustes from '../components/ui/BotonAjustes';
import Encabezado from '../components/ui/Encabezado';
import Etiqueta from '../components/ui/Etiqueta';
import Tarjeta from '../components/ui/Tarjeta';
import { ES_WEB, avisosPermitidos, registrarParaPush } from '../services/notificaciones';
import { CENTRADO, COLORES, ESPACIO, LINEA, RADIO, TIPO, ZONA_TACTIL } from '../theme';

// app.config.js anota si este build se compiló con google-services.json (Firebase)
const SIN_FIREBASE = Constants.expoConfig?.extra?.pushConfigurado === false;

// Lo que el servidor le avisa al administrador
export const AVISOS_ADMIN = [
  { tipo: 'reserva_nueva', titulo: 'Pedidos nuevos', detalle: 'Cuando un cliente envía una solicitud.' },
  { tipo: 'pago_nuevo', titulo: 'Comprobantes por revisar', detalle: 'Cuando un cliente sube un comprobante de pago.' },
  {
    tipo: 'productos_por_vencer',
    titulo: 'Productos por vencer',
    detalle: 'Una vez al día, si hay productos con stock que vencen pronto o ya vencieron.',
  },
];

// Texto, tono y explicación de cada estado de los avisos en este celular
const ESTADOS = {
  revisando: { texto: 'Revisando', tono: 'neutro', detalle: 'Revisando los permisos del celular…' },
  activos: { texto: 'Activos', tono: 'exito', detalle: 'Te llegan aunque la app esté cerrada.' },
  sinRegistrar: {
    texto: 'Sin registrar',
    tono: 'aviso',
    detalle: 'Los avisos están permitidos, pero este celular todavía no quedó registrado en la tienda.',
  },
  apagados: { texto: 'Desactivados', tono: 'neutro', detalle: 'Actívalos para enterarte de los pedidos al momento.' },
  bloqueados: {
    texto: 'Bloqueados',
    tono: 'peligro',
    detalle: 'El celular no deja mostrar avisos de esta app. Actívalos en los ajustes.',
  },
};

const hora = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function AvisosScreen({ tokenInicial = '', onTokenObtenido, avisos = [], onAbrirAviso }) {
  const [estado, setEstado] = useState('revisando'); // clave de ESTADOS
  const [registrado, setRegistrado] = useState(Boolean(tokenInicial));
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState('');

  // Lo que ya respondió la persona (la app pide el permiso al entrar)
  useEffect(() => {
    if (ES_WEB) return undefined;
    let vigente = true;
    avisosPermitidos().then((permitidos) => {
      if (vigente) setEstado((previo) => (previo === 'revisando' ? (permitidos ? 'activos' : 'apagados') : previo));
    });
    return () => {
      vigente = false;
    };
  }, []);

  const activar = async () => {
    setActivando(true);
    setError('');
    const resultado = await registrarParaPush();
    setActivando(false);
    if (resultado.ok) {
      setEstado('activos');
      setRegistrado(true);
      onTokenObtenido?.(resultado.token);
    } else if (resultado.bloqueado) {
      setEstado('bloqueados');
    } else {
      // El detalle técnico va al registro; a la persona, qué hacer
      console.log('No se pudieron activar los avisos:', resultado.mensaje);
      setEstado((previo) => (previo === 'revisando' ? 'apagados' : previo));
      setError('No se pudieron activar los avisos. Revisa tu conexión e intenta de nuevo.');
    }
  };

  const clave = estado === 'activos' && !registrado ? 'sinRegistrar' : estado;
  const info = ESTADOS[clave];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Encabezado titulo="Avisos" subtitulo="Lo que te avisa la tienda en este celular" />

      {/* ---------- Estado en este celular ---------- */}
      <Tarjeta style={styles.tarjeta}>
        {ES_WEB ? (
          <Text style={styles.cuerpo}>
            En el navegador no llegan avisos. Instala la app en tu celular Android para recibirlos al momento.
          </Text>
        ) : (
          <>
            <View style={styles.fila}>
              <Text style={styles.subtitulo} accessibilityRole="header">
                En este celular
              </Text>
              <Etiqueta texto={info.texto} tono={info.tono} />
            </View>
            <Text style={styles.cuerpo} accessibilityLiveRegion="polite">
              {info.detalle}
            </Text>
            {SIN_FIREBASE ? (
              <Text style={[styles.cuerpo, styles.peligro]}>
                Esta versión de la app se compiló sin Firebase: los avisos de la tienda no van a llegar.
              </Text>
            ) : null}
            {error ? (
              <Text style={[styles.cuerpo, styles.peligro]} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            {clave === 'bloqueados' ? <BotonAjustes style={styles.alInicio} /> : null}
            {clave === 'apagados' || clave === 'sinRegistrar' ? (
              <Boton
                texto={clave === 'apagados' ? 'Activar avisos' : 'Registrar este celular'}
                onPress={activar}
                cargando={activando}
              />
            ) : null}
          </>
        )}
      </Tarjeta>

      {/* ---------- Qué avisos recibe ---------- */}
      <Text style={styles.caption}>Qué te avisamos</Text>
      <Tarjeta style={styles.lista}>
        {AVISOS_ADMIN.map((aviso, indice) => (
          <View key={aviso.tipo} style={[styles.tipo, indice > 0 && styles.conLinea]}>
            <Text style={styles.tituloAviso}>{aviso.titulo}</Text>
            <Text style={styles.detalle}>{aviso.detalle}</Text>
          </View>
        ))}
      </Tarjeta>

      {/* ---------- Recibidos en esta sesión (en el navegador no llegan) ---------- */}
      {ES_WEB ? null : <Text style={styles.caption}>Recibidos · {avisos.length}</Text>}
      {ES_WEB ? null : avisos.length === 0 ? (
        <Tarjeta plana>
          <Text style={styles.detalle}>Todavía no llegaron avisos desde que abriste la sesión.</Text>
        </Tarjeta>
      ) : (
        avisos.map((aviso) => (
          <Pressable
            key={aviso.id}
            onPress={() => onAbrirAviso?.(aviso.datos)}
            style={({ pressed }) => [styles.recibido, pressed && styles.presionado]}
            accessibilityRole="button"
            accessibilityLabel={`${aviso.titulo}. ${aviso.cuerpo} Recibido a las ${hora(aviso.recibidoEn)}. Toca para verlo`}
          >
            <View style={styles.fila}>
              <Text style={styles.tituloAviso} numberOfLines={2}>
                {aviso.titulo}
              </Text>
              <Text style={styles.detalle}>{hora(aviso.recibidoEn)}</Text>
            </View>
            {aviso.cuerpo ? <Text style={styles.detalle}>{aviso.cuerpo}</Text> : null}
            <Text style={styles.ver}>Ver ›</Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { ...CENTRADO, padding: ESPACIO.xl, paddingTop: ESPACIO.xxl },
  tarjeta: { padding: ESPACIO.xl, marginBottom: ESPACIO.xl, gap: ESPACIO.md },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.sm },
  subtitulo: { ...TIPO.cuerpoFuerte, fontSize: 17 },
  cuerpo: { ...TIPO.cuerpo, lineHeight: 21 },
  peligro: { color: COLORES.peligro },
  alInicio: { alignSelf: 'flex-start' },
  caption: { ...TIPO.caption, marginBottom: ESPACIO.md },
  lista: { paddingVertical: ESPACIO.xs, marginBottom: ESPACIO.xl },
  tipo: { paddingVertical: ESPACIO.md, gap: 2 },
  conLinea: { borderTopWidth: LINEA, borderTopColor: COLORES.borde },
  tituloAviso: { ...TIPO.cuerpoFuerte, flexShrink: 1 },
  detalle: { ...TIPO.detalle, lineHeight: 19 },
  recibido: {
    minHeight: ZONA_TACTIL,
    backgroundColor: COLORES.superficie,
    borderWidth: LINEA,
    borderColor: COLORES.borde,
    borderRadius: RADIO.md,
    padding: ESPACIO.lg,
    marginBottom: ESPACIO.md,
    gap: ESPACIO.xs,
  },
  presionado: { opacity: 0.7 },
  ver: { ...TIPO.detalle, color: COLORES.texto, fontWeight: '600' },
});
