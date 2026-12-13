import * as Location from 'expo-location';

import { leerUbicacion } from './ubicacion';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3, High: 4 },
  getCurrentPositionAsync: jest.fn(),
}));

const posicion = { coords: { latitude: -0.95, longitude: -80.7, accuracy: 12 } };
const esperada = { latitud: -0.95, longitud: -80.7, precision: 12 };

beforeEach(() => Location.getCurrentPositionAsync.mockReset());

it('lee la posición con precisión balanceada', async () => {
  Location.getCurrentPositionAsync.mockResolvedValue(posicion);
  await expect(leerUbicacion()).resolves.toEqual(esperada);
  expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
});

it('si se rechaza la precisión de Google, usa el GPS sin volver a preguntar', async () => {
  Location.getCurrentPositionAsync
    .mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'ERR_LOCATION_SETTINGS_UNSATISFIED' }))
    .mockResolvedValueOnce(posicion);
  await expect(leerUbicacion()).resolves.toEqual(esperada);
  expect(Location.getCurrentPositionAsync).toHaveBeenLastCalledWith({ accuracy: 4, mayShowUserSettingsDialog: false });
});

it('otro error no se reintenta', async () => {
  Location.getCurrentPositionAsync.mockRejectedValue(new Error('GPS apagado'));
  await expect(leerUbicacion()).rejects.toThrow('GPS apagado');
  expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
});
