/**
 * App.js — Componente raíz de Mano Poderosa.
 *
 * Solo decide qué parte de la app se ve; no tiene reglas de negocio:
 *
 *   restaurando la sesión -> PantallaCarga
 *   sin sesión            -> LoginScreen
 *   con sesión            -> TiendaAbierta -> NavegadorAdmin | NavegadorCliente
 *
 * Dónde está lo demás:
 * - src/estado/      hooks con el estado y las acciones de cada tema
 * - src/navegacion/  pantallas de cada rol, historial y botón Atrás
 * - src/screens/     pantallas: reciben datos y funciones por props
 * - src/services/    servidor, sesión, base local y notificaciones
 *
 * Flujo de cada escritura:
 *   pantalla -> hook de src/estado -> tienda.js (servidor) -> recargar() -> props
 *
 * Sin conexión se ve la última copia guardada (useDatosTienda) y las solicitudes
 * nuevas esperan en una cola (useCola).
 */
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';

import ErrorBoundary from './src/components/ErrorBoundary';
import PantallaCarga from './src/components/PantallaCarga';
import useSesion from './src/estado/useSesion';
import TiendaAbierta from './src/navegacion/TiendaAbierta';
import LoginScreen from './src/screens/LoginScreen';
import { COLORES } from './src/theme';

function Contenido() {
  const { activa, restaurando, error, avisoLogin, restaurar, entrar, salir } = useSesion();

  if (restaurando || error) return <PantallaCarga error={error} onReintentar={restaurar} />;
  if (!activa) return <LoginScreen key={avisoLogin} onLogin={entrar} aviso={avisoLogin} />;
  return (
    <TiendaAbierta
      key={activa.numero} // Otra sesión = estado nuevo: nada pasa de una cuenta a otra
      usuario={activa.usuario}
      mensajeInicial={activa.clienteVinculado ? 'Tu cuenta quedó vinculada a tu historial en la tienda' : ''}
      onSalir={salir}
    />
  );
}

export default function App() {
  return (
    // Mide las barras del sistema (ver useMargenes). initialWindowMetrics evita
    // un primer dibujo sin márgenes mientras llega la medición.
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <View style={styles.app}>
        <ErrorBoundary pantallaCompleta>
          <Contenido />
        </ErrorBoundary>
        {/* Íconos oscuros: la app siempre es clara (userInterfaceStyle "light" + expo-system-ui) */}
        <StatusBar style="dark" />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1, // Ocupa toda la pantalla
    backgroundColor: COLORES.fondo,
  },
});
