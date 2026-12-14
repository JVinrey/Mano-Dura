// Las pruebas corren en la zona de la tienda (UTC-5), no en UTC: así un error de
// zona horaria (leer "AAAA-MM-DD" como medianoche UTC) se ve también en una PC en UTC
// ZONA_PRUEBAS permite repetirlas en otra zona (lo usa src/utils/vencimiento.test.js).
process.env.TZ = process.env.ZONA_PRUEBAS || 'America/Guayaquil';

module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'],
  setupFiles: ['./src/pruebas/configurarPruebas.js'],
  clearMocks: true,
};
