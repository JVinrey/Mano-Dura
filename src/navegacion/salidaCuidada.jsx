/**
 * salidaCuidada — Pregunta antes de perder lo que se escribió en un formulario.
 *
 * Cada navegador usa useSalidaCuidada() y envuelve sus pantallas con <Proveedor>.
 * Todo lo que saca a la persona de la pantalla (otra pestaña, Atrás, Salir, tocar
 * un aviso) pasa por salirHacia(accion): si algún formulario tiene cambios, primero
 * aparece "Hay cambios sin guardar. ¿Salir y perderlos?" debajo de la barra superior.
 *
 * Los formularios llaman a useCuidarCambios(hayCambios): registran la función que
 * dice si hay algo escrito sin guardar, y reciben salir(accion) para sus propios
 * botones de volver.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import Confirmacion from '../components/ui/Confirmacion';
import useFuncionEstable from '../estado/useFuncionEstable';
import { COLORES, ESPACIO } from '../theme';

const Contexto = createContext(null);

export function useSalidaCuidada() {
  const guardias = useRef(new Set());
  const [pendiente, setPendiente] = useState(null); // acción que espera el "sí"

  const registrar = useCallback((guardia) => {
    guardias.current.add(guardia);
    return () => guardias.current.delete(guardia);
  }, []);

  const hayCambios = useCallback(() => [...guardias.current].some((guardia) => guardia()), []);

  const salirHacia = useFuncionEstable((accion) => {
    if (hayCambios()) setPendiente(() => accion);
    else accion();
  });

  const cancelar = () => {
    if (!pendiente) return false;
    setPendiente(null);
    return true;
  };

  const valor = useMemo(() => ({ registrar, salirHacia }), [registrar, salirHacia]);
  const Proveedor = useCallback(({ children }) => <Contexto.Provider value={valor}>{children}</Contexto.Provider>, [valor]);

  const aviso = pendiente ? (
    <View style={styles.aviso}>
      <Confirmacion
        texto="Hay cambios sin guardar. ¿Salir y perderlos?"
        textoConfirmar="Sí, descartar"
        peligro
        onConfirmar={() => {
          setPendiente(null);
          pendiente();
        }}
        onVolver={() => setPendiente(null)}
      />
    </View>
  ) : null;

  return { Proveedor, salirHacia, hayCambios, cancelar, aviso };
}

/**
 * Para un formulario: hayCambios() dice si hay algo escrito sin guardar.
 * Devuelve salir(accion), que pregunta antes si hace falta.
 */
export function useCuidarCambios(hayCambios) {
  const contexto = useContext(Contexto);
  const guardia = useFuncionEstable(() => Boolean(hayCambios()));
  useEffect(() => contexto?.registrar(guardia), [contexto, guardia]);
  return (accion) => (contexto ? contexto.salirHacia(accion) : accion());
}

const styles = StyleSheet.create({
  aviso: {
    paddingHorizontal: ESPACIO.xl,
    paddingBottom: ESPACIO.md,
    backgroundColor: COLORES.superficie,
  },
});
