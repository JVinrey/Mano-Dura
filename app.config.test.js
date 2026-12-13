/**
 * app.config.test.js — Qué cambia en la configuración según el perfil de EAS.
 */
const fs = require('fs');

const configurar = require('./app.config');
const { expo: config } = require('./app.json');
const eas = require('./eas.json');

const VARIABLES = ['EAS_BUILD', 'EAS_BUILD_PROFILE', 'PERMITIR_HTTP', 'GOOGLE_SERVICES_JSON', 'EXPO_PUBLIC_API_URL'];
const originales = Object.fromEntries(VARIABLES.map((v) => [v, process.env[v]]));

// Evalúa la configuración como lo haría EAS con ese perfil de eas.json
function compilar(perfil, variables = {}) {
  Object.assign(process.env, { EAS_BUILD: 'true', EAS_BUILD_PROFILE: perfil }, eas.build[perfil].env, variables);
  return configurar({ config });
}
const permiteHttp = ({ plugins }) =>
  plugins.some((p) => p[0] === 'expo-build-properties' && p[1].android.usesCleartextTraffic === true);

beforeEach(() => {
  VARIABLES.forEach((v) => delete process.env[v]);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(fs, 'existsSync').mockReturnValue(false);
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => {
  VARIABLES.forEach((v) => {
    if (originales[v] === undefined) delete process.env[v];
    else process.env[v] = originales[v];
  });
});

it('solo el perfil demo permite http://', () => {
  expect(permiteHttp(compilar('demo', { EXPO_PUBLIC_API_URL: 'http://192.168.1.10:8000' }))).toBe(true);
  delete process.env.PERMITIR_HTTP;
  delete process.env.EXPO_PUBLIC_API_URL;
  ['development', 'preview', 'production'].forEach((perfil) => expect(permiteHttp(compilar(perfil))).toBe(false));
});

it('corta un build que no podría hablar con su servidor', () => {
  expect(() => compilar('demo')).toThrow(/dirección de la PC/);
  delete process.env.PERMITIR_HTTP;
  expect(() => compilar('preview', { EXPO_PUBLIC_API_URL: 'http://192.168.1.10:8000' })).toThrow(/Android bloquea/);
  expect(() => compilar('production', { PERMITIR_HTTP: '1' })).toThrow(/solo usa https/);
});

it('sin google-services.json un build de EAS avisa, sigue y lo deja anotado para la app', () => {
  const resultado = compilar('preview');
  expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('NO TENDRÁ AVISOS PUSH'));
  expect(resultado.android.googleServicesFile).toBeUndefined();
  expect(resultado.extra).toMatchObject({ pushConfigurado: false, eas: { projectId: expect.any(String) } });
});

it('con la variable de EAS usa ese archivo y no avisa', () => {
  fs.existsSync.mockReturnValue(true);
  const resultado = compilar('preview', { GOOGLE_SERVICES_JSON: '/secretos/google-services.json' });
  expect(resultado.android.googleServicesFile).toBe('/secretos/google-services.json');
  expect(resultado.extra.pushConfigurado).toBe(true);
  expect(console.warn).not.toHaveBeenCalled();
});

it('fuera de EAS no molesta con el aviso', () => {
  configurar({ config });
  expect(console.warn).not.toHaveBeenCalled();
});

it('cada perfil fija su entorno de variables y la copia de seguridad está desactivada', () => {
  expect(eas.build.preview.environment).toBe('preview');
  expect(eas.build.demo.extends).toBe('preview');
  expect(eas.build.production.environment).toBe('production');
  expect(config.android.allowBackup).toBe(false);
});
