/**
 * app.config.js — Extiende app.json (que sigue siendo la configuración principal).
 *
 * Solo resuelve dónde está google-services.json (Firebase, avisos push en Android).
 * El archivo no se versiona, así que se busca en este orden:
 *   1. GOOGLE_SERVICES_JSON: en EAS es una variable de entorno de tipo archivo
 *      (visibilidad secreta) y su valor es la ruta del archivo.
 *   2. ./google-services.json en la raíz del proyecto (desarrollo local).
 *   3. Ninguno: se omite googleServicesFile. La app compila y funciona; lo único
 *      que falta en ese build son los avisos push remotos.
 *
 * Alta de la variable (una sola vez por entorno):
 *   npx eas-cli@latest env:create --scope project --environment preview \
 *     --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
 */
const fs = require('fs');
const path = require('path');

const ARCHIVO_LOCAL = './google-services.json';

function buscarGoogleServices() {
  if (process.env.GOOGLE_SERVICES_JSON) return process.env.GOOGLE_SERVICES_JSON;
  return fs.existsSync(path.join(__dirname, ARCHIVO_LOCAL)) ? ARCHIVO_LOCAL : null;
}

module.exports = ({ config }) => {
  const googleServicesFile = buscarGoogleServices();
  return {
    ...config,
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  };
};
