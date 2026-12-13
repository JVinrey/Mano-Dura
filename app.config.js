/**
 * app.config.js — Extiende app.json (que sigue siendo la configuración principal).
 *
 * Resuelve lo que depende de dónde y cómo se compila:
 *
 * 1. Firebase (avisos push en Android). google-services.json no se versiona; se busca en:
 *    a. GOOGLE_SERVICES_JSON: en EAS es una variable de entorno de tipo archivo
 *       (visibilidad secreta) y su valor es la ruta del archivo.
 *    b. ./google-services.json en la raíz del proyecto (desarrollo local).
 *    c. Ninguno: la app compila y funciona, pero sin avisos push remotos. En un build
 *       de EAS se avisa con un cartel en el registro y la pantalla Avisos también lo dice
 *       (extra.pushConfigurado). No se corta el build: el APK sirve para todo lo demás.
 *
 *    Alta de la variable (una sola vez por entorno: preview y production):
 *      npx eas-cli@latest env:create --scope project --environment preview \
 *        --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
 *
 * 2. Tráfico http:// (sin cifrar). Android lo bloquea en un APK de release. Solo el perfil
 *    "demo" de eas.json lo permite (PERMITIR_HTTP=1), para usar el backend de una PC en la
 *    misma red Wi-Fi si el servidor publicado no responde. Los demás siguen solo con https.
 */
const fs = require('fs');
const path = require('path');

const ARCHIVO_LOCAL = './google-services.json';

function buscarGoogleServices() {
  const ruta = process.env.GOOGLE_SERVICES_JSON || ARCHIVO_LOCAL;
  return fs.existsSync(path.resolve(__dirname, ruta)) ? ruta : null;
}

// A stderr: "expo config --json" escribe el resultado en stdout
function avisarSinPush(perfil) {
  const linea = '!'.repeat(78);
  console.warn(
    [
      '',
      linea,
      `!!  ESTE BUILD (${perfil}) NO TENDRÁ AVISOS PUSH: falta google-services.json`,
      '!!  El APK se instala y funciona, pero no recibe avisos del servidor.',
      '!!  Para corregirlo crea la variable de archivo GOOGLE_SERVICES_JSON en EAS,',
      '!!  en el entorno que usa este perfil, y vuelve a compilar (ver app.config.js).',
      linea,
      '',
    ].join('\n')
  );
}

// Errores que darían un APK inservible: aquí sí conviene cortar antes de compilar
function revisarServidor({ enEas, perfil, permiteHttp }) {
  if (permiteHttp && perfil === 'production') {
    throw new Error('PERMITIR_HTTP no se puede usar en production: la tienda publicada solo usa https.');
  }
  if (!enEas || perfil === 'development') return; // El build de desarrollo ya permite http
  const url = process.env.EXPO_PUBLIC_API_URL || '';
  if (permiteHttp && !url) {
    throw new Error(
      'El perfil demo necesita la dirección de la PC: define EXPO_PUBLIC_API_URL en "env" del perfil demo ' +
        '(eas.json). Ejemplo: http://192.168.1.10:8000'
    );
  }
  if (!permiteHttp && /^http:/i.test(url)) {
    throw new Error(`Android bloquea ${url} en el perfil ${perfil}: usa https o compila con el perfil demo.`);
  }
}

module.exports = ({ config }) => {
  const enEas = process.env.EAS_BUILD === 'true';
  const perfil = process.env.EAS_BUILD_PROFILE || 'local';
  const permiteHttp = process.env.PERMITIR_HTTP === '1';
  const googleServicesFile = buscarGoogleServices();

  revisarServidor({ enEas, perfil, permiteHttp });
  if (enEas && !googleServicesFile) avisarSinPush(perfil);

  return {
    ...config,
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: [
      ...config.plugins,
      ...(permiteHttp ? [['expo-build-properties', { android: { usesCleartextTraffic: true } }]] : []),
    ],
    extra: { ...config.extra, pushConfigurado: Boolean(googleServicesFile) },
  };
};
