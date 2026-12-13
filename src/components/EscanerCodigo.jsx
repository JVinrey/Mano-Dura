/**
 * EscanerCodigo — Lee el código de barras de un producto con la cámara.
 *
 * Se abre encima de todo en un Modal: en Android el botón Atrás lo cierra antes que
 * cualquier otra cosa. Quien lo usa lo monta solo mientras hace falta; al desmontarse
 * se apaga la cámara.
 *
 * Siempre se puede escribir el código: sin permiso, sin cámara, en la computadora o
 * con una etiqueta dañada.
 *
 * El Modal es otra ventana: necesita su propio SafeAreaProvider (márgenes de las
 * barras del sistema) y su propio ContenedorTeclado. Además, mientras se escribe
 * se oculta la cámara: el campo y "Usar código" suben y el teclado no los tapa,
 * aunque el celular no avise la apertura del teclado dentro del Modal.
 *
 * Props:
 * - onCodigo: función (codigo). Recibe el código normalizado y se llama UNA sola vez.
 * - onCerrar: cierra sin leer nada
 */
import { CameraView } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import useFuncionEstable from '../estado/useFuncionEstable';
import usePermisoCamara from '../estado/usePermisoCamara';
import { CENTRADO, COLORES, ESPACIO, RADIO, TIPO } from '../theme';
import { FORMATOS_PRODUCTO, normalizarCodigo } from '../utils/codigoBarras';
import Boton from './ui/Boton';
import BotonAjustes from './ui/BotonAjustes';
import CampoTexto from './ui/CampoTexto';
import ContenedorTeclado from './ui/ContenedorTeclado';
import Encabezado from './ui/Encabezado';
import ZonaSegura from './ui/ZonaSegura';

// Fuera del componente: un objeto nuevo en cada dibujo reconfiguraría la cámara
const AJUSTES_LECTOR = { barcodeTypes: FORMATOS_PRODUCTO };

