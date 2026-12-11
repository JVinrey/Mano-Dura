/**
 * app.config.js — Extiende app.json (que sigue siendo la configuración principal).
 *
 * google-services.json está en .gitignore, así que EAS no lo sube con el proyecto.
 * En las builds de EAS llega como variable de entorno de tipo archivo
 * (GOOGLE_SERVICES_JSON, visibilidad secreta) y aquí se usa su ruta. En local,
 * si la variable no existe, se usa el archivo de la raíz del proyecto.
 *
 * Alta de la variable (una sola vez por entorno):
 *   npx eas-cli@latest env:create --scope project --environment preview \
 *     --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
 */
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
