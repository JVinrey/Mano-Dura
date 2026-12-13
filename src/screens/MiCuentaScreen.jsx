/**
 * MiCuentaScreen — Deuda, comprobantes e historial del cliente (pestaña "Mi cuenta").
 *
 * No confundir con el botón "Cuenta" de la barra superior (perfil local).
 *
 * Props:
 * - cuenta: { deuda, limiteCredito, movimientos } (null si todavía no se cargó)
 * - comprobantes: comprobantes propios ({ id, monto, estado, motivoRechazo, nota, creadoEn })
 * - onSubirComprobante: función ({ imagen, monto, nota }) que devuelve una promesa con
 *   '' si se guardó o el texto del error
 * - sinConexion: true si la última comunicación con el servidor falló
 * - guardando: true mientras se envía (bloquea el botón)
 * - mensaje / onCerrarMensaje: aviso de la última acción
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 *
 * Reglas (las aplica el servidor):
 * - Un comprobante no es un pago hasta que la tienda lo aprueba: la deuda no cambia antes.
 * - Si la deuda supera el límite de crédito, no se pueden hacer nuevas solicitudes.
 */
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import HistorialMovimientos from '../components/HistorialMovimientos';
import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import BotonAjustes from '../components/ui/BotonAjustes';
import CampoTexto from '../components/ui/CampoTexto';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import NotaConexion from '../components/ui/NotaConexion';
import Tarjeta from '../components/ui/Tarjeta';
import { AVISO_FOTO_RECUPERADA, marcarDestino, olvidarDestino, useFotoPendiente } from '../estado/fotoPendiente';
import { useCuidarCambios } from '../navegacion/salidaCuidada';
import { CENTRADO, COLORES, ESPACIO, LINEA, RADIO, TIPO, formatearPrecio } from '../theme';
import {
  ESTADOS_PAGO,
  TEXTO_ESTADO_PAGO,
  TONO_ESTADO_PAGO,
  creditoDisponible,
  ordenarComprobantes,
  reservasBloqueadas,
  validarMonto,
} from '../utils/cuenta';
import { formatearFechaHora } from '../utils/solicitudes';

// El servidor acepta archivos de hasta 5 MB
const TAMANO_MAXIMO = 5 * 1024 * 1024;
const OPCIONES_IMAGEN = { mediaTypes: ['images'], quality: 0.6 };

