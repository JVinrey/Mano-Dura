/**
 * CampoTexto — Rótulo visible + input + mensaje de error debajo.
 *
 * Props:
 * - etiqueta: texto visible arriba del input (no depender solo del placeholder)
 * - ocultarEtiqueta: true para no dibujar el rótulo (sigue disponible para lectores de pantalla)
 * - error: texto del error ('' o undefined = sin error)
 * - derecha: elemento opcional dentro del input, a la derecha (ej.: "Mostrar")
 * - estilo: estilos extra para el contenedor
 * - ref: referencia al TextInput (para mover el foco con el teclado)
 * - multiline: true para textos largos (el input crece y el texto empieza arriba)
 * - el resto de las props se pasan tal cual al TextInput
 */
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { COLORES, ESPACIO, TIPO } from '../../theme';

export default function CampoTexto({
  etiqueta,
  ocultarEtiqueta,
  error,
  derecha,
  estilo,
  ref,
  multiline = false,
  onFocus,
  onBlur,
  ...props
}) {
  // Guardamos si el input tiene el foco para marcarlo con un borde negro
  const [enfocado, setEnfocado] = useState(false);

  return (
    <View style={[styles.contenedor, estilo]}>
      {ocultarEtiqueta ? null : <Text style={styles.etiqueta}>{etiqueta}</Text>}
      <View style={[styles.caja, enfocado && styles.cajaEnfocada, error && styles.cajaError]}>
        <TextInput
          ref={ref}
          style={[styles.input, multiline && styles.inputMultilinea]}
          multiline={multiline}
          placeholderTextColor={COLORES.textoSuave}
          selectionColor={COLORES.texto}
          accessibilityLabel={etiqueta}
          accessibilityHint={error || undefined}
          onFocus={(e) => {
            setEnfocado(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setEnfocado(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {derecha}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    marginBottom: ESPACIO.lg,
  },
  etiqueta: {
    ...TIPO.caption,
    marginBottom: ESPACIO.sm,
  },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORES.relleno,
    borderRadius: 12,
    // Borde transparente siempre presente: así el foco no mueve el contenido
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cajaEnfocada: {
    borderColor: COLORES.texto,
    backgroundColor: COLORES.superficie,
  },
  cajaError: {
    borderColor: COLORES.peligro, // El borde rojo marca dónde está el problema
  },
  input: {
    flex: 1,
    paddingHorizontal: ESPACIO.lg,
    minHeight: 50, // Altura cómoda para tocar con el dedo
    fontSize: 16, // 16 o más evita que iOS haga zoom al escribir en web
    color: COLORES.texto,
  },
  inputMultilinea: {
    minHeight: 96, // Espacio para varias líneas de texto
    paddingVertical: ESPACIO.md,
    textAlignVertical: 'top', // En Android el texto empieza arriba, no centrado
  },
  error: {
    color: COLORES.peligro,
    fontSize: 13,
    marginTop: 6,
  },
});