export default function EscanerCodigo({ onCodigo, onCerrar }) {
  const { estado, pedir, marcarFalla } = usePermisoCamara();
  const [pidiendo, setPidiendo] = useState(false);
  const [linterna, setLinterna] = useState(false);
  const [pista, setPista] = useState(''); // La cámara leyó algo que no es válido
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [escribiendo, setEscribiendo] = useState(false); // El campo del código tiene el foco
  // La cámara avisa varias veces por segundo: la referencia corta en el acto, antes
  // de que React vuelva a dibujar
  const entregado = useRef(false);

  // Atrás cierra el teclado pero el campo conserva el foco: se le quita para que vuelva la cámara
  useEffect(() => {
    const oyente = Keyboard.addListener('keyboardDidHide', () => Keyboard.dismiss());
    return () => oyente.remove();
  }, []);

  const entregar = (codigo) => {
    if (entregado.current) return;
    entregado.current = true;
    onCodigo(codigo);
  };

  // Estable: en web el lector se queda con la primera función que recibe
  const alLeer = useFuncionEstable(({ data }) => {
    if (entregado.current) return;
    const leido = normalizarCodigo(data);
    if (leido.error) setPista('No se leyó bien. Acerca el código y evita los reflejos.');
    else entregar(leido.codigo);
  });

  const usarEscrito = () => {
    const escrito = normalizarCodigo(texto);
    setError(escrito.error);
    if (!escrito.error) entregar(escrito.codigo);
  };

  const pedirPermiso = async () => {
    setPidiendo(true);
    await pedir();
    setPidiendo(false);
  };

  const enWeb = Platform.OS === 'web';
  const camaraEncendida = estado === 'concedido';
  // Al escribir no se escanea: se oculta la cámara (y se apaga) para dejar el campo arriba
  const verCamara = !escribiendo;

  const contenidoCamara = () => {
    switch (estado) {
      case 'concedido':
        return (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={linterna}
              barcodeScannerSettings={AJUSTES_LECTOR}
              onBarcodeScanned={alLeer}
              onMountError={marcarFalla}
            />
            <View style={styles.guia} pointerEvents="none" />
          </>
        );
      case 'porPedir':
      case 'denegado':
        return (
          <>
            <Text style={styles.explicacion}>
              {estado === 'porPedir'
                ? 'La cámara se usa solo para leer el código mientras esta pantalla está abierta. No se guarda ninguna imagen.'
                : 'Sin permiso no se puede escanear. Puedes permitirlo o escribir el código.'}
            </Text>
            <Boton texto="Permitir cámara" onPress={pedirPermiso} cargando={pidiendo} />
          </>
        );
      case 'bloqueado':
        return (
          <>
            <Text style={styles.explicacion}>
              {enWeb
                ? 'El navegador tiene bloqueada la cámara para este sitio. Actívala en los permisos del sitio o escribe el código.'
                : 'El permiso de la cámara está bloqueado. Actívalo en los ajustes del celular o escribe el código.'}
            </Text>
            <BotonAjustes />
          </>
        );
      case 'noDisponible':
        return (
          <Text style={styles.explicacion}>No hay una cámara disponible en este dispositivo. Escribe el código.</Text>
        );
      default:
        return <ActivityIndicator color={COLORES.texto} accessibilityLabel="Preparando la cámara" />;
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onCerrar}>
      <SafeAreaProvider>
        <ZonaSegura style={styles.fondo}>
          <ContenedorTeclado>
            <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
              <Encabezado
                titulo="Escanear código"
                subtitulo="Encuentra el producto o crea uno nuevo"
                derecha={
                  <Boton
                    texto="Cerrar"
                    variante="secundario"
                    compacto
                    onPress={onCerrar}
                    accessibilityLabel="Cerrar escáner"
                  />
                }
              />

              {verCamara ? (
                <View style={[styles.camara, camaraEncendida ? styles.camaraEncendida : styles.camaraApagada]}>
                  {contenidoCamara()}
                </View>
              ) : null}
              {verCamara && camaraEncendida ? (
                <View style={styles.bajoCamara}>
                  <Text style={styles.pista} accessibilityLiveRegion="polite">
                    {pista || 'Pon el código dentro del recuadro'}
                  </Text>
                  {enWeb ? null : (
                    <Boton
                      texto={linterna ? 'Apagar luz' : 'Encender luz'}
                      variante="secundario"
                      compacto
                      onPress={() => setLinterna(!linterna)}
                    />
                  )}
                </View>
              ) : null}

              <CampoTexto
                etiqueta="O escribe el código"
                placeholder="Los números bajo las barras"
                value={texto}
                onChangeText={(valor) => {
                  setTexto(valor);
                  if (error) setError('');
                }}
                keyboardType="number-pad"
                returnKeyType="done"
                onSubmitEditing={usarEscrito}
                onFocus={() => setEscribiendo(true)}
                onBlur={() => setEscribiendo(false)}
                maxLength={20}
                error={error}
              />
              <Boton
                texto="Usar código"
                variante={camaraEncendida && verCamara ? 'secundario' : 'primario'}
                onPress={usarEscrito}
              />
            </ScrollView>
          </ContenedorTeclado>
        </ZonaSegura>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: COLORES.fondo,
  },
  contenido: {
    ...CENTRADO,
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.md, // ZonaSegura ya dejó la barra de estado
  },
  camara: {
    borderRadius: RADIO.md,
    overflow: 'hidden',
    marginBottom: ESPACIO.lg,
    justifyContent: 'center',
  },
  camaraEncendida: {
    height: 280,
    alignItems: 'center',
    backgroundColor: COLORES.primario,
  },
  camaraApagada: {
    minHeight: 140,
    padding: ESPACIO.xl,
    gap: ESPACIO.lg,
    backgroundColor: COLORES.relleno,
  },
  guia: {
    width: '80%',
    height: 120,
    borderWidth: 2,
    borderColor: COLORES.sobrePrimario,
    borderRadius: RADIO.sm,
  },
  bajoCamara: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
    marginBottom: ESPACIO.xl,
  },
  pista: {
    ...TIPO.detalle,
    flex: 1,
  },
  explicacion: {
    ...TIPO.cuerpo,
    lineHeight: 21,
  },
});
