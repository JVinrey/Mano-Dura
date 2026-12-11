/**
 * LoginScreen — Pantalla de inicio de sesión.
 *
 * El correo y la clave se validan contra el servidor (POST /auth/login, ver
 * services/sesion.js). Si son correctos, el token queda guardado y se avisa a App.js.
 *
 * Props:
 * - onLogin: función que recibe el usuario { id, nombre, rol, correo, clienteId }
 *   cuando el servidor acepta las credenciales. App.js guarda ese usuario y su rol.
 * - aviso: texto opcional para mostrar al abrir (por ejemplo, "Tu sesión expiró")
 */
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import { USUARIOS } from '../data/usuarios';
import { mensajeDeError } from '../services/errores';
import { iniciarSesion as iniciarSesionServidor } from '../services/sesion';
import { COLORES, ESPACIO, TIPO } from '../theme';

export default function LoginScreen({ onLogin, aviso = '' }) {
  // Estado local: solo esta pantalla necesita estos valores
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false); // ¿Mostrar la contraseña?
  const [error, setError] = useState(aviso); // Texto del error a mostrar ('' = sin error)
  const [enviando, setEnviando] = useState(false); // Esperando la respuesta del servidor
  // useRef guarda una referencia al input de contraseña para pasarle el foco
  const campoClave = useRef(null);

  const iniciarSesion = async () => {
    if (enviando) return;
    // 1. Validar que no haya campos vacíos (trim quita los espacios)
    if (!correo.trim() || !clave.trim()) {
      setError('Ingrese correo y contraseña');
      return;
    }
    // 2. Preguntar al servidor (el correo no distingue mayúsculas)
    setEnviando(true);
    setError('');
    try {
      const usuario = await iniciarSesionServidor(correo, clave);
      onLogin(usuario);
    } catch (e) {
      setError(e.codigo === 'NO_AUTENTICADO' ? 'Correo o contraseña incorrectos' : mensajeDeError(e));
      setEnviando(false);
    }
  };

  // TODO(remove): acceso rápido solo pruebas
  // Rellena el formulario con la cuenta elegida. NO inicia sesión: hay que tocar "Ingresar".
  const autocompletar = (cuenta) => {
    setCorreo(cuenta.correo);
    setClave(cuenta.clave);
    setError('');
  };

  // Al escribir se borra el error: el usuario ya lo está corrigiendo
  const escribir = (setter) => (valor) => {
    setter(valor);
    if (error) setError('');
  };

  return (
    // KeyboardAvoidingView sube el formulario cuando aparece el teclado (iOS)
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ---------- Marca de la app ---------- */}
      <View style={styles.marca}>
        <View style={styles.logo}>
          <Text style={styles.letraLogo}>MD</Text>
        </View>
        <Text style={styles.titulo} accessibilityRole="header">
          Mano Dura
        </Text>
        <Text style={styles.subtitulo}>Gestión simple para tu tienda</Text>
      </View>

      {/* ---------- Formulario ---------- */}
      <View style={styles.formulario}>
        <CampoTexto
          etiqueta="Correo"
          placeholder="nombre@correo.com"
          value={correo}
          onChangeText={escribir(setCorreo)}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          // "Siguiente" en el teclado pasa al campo de contraseña
          onSubmitEditing={() => campoClave.current?.focus()}
          submitBehavior="submit"
        />

        <CampoTexto
          ref={campoClave}
          etiqueta="Contraseña"
          placeholder="Tu contraseña"
          value={clave}
          onChangeText={escribir(setClave)}
          secureTextEntry={!verClave} // Oculta la contraseña con puntos
          autoCapitalize="none"
          autoComplete="password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={iniciarSesion} // "Enter" en el teclado también inicia sesión
          derecha={
            <Pressable
              style={({ pressed }) => [styles.mostrar, pressed && styles.presionado]}
              onPress={() => setVerClave(!verClave)}
              accessibilityRole="button"
              accessibilityLabel={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              <Text style={styles.textoMostrar}>{verClave ? 'Ocultar' : 'Mostrar'}</Text>
            </Pressable>
          }
        />

        {/* Renderizado condicional: el error solo se muestra si hay texto.
            Se usa texto en pantalla en vez de Alert porque Alert no funciona en web. */}
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}

        <Boton texto="Ingresar" onPress={iniciarSesion} cargando={enviando} style={styles.boton} />
        {enviando ? (
          <Text style={styles.espera}>Conectando… la primera vez puede tardar hasta un minuto.</Text>
        ) : null}

        {/* TODO(remove): acceso rápido solo pruebas */}
        <View style={styles.accesoRapido}>
          <Text style={styles.rotuloAcceso}>Acceso rápido (solo pruebas)</Text>
          <View style={styles.filaAcceso}>
            {USUARIOS.map((cuenta) => (
              <Boton
                key={cuenta.id}
                texto={cuenta.id === 'admin' ? 'Admin' : cuenta.nombre}
                variante="secundario"
                compacto
                onPress={() => autocompletar(cuenta)}
                accessibilityLabel={`Rellenar con la cuenta de ${cuenta.nombre}`}
              />
            ))}
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center', // Centra el contenido verticalmente
    padding: ESPACIO.xl,
    backgroundColor: COLORES.fondo,
  },
  marca: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORES.primario,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ESPACIO.xl,
  },
  letraLogo: {
    color: COLORES.sobrePrimario,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1,
  },
  titulo: {
    ...TIPO.display,
    textAlign: 'center',
  },
  subtitulo: {
    ...TIPO.subtitulo,
    textAlign: 'center',
    marginTop: ESPACIO.xs,
  },
  formulario: {
    width: '100%',
    maxWidth: 420, // En tablets y web el formulario no se estira de más
    alignSelf: 'center',
  },
  mostrar: {
    minHeight: 44,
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
  error: {
    color: COLORES.peligro,
    marginBottom: ESPACIO.lg,
  },
  boton: {
    marginTop: ESPACIO.sm,
  },
  espera: {
    ...TIPO.caption,
    textAlign: 'center',
    marginTop: ESPACIO.sm,
  },
  accesoRapido: {
    marginTop: ESPACIO.xxl,
    alignItems: 'center',
    gap: ESPACIO.sm,
  },
  rotuloAcceso: {
    ...TIPO.caption,
  },
  filaAcceso: {
    flexDirection: 'row',
    gap: ESPACIO.sm,
  },
});
