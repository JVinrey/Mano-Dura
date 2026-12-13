// Se carga antes de cada archivo de pruebas (ver jest.config.js)
jest.mock('react-native-safe-area-context', () => jest.requireActual('./areaSegura'));
