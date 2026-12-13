/**
 * permisosYReintentos.test.js — Salidas de los callejones sin salida: un permiso
 * bloqueado ofrece "Abrir ajustes" y una captura que no cargó ofrece "Reintentar".
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { Linking } from 'react-native';

import MiCuentaScreen from '../screens/MiCuentaScreen';
import { fijarToken } from '../services/api';
import ImagenComprobante from './ImagenComprobante';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

const permiso = (granted, canAskAgain) => ({ granted, canAskAgain, status: granted ? 'granted' : 'denied' });
const cuenta = { deuda: 0, limiteCredito: 50, movimientos: [] };

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('Mi cuenta', () => {
  it('con la cámara bloqueada para siempre ofrece abrir los ajustes', async () => {
    ImagePicker.requestCameraPermissionsAsync.mockResolvedValue(permiso(false, false));
    await render(<MiCuentaScreen cuenta={cuenta} comprobantes={[]} onSubirComprobante={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Cámara' }));
    expect(screen.getByText(/está bloqueado/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir ajustes' }));
    expect(Linking.openSettings).toHaveBeenCalled();
  });

  it('si todavía se puede preguntar, no manda a los ajustes', async () => {
    ImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue(permiso(false, true));
    await render(<MiCuentaScreen cuenta={cuenta} comprobantes={[]} onSubirComprobante={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Galería' }));
    expect(screen.getByText('Debes permitir el acceso a la galería')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Abrir ajustes' })).toBeNull();
  });
});

describe('captura del comprobante', () => {
  it('si no se pudo cargar, Reintentar la pide otra vez', async () => {
    fijarToken('t');
    global.fetch = jest
      .fn()
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValue({ ok: true, status: 200, headers: { get: () => 'image/jpeg' } });
    await render(<ImagenComprobante url="https://servidor/api/v1/archivos/9" />);
    expect(await screen.findByText('No se pudo mostrar la captura')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar cargar la captura' }));
    expect(await screen.findByLabelText('Captura del comprobante')).toBeOnTheScreen();
    expect(global.fetch).toHaveBeenCalledTimes(2);
    fijarToken(null);
  });
});
