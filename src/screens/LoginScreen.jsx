/**
 * LoginScreen — Pantalla de inicio de sesión.
 *
 * El correo y la clave se validan contra el servidor (POST /auth/login, ver
 * services/sesion.js). Si son correctos, el token queda guardado y se avisa con onLogin.
 *
 * Tiene dos modos (sin cambiar de pantalla): "Ingresar" y "Crear cuenta".
 * Crear cuenta llama a POST /auth/registro (sesion.registrarCuenta) y deja la
 * sesión abierta. Si la tienda ya había registrado a la persona por teléfono,
 * el servidor vincula la cuenta y conserva su historial.
 *
 * Props:
 * - onLogin: función (usuario, { clienteVinculado }) que recibe el usuario
 *   { id, nombre, rol, correo, clienteId } cuando el servidor acepta las
 *   credenciales o crea la cuenta. useSesion guarda ese usuario y su rol.
 * - aviso: texto opcional para mostrar al abrir (por ejemplo, "Tu sesión expiró")
 *
 * Servidor dormido: al abrir se pide GET /salud en segundo plano (despertarServidor).
 * Si al ingresar la espera pasa de unos segundos, el texto debajo del botón explica
 * por qué: el servidor se está despertando (hasta un minuto) o la conexión está lenta.
 */
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import ContenedorTeclado from '../components/ui/ContenedorTeclado';
import ZonaSegura from '../components/ui/ZonaSegura';
import { mensajeDeError } from '../services/errores';
import {
  despertarServidor,
  iniciarSesion as iniciarSesionServidor,
  registrarCuenta,
  servidorDespierto,
} from '../services/sesion';
import { COLORES, ESPACIO, TIPO } from '../theme';
import { hayErrores, validarRegistro } from '../utils/cuenta';

const SIN_ERRORES_REGISTRO = { nombre: '', correo: '', telefono: '', clave: '', confirmacion: '' };
// Después de esta espera se explica por qué tarda
const ESPERA_LARGA = 3000; // milisegundos

// Texto debajo del botón mientras se espera al servidor
function textoEspera(larga) {
  if (!larga) return 'Conectando con la tienda…';
  if (!servidorDespierto()) return 'Despertando el servidor, puede tardar hasta un minuto…';
  return 'La conexión está lenta. Seguimos intentando…';
}

