/**
 * FormularioClave — "Cambiar contraseña" en Cuenta (administrador y cliente).
 *
 * Empieza cerrado (un botón). Abierto pide la contraseña actual, la nueva y su
 * confirmación; "Mostrar" deja ver las tres. Avisa antes de guardar que se
 * cerrarán las sesiones de los otros dispositivos (este sigue abierto).
 * Si hay algo escrito, salir de la pantalla pregunta antes (useCuidarCambios).
 *
 * Props:
 * - sinConexion: true si la última comunicación con el servidor falló
 */
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import useCambiarClave from '../estado/useCambiarClave';
import { useCuidarCambios } from '../navegacion/salidaCuidada';
import { COLORES, ESPACIO, TIPO, ZONA_TACTIL } from '../theme';
import { CLAVE_MAXIMA, CLAVE_MINIMA } from '../utils/cuenta';
import Boton from './ui/Boton';
import CampoTexto from './ui/CampoTexto';
import NotaConexion from './ui/NotaConexion';
import Tarjeta from './ui/Tarjeta';

const VACIOS = { actual: '', nueva: '', confirmacion: '' };

export default function FormularioClave({ sinConexion = false }) {
  const [abierto, setAbierto] = useState(false);
  const [textos, setTextos] = useState(VACIOS);
  const [verClaves, setVerClaves] = useState(false);
  const [exito, setExito] = useState('');
  const clave = useCambiarClave();
  const campoNueva = useRef(null);
  const campoConfirmacion = useRef(null);

  useCuidarCambios(() => abierto && Object.values(textos).some(Boolean));

  const escribir = (campo) => (valor) => {
    setTextos((previos) => ({ ...previos, [campo]: valor }));
    clave.limpiarError(campo);
  };

  const cerrar = () => {
    setAbierto(false);
    setTextos(VACIOS);
    setVerClaves(false);
    clave.reiniciar();
  };

  const guardar = async () => {
    if (await clave.cambiar(textos)) {
      cerrar();
      setExito('Contraseña cambiada. Se cerró la sesión en tus otros dispositivos.');
    }
  };

  if (!abierto) {
    return (
      <Tarjeta>
        <Text style={styles.titulo} accessibilityRole="header">
          Contraseña
        </Text>
        {exito ? (
          <Text style={styles.exito} accessibilityLiveRegion="polite">
            {exito}
          </Text>
        ) : (
          <Text style={styles.detalle}>Cámbiala si crees que otra persona la conoce.</Text>
        )}
        <Boton
          texto="Cambiar contraseña"
          variante="secundario"
          onPress={() => {
            setExito('');
            setAbierto(true);
          }}
        />
      </Tarjeta>
    );
  }

  const mostrar = (
    <Pressable
      style={({ pressed }) => [styles.mostrar, pressed && styles.presionado]}
      onPress={() => setVerClaves(!verClaves)}
      accessibilityRole="button"
      accessibilityLabel={verClaves ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
    >
      <Text style={styles.textoMostrar}>{verClaves ? 'Ocultar' : 'Mostrar'}</Text>
    </Pressable>
  );
  // Lo común a los tres campos
  const comunes = {
    secureTextEntry: !verClaves,
    autoCapitalize: 'none',
    autoCorrect: false,
    maxLength: CLAVE_MAXIMA,
    editable: !clave.guardando,
  };

  return (
    <Tarjeta>
      <Text style={styles.titulo} accessibilityRole="header">
        Cambiar contraseña
      </Text>
      <Text style={styles.detalle}>
        Al cambiarla se cerrará la sesión en tus otros dispositivos. En este seguirás conectado.
      </Text>

      <CampoTexto
        {...comunes}
        etiqueta="Contraseña actual"
        value={textos.actual}
        onChangeText={escribir('actual')}
        error={clave.errores.actual}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        onSubmitEditing={() => campoNueva.current?.focus()}
        submitBehavior="submit"
        derecha={mostrar}
      />
      <CampoTexto
        {...comunes}
        ref={campoNueva}
        etiqueta="Contraseña nueva"
        placeholder={`Mínimo ${CLAVE_MINIMA} caracteres`}
        value={textos.nueva}
        onChangeText={escribir('nueva')}
        error={clave.errores.nueva}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => campoConfirmacion.current?.focus()}
        submitBehavior="submit"
      />
      <CampoTexto
        {...comunes}
        ref={campoConfirmacion}
        etiqueta="Confirmar contraseña nueva"
        value={textos.confirmacion}
        onChangeText={escribir('confirmacion')}
        error={clave.errores.confirmacion}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={guardar}
      />

      <NotaConexion visible={sinConexion} texto="Para cambiar la contraseña necesitas conexión." />
      {clave.error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {clave.error}
        </Text>
      ) : null}
      <View style={styles.acciones}>
        <Boton texto="Guardar contraseña" onPress={guardar} cargando={clave.guardando} />
        <Boton texto="Cancelar" variante="fantasma" onPress={cerrar} disabled={clave.guardando} />
      </View>
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  titulo: {
    ...TIPO.cuerpoFuerte,
    fontSize: 18,
    marginBottom: ESPACIO.xs,
  },
  detalle: {
    ...TIPO.detalle,
    lineHeight: 20,
    marginBottom: ESPACIO.lg,
  },
  exito: {
    color: COLORES.exito,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: ESPACIO.lg,
  },
  error: {
    color: COLORES.peligro,
    fontSize: 14,
    marginBottom: ESPACIO.md,
  },
  mostrar: {
    minHeight: ZONA_TACTIL,
    justifyContent: 'center',
    paddingHorizontal: ESPACIO.lg,
  },
  presionado: {
    opacity: 0.6,
  },
  textoMostrar: {
    color: COLORES.textoSuave,
    fontWeight: '600',
    fontSize: 13,
  },
  acciones: {
    gap: ESPACIO.sm,
  },
});