export default function MiCuentaScreen({
  cuenta,
  comprobantes,
  onSubirComprobante,
  sinConexion = false,
  guardando = false,
  mensaje,
  onCerrarMensaje,
  refrescando = false,
  onRefrescar,
}) {
  // Formulario "Subir comprobante"
  const [imagen, setImagen] = useState(null); // { uri, tipo, archivoWeb }
  const [monto, setMonto] = useState('');
  const [nota, setNota] = useState('');
  const [errorMonto, setErrorMonto] = useState('');
  const [error, setError] = useState(''); // Error general (permiso, archivo o servidor)
  const [bloqueado, setBloqueado] = useState(false); // Permiso negado para siempre: solo en ajustes
  const [avisoFoto, setAvisoFoto] = useState('');
  useCuidarCambios(() => imagen || monto.trim() || nota.trim());

  const deuda = cuenta?.deuda ?? 0;
  const limite = cuenta?.limiteCredito ?? 0;
  const sinCredito = reservasBloqueadas(deuda, limite);
  const porAprobar = comprobantes.filter((p) => p.estado === ESTADOS_PAGO.POR_APROBAR).length;

  // Guarda la imagen elegida (con su tipo y, en web, el File para subirlo)
  const usarResultado = (resultado) => {
    if (resultado.canceled || !resultado.assets?.length) return;
    const asset = resultado.assets[0];
    if (asset.fileSize && asset.fileSize > TAMANO_MAXIMO) {
      setError('La imagen pesa más de 5 MB. Elige otra o recórtala');
      return;
    }
    setImagen({ uri: asset.uri, tipo: asset.mimeType || null, archivoWeb: asset.file || null });
    setError('');
  };

  // Si Android cerró la app con la cámara abierta, la captura se recupera aquí
  useFotoPendiente('comprobante', (asset) => {
    usarResultado({ canceled: false, assets: [asset] });
    setAvisoFoto(AVISO_FOTO_RECUPERADA);
  });

  const obtener = async ({ pedirPermiso, abrir, donde }) => {
    setBloqueado(false);
    try {
      const permiso = await pedirPermiso();
      if (!permiso.granted) {
        const paraSiempre = permiso.canAskAgain === false;
        setBloqueado(paraSiempre);
        setError(
          paraSiempre
            ? `El permiso para usar ${donde} está bloqueado. Actívalo en los ajustes del celular`
            : `Debes permitir el acceso a ${donde}`
        );
        return;
      }
      marcarDestino('comprobante');
      const resultado = await abrir(OPCIONES_IMAGEN);
      olvidarDestino();
      setAvisoFoto('');
      usarResultado(resultado);
    } catch (e) {
      console.log(`Error al abrir ${donde}:`, e);
      setError(`No se pudo abrir ${donde}`);
    }
  };

  const elegirDeGaleria = () =>
    obtener({
      pedirPermiso: ImagePicker.requestMediaLibraryPermissionsAsync,
      abrir: ImagePicker.launchImageLibraryAsync,
      donde: 'la galería',
    });

  const tomarFoto = () =>
    obtener({
      pedirPermiso: ImagePicker.requestCameraPermissionsAsync,
      abrir: ImagePicker.launchCameraAsync,
      donde: 'la cámara',
    });

  const enviar = async () => {
    if (guardando) return;
    const { valor, error: problemaMonto } = validarMonto(monto);
    setErrorMonto(problemaMonto);
    if (!imagen) {
      setError('Elige la captura del comprobante');
      return;
    }
    if (problemaMonto) return;
    setError('');
    const problema = await onSubirComprobante({ imagen, monto: valor, nota: nota.trim() });
    if (problema) {
      setError(problema);
      return;
    }
    setImagen(null);
    setMonto('');
    setNota('');
  };

  const lista = ordenarComprobantes(comprobantes);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={onRefrescar} />}
    >
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      <Encabezado titulo="Mi cuenta" subtitulo="Tu deuda con la tienda y tus pagos" />

      {/* ---------- Resumen de la deuda ---------- */}
      <Tarjeta style={styles.resumen}>
        <Text style={styles.caption}>Deuda actual</Text>
        <Text style={styles.deuda} accessibilityLabel={`Deuda actual ${deuda.toFixed(2)} dólares`}>
          {formatearPrecio(deuda)}
        </Text>
        <View style={styles.filaLimite}>
          <Text style={styles.detalle}>Límite de crédito {formatearPrecio(limite)}</Text>
          <Text style={styles.detalle}>Disponible {formatearPrecio(creditoDisponible(deuda, limite))}</Text>
        </View>
        {sinCredito ? (
          <View style={styles.bloqueo}>
            <Etiqueta texto="Solicitudes bloqueadas" tono="peligro" />
            <Text style={styles.textoBloqueo}>
              Tu deuda supera el límite de crédito. Sube un comprobante y, cuando la tienda lo apruebe, podrás
              volver a hacer solicitudes.
            </Text>
          </View>
        ) : (
          <Etiqueta texto="Puedes hacer solicitudes" tono="exito" />
        )}
        {porAprobar > 0 ? (
          <Text style={styles.detalle}>
            {porAprobar === 1 ? '1 comprobante espera' : `${porAprobar} comprobantes esperan`} aprobación: la
            deuda baja cuando la tienda lo aprueba.
          </Text>
        ) : null}
      </Tarjeta>

      {/* ---------- Subir comprobante ---------- */}
      <Text style={styles.tituloSeccion}>Subir comprobante</Text>
      <Tarjeta style={styles.formulario}>
        <View style={styles.filaFoto}>
          {imagen ? (
            <Image source={{ uri: imagen.uri }} style={styles.vistaPrevia} accessibilityLabel="Vista previa del comprobante" />
          ) : (
            <View style={[styles.vistaPrevia, styles.vistaPreviaVacia]} accessible={false}>
              <Text style={styles.textoSinFoto}>Sin captura</Text>
            </View>
          )}
          <View style={styles.botonesFoto}>
            <Boton texto="Galería" variante="secundario" onPress={elegirDeGaleria} compacto />
            <Boton texto="Cámara" variante="secundario" onPress={tomarFoto} compacto />
            {imagen ? <Boton texto="Quitar" variante="fantasma" onPress={() => setImagen(null)} compacto /> : null}
          </View>
        </View>
        <CampoTexto
          etiqueta="Monto pagado"
          placeholder="0.00"
          value={monto}
          onChangeText={(texto) => {
            setMonto(texto);
            if (errorMonto) setErrorMonto('');
          }}
          keyboardType="decimal-pad"
          error={errorMonto}
        />
        <CampoTexto
          etiqueta="Nota · opcional"
          placeholder="Ej.: transferencia Banco Pichincha"
          value={nota}
          onChangeText={setNota}
          maxLength={300}
        />
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        {error && bloqueado ? <BotonAjustes style={styles.ajustes} /> : null}
        {avisoFoto && imagen ? <Text style={styles.detalle}>{avisoFoto}</Text> : null}
        <NotaConexion visible={sinConexion} />
        <Boton texto="Enviar comprobante" onPress={enviar} cargando={guardando} />
      </Tarjeta>

      {/* ---------- Mis comprobantes ---------- */}
      <Text style={styles.tituloSeccion}>Mis comprobantes · {comprobantes.length}</Text>
      {lista.length === 0 ? (
        <Tarjeta plana>
          <Text style={styles.detalle}>Todavía no has subido comprobantes.</Text>
        </Tarjeta>
      ) : (
        lista.map((p) => (
          <Tarjeta key={p.id}>
            <View style={styles.filaComprobante}>
              <View style={styles.info}>
                <Text style={styles.montoComprobante}>{formatearPrecio(p.monto)}</Text>
                <Text style={styles.detalle}>{p.creadoEn ? formatearFechaHora(p.creadoEn) : ''}</Text>
              </View>
              <Etiqueta texto={TEXTO_ESTADO_PAGO[p.estado] || p.estado} tono={TONO_ESTADO_PAGO[p.estado] || 'neutro'} />
            </View>
            {p.nota ? <Text style={styles.detalle}>Nota: {p.nota}</Text> : null}
            {p.estado === ESTADOS_PAGO.RECHAZADO && p.motivoRechazo ? (
              <Text style={styles.motivo}>Motivo: {p.motivoRechazo}</Text>
            ) : null}
          </Tarjeta>
        ))
      )}

      {/* ---------- Historial ---------- */}
      <Text style={styles.tituloSeccion}>Movimientos</Text>
      {cuenta ? (
        <HistorialMovimientos movimientos={cuenta.movimientos} />
      ) : (
        <EstadoVacio titulo="No se pudo leer tu cuenta" detalle="Desliza hacia abajo para intentar de nuevo." />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    ...CENTRADO,
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
  },
  resumen: {
    gap: ESPACIO.sm,
    padding: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  caption: {
    ...TIPO.caption,
  },
  deuda: {
    ...TIPO.numeroGrande,
  },
  filaLimite: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: ESPACIO.sm,
    paddingBottom: ESPACIO.sm,
    borderBottomWidth: LINEA,
    borderBottomColor: COLORES.borde,
  },
  bloqueo: {
    gap: ESPACIO.sm,
  },
  textoBloqueo: {
    color: COLORES.peligro,
    fontSize: 14,
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  tituloSeccion: {
    ...TIPO.caption,
    marginBottom: ESPACIO.md,
  },
  formulario: {
    padding: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  filaFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.lg,
    marginBottom: ESPACIO.xl,
  },
  vistaPrevia: {
    width: 72,
    height: 72,
    borderRadius: RADIO.md,
  },
  vistaPreviaVacia: {
    backgroundColor: COLORES.relleno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoSinFoto: {
    fontSize: 11,
    color: COLORES.textoSuave,
  },
  botonesFoto: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ESPACIO.sm,
  },
  error: {
    color: COLORES.peligro,
    marginBottom: ESPACIO.lg,
  },
  ajustes: {
    alignSelf: 'flex-start',
    marginTop: -ESPACIO.sm,
    marginBottom: ESPACIO.lg,
  },
  filaComprobante: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ESPACIO.md,
    marginBottom: ESPACIO.xs,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  montoComprobante: {
    ...TIPO.precio,
  },
  motivo: {
    color: COLORES.peligro,
    fontSize: 13,
    marginTop: ESPACIO.xs,
  },
});
