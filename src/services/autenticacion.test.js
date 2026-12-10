import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { borrarToken, consultarPerfilProtegido, guardarToken, iniciarSesion, leerToken } from './autenticacion';

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(),
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const sistemaOriginal = Platform.OS;

function respuestaJson(status, cuerpo) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => cuerpo,
  };
}

describe('autenticacion', () => {
  beforeEach(async () => {
    Platform.OS = 'ios';
    SecureStore.isAvailableAsync.mockResolvedValue(true);
    SecureStore.setItemAsync.mockResolvedValue(undefined);
    SecureStore.getItemAsync.mockResolvedValue(null);
    SecureStore.deleteItemAsync.mockResolvedValue(undefined);
    await borrarToken();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    Platform.OS = sistemaOriginal;
  });

  it('inicia sesión cuando el servidor responde 200', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(200, {
        accessToken: 'token-valido',
        id: 1,
        username: 'emilys',
        firstName: 'Emily',
        lastName: 'Johnson',
      })
    );

    await expect(iniciarSesion('emilys', 'emilyspass')).resolves.toEqual({
      token: 'token-valido',
      usuario: { id: 1, username: 'emilys', nombre: 'Emily Johnson' },
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://dummyjson.com/auth/login',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('rechaza el login con HTTP 401', async () => {
    global.fetch.mockResolvedValue(respuestaJson(401, { message: 'Invalid credentials' }));
    await expect(iniciarSesion('emilys', 'mala')).rejects.toMatchObject({
      message: 'Invalid credentials',
      status: 401,
    });
  });

  it('marca 401 y 403 al consultar el recurso protegido con un token inválido', async () => {
    global.fetch.mockResolvedValueOnce(respuestaJson(401, { message: 'Invalid token' }));
    await expect(consultarPerfilProtegido('token-invalido')).rejects.toMatchObject({
      message: 'Invalid token',
      status: 401,
    });

    global.fetch.mockResolvedValueOnce(respuestaJson(403, { message: 'Forbidden' }));
    await expect(consultarPerfilProtegido('token-invalido')).rejects.toMatchObject({
      message: 'Forbidden',
      status: 403,
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://dummyjson.com/auth/me',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer token-invalido' },
      })
    );
  });

  it('explica un error de red sin inventar un código HTTP', async () => {
    global.fetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(consultarPerfilProtegido('token-valido')).rejects.toThrow(/conexión/i);
    await expect(iniciarSesion('emilys', 'emilyspass')).rejects.toThrow(/conexión/i);
  });

  it('guarda y lee el token con SecureStore cuando está disponible', async () => {
    await expect(guardarToken('abc')).resolves.toBe('seguro');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('mano_dura_token_laboratorio', 'abc');
    SecureStore.getItemAsync.mockResolvedValue('abc');
    await expect(leerToken()).resolves.toBe('abc');
  });

  it('en web no llama a SecureStore y conserva el token solo en memoria', async () => {
    Platform.OS = 'web';
    SecureStore.setItemAsync.mockClear();
    SecureStore.deleteItemAsync.mockClear();
    await expect(guardarToken('en-memoria')).resolves.toBe('memoria');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    await expect(leerToken()).resolves.toBe('en-memoria');
    await borrarToken();
    await expect(leerToken()).resolves.toBeNull();
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });
});