export default function LoginScreen({ onLogin, aviso = '' }) {
  // Estado local: solo esta pantalla necesita estos valores
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false); // ¿Mostrar la contraseña?
  const [error, setError] = useState(aviso); // Texto del error a mostrar ('' = sin error)
  const [enviando, setEnviando] = useState(false); // Esperando la respuesta del servidor
  const [modo, setModo] = useState('ingresar'); // 'ingresar' | 'registro'
  // Campos extra de "Crear cuenta"
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [erroresRegistro, setErroresRegistro] = useState(SIN_ERRORES_REGISTRO);
  // useRef guarda una referencia al input de contraseña para pasarle el foco
  const campoClave = useRef(null);
  const ocupado = useRef(false); // Corta un segundo toque antes de que el botón se apague
  const [esperaLarga, setEsperaLarga] = useState(false); // El servidor tarda más de lo normal

  // Al abrir: despierta el servidor sin esperarlo (nunca falla)
  useEffect(() => {
    despertarServidor();
  }, []);

  // Mientras se espera la respuesta, a los pocos segundos se explica la demora
  useEffect(() => {
    if (!enviando) return undefined;
    const temporizador = setTimeout(() => setEsperaLarga(true), ESPERA_LARGA);
    return () => clearTimeout(temporizador);
  }, [enviando]);

  const empezarEspera = () => {
    ocupado.current = true;
    setEsperaLarga(false);
    setEnviando(true);
  };

  const iniciarSesion = async () => {
    if (ocupado.current) return;
    // 1. Validar que no haya campos vacíos (trim quita los espacios)
    if (!correo.trim() || !clave.trim()) {
      setError('Ingrese correo y contraseña');
      return;
    }
    // 2. Preguntar al servidor (el correo no distingue mayúsculas)
    empezarEspera();
    setError('');
    try {
      const usuario = await iniciarSesionServidor(correo, clave);
      onLogin(usuario, { clienteVinculado: false });
    } catch (e) {
      setError(e.codigo === 'NO_AUTENTICADO' ? 'Correo o contraseña incorrectos' : mensajeDeError(e));
      ocupado.current = false;
      setEnviando(false);
    }
  };

  // Crea la cuenta de cliente y entra directamente
  const crearCuenta = async () => {
    if (ocupado.current) return;
    const errores = validarRegistro({ nombre, correo, telefono, clave, confirmacion });
    setErroresRegistro(errores);
    setError('');
    if (hayErrores(errores)) return;
    empezarEspera();
    try {
      const { usuario, clienteVinculado } = await registrarCuenta({ nombre, correo, telefono, clave });
      onLogin(usuario, { clienteVinculado });
    } catch (e) {
      setError(mensajeDeError(e));
      ocupado.current = false;
      setEnviando(false);
    }
  };

  // Cambia entre "Ingresar" y "Crear cuenta" sin perder correo ni clave
  const cambiarModo = () => {
    setModo(modo === 'ingresar' ? 'registro' : 'ingresar');
    setError('');
    setErroresRegistro(SIN_ERRORES_REGISTRO);
  };

  // Campo de registro: guarda el valor y borra su error
  const escribirRegistro = (campo, setter) => (valor) => {
    setter(valor);
    if (erroresRegistro[campo]) setErroresRegistro({ ...erroresRegistro, [campo]: '' });
    if (error) setError('');
  };

  const enRegistro = modo === 'registro';

  // Al escribir se borra el error: el usuario ya lo está corrigiendo
  const escribir = (setter) => (valor) => {
    setter(valor);
    if (error) setError('');
  };

  return (
    // ZonaSegura: lo que se desplaza no pasa por detrás de las barras del sistema.
    // ContenedorTeclado deja lugar para el teclado: el campo enfocado y el botón se pueden ver
    <ZonaSegura style={styles.container}>
      <ContenedorTeclado>
      {/* ScrollView: el modo "Crear cuenta" tiene más campos que la pantalla */}
      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---------- Marca de la app ---------- */}
        <View style={styles.marca}>
          <View style={styles.logo}>
            <Text style={styles.letraLogo}>MP</Text>
          </View>
          <Text style={styles.titulo} accessibilityRole="header">
            Mano Poderosa
          </Text>
          <Text style={styles.subtitulo}>
            {enRegistro ? 'Crea tu cuenta de cliente' : 'Gestión simple para tu tienda'}
          </Text>
        </View>

        {/* ---------- Formulario ---------- */}
        <View style={styles.formulario}>
          {enRegistro ? (
            <>
              <Text style={styles.explicacion}>
                Si la tienda ya te registró con tu número de teléfono, usa ese mismo número: tu cuenta se vinculará
                y verás tu historial y tu deuda.
              </Text>
              <CampoTexto
                etiqueta="Nombre"
                placeholder="Tu nombre"
                value={nombre}
                onChangeText={escribirRegistro('nombre', setNombre)}
                error={erroresRegistro.nombre}
                autoComplete="name"
                textContentType="name"
                maxLength={120}
              />
            </>
          ) : null}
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
            error={enRegistro ? erroresRegistro.correo : undefined}
          />

          {enRegistro ? (
            <CampoTexto
              etiqueta="Teléfono"
              placeholder="Ej.: 099 000 0001"
              value={telefono}
              onChangeText={escribirRegistro('telefono', setTelefono)}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              error={erroresRegistro.telefono}
            />
          ) : null}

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
            onSubmitEditing={enRegistro ? undefined : iniciarSesion} // "Enter" en el teclado también inicia sesión
            error={enRegistro ? erroresRegistro.clave : undefined}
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

          {enRegistro ? (
            <CampoTexto
              etiqueta="Confirmar contraseña"
              placeholder="Repite tu contraseña"
              value={confirmacion}
              onChangeText={escribirRegistro('confirmacion', setConfirmacion)}
              secureTextEntry={!verClave}
              autoCapitalize="none"
              autoComplete="password-new"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={crearCuenta}
              error={erroresRegistro.confirmacion}
            />
          ) : null}

          {/* Renderizado condicional: el error solo se muestra si hay texto.
              Se usa texto en pantalla en vez de Alert porque Alert no funciona en web. */}
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <Boton
            texto={enRegistro ? 'Crear cuenta' : 'Ingresar'}
            onPress={enRegistro ? crearCuenta : iniciarSesion}
            cargando={enviando}
            style={styles.boton}
          />
          {enviando ? (
            <Text style={styles.espera} accessibilityLiveRegion="polite">
              {textoEspera(esperaLarga)}
            </Text>
          ) : null}

          <Boton
            texto={enRegistro ? '¿Ya tienes cuenta? Ingresar' : '¿Eres cliente nuevo? Crear cuenta'}
            variante="fantasma"
            onPress={cambiarModo}
            disabled={enviando}
            style={styles.cambiarModo}
          />
        </View>
      </ScrollView>
      </ContenedorTeclado>
    </ZonaSegura>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORES.fondo,
  },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center', // Centra el contenido verticalmente
    padding: ESPACIO.xl,
  },
  explicacion: {
    ...TIPO.detalle,
    marginBottom: ESPACIO.lg,
  },
  cambiarModo: {
    marginTop: ESPACIO.md,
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
    ...TIPO.detalle,
    textAlign: 'center',
    marginTop: ESPACIO.sm,
  },
});
