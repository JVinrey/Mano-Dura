/**
 * CampoFecha — Fecha opcional: se escribe como DD/MM/AAAA o se elige en el calendario.
 *
 * - Las barras se agregan solas mientras se escriben los números.
 * - En Android, "Calendario" abre el calendario del sistema (ver services/calendario.js).
 *   En web no hay calendario del sistema: queda el campo de texto.
 * - "Sin fecha" vacía el campo. Vacío es válido: el producto no vence.
 * - Debajo muestra cómo quedará la etiqueta ("Vence en 5 días", "Vencido"…).
 *
 * Props:
 * - etiqueta: rótulo visible
 * - valor: texto del campo (DD/MM/AAAA o '')
 * - onCambiar(texto)
 * - error: texto del error ('' = sin error)
 * - disabled: true mientras se guarda
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HAY_CALENDARIO, elegirFecha } from '../../services/calendario';
import { COLORES, ESPACIO, TIPO, ZONA_TACTIL } from '../../theme';
import {
  describirVencimiento,
  fechaLocal,
  fechaParaCalendario,
  formatearFecha,
  formatearMientrasEscribe,
  leerFecha,
} from '../../utils/vencimiento';
import Boton from './Boton';
import CampoTexto from './CampoTexto';
import Etiqueta from './Etiqueta';

export default function CampoFecha({ etiqueta, valor, onCambiar, error = '', disabled = false }) {
  const { fecha } = leerFecha(valor);
  const estado = error ? null : describirVencimiento(fecha);

  const abrirCalendario = async () => {
    const elegida = await elegirFecha(fechaParaCalendario(fecha));
    if (elegida) onCambiar(formatearFecha(fechaLocal(elegida)));
  };

  return (
    <View style={styles.contenedor}>
      <CampoTexto
        etiqueta={etiqueta}
        placeholder="DD/MM/AAAA"
        value={valor}
        onChangeText={(texto) => onCambiar(formatearMientrasEscribe(texto, valor))}
        keyboardType="number-pad"
        maxLength={10}
        error={error}
        editable={!disabled}
        estilo={styles.campo}
        derecha={
          HAY_CALENDARIO ? (
            <Pressable
              style={({ pressed }) => [styles.calendario, pressed && styles.presionado]}
              onPress={abrirCalendario}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`Elegir ${etiqueta.toLowerCase()} en el calendario`}
            >
              <Text style={styles.textoCalendario}>Calendario</Text>
            </Pressable>
          ) : null
        }
      />
      <View style={styles.pie}>
        {valor ? (
          <>
            {/* centrada: por defecto la etiqueta se pega arriba y quedaba más alta que el botón */}
            {estado ? <Etiqueta texto={estado.texto} tono={estado.tono} style={styles.centrada} /> : null}
            <Boton
              texto="Sin fecha"
              variante="fantasma"
              compacto
              onPress={() => onCambiar('')}
              disabled={disabled}
              accessibilityLabel={`Quitar ${etiqueta.toLowerCase()}`}
            />
          </>
        ) : (
          <Text style={styles.detalle}>Sin fecha: no se avisa el vencimiento.</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    marginBottom: ESPACIO.lg,
  },
  campo: {
    marginBottom: ESPACIO.xs,
  },
  calendario: {
    minHeight: ZONA_TACTIL,
    justifyContent: 'center',
    paddingHorizontal: ESPACIO.lg,
  },
  presionado: {
    opacity: 0.6,
  },
  textoCalendario: {
    color: COLORES.texto,
    fontWeight: '600',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  pie: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: ESPACIO.sm,
    minHeight: ZONA_TACTIL,
  },
  detalle: {
    ...TIPO.detalle,
  },
  centrada: {
    alignSelf: 'center',
  },
});
