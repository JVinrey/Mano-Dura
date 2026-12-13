import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { obtenerToken } from './api';
import { registrarParaPush } from './notificaciones';
import { cerrarSesion, iniciarSesion, registrarCuenta, restaurarSesion } from './sesion';

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(),
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('./notificaciones', () => ({
  registrarParaPush: jest.fn(),
}));

const sistemaOriginal = Platform.OS;

function respuestaJson(status, cuerpo) {
  return { ok: status >= 200 && status < 300, status, json: async () => cuerpo };
}

const USUARIO_SERVIDOR = { id: 2, correo: 'ana@mitienda.com', nombre: 'Ana', rol: 'cliente', clienteId: 1 };

describe('sesion', () => {
  beforeEach(async () => {
    Platform.OS = 'android';
    SecureStore.isAvailableAsync.mockResolvedValue(true);
    SecureStore.setItemAsync.mockResolvedValue(undefined);
    SecureStore.getItemAsync.mockResolvedValue(null);
    SecureStore.deleteItemAsync.mockResolvedValue(undefined);
    registrarParaPush.mockResolvedValue({ ok: false, mensaje: 'Permiso denegado' });
    global.fetch = jest.fn();
    await cerrarSesion();
  });

  afterAll(() => {
    Platform.OS = sistemaOriginal;
  });

  it('inicia sesión, guarda el token en el almacén seguro y devuelve el usuario de la app', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { token: 'jwt', usuario: USUARIO_SERVIDOR }));

    const usuario = await iniciarSesion(' Ana@MiTienda.com ', '123456');

    expect(usuario).toEqual({ id: '2', nombre: 'Ana', rol: 'cliente', correo: 'ana@mitienda.com', clienteId: '1' });
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ correo: 'ana@mitienda.com', clave: '123456' });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('mano_dura_sesion_token', 'jwt');
    expect(obtenerToken()).toBe('jwt');
  });

  it('restaura la sesión guardada con /auth/yo', async () => {
    SecureStore.getItemAsync.mockResolvedValue('jwt-guardado');
    global.fetch.mockResolvedValue(respuestaJson(200, { usuario: USUARIO_SERVIDOR }));

    await expect(restaurarSesion()).resolves.toMatchObject({ id: '2', rol: 'cliente' });
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/auth\/yo$/);
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer jwt-guardado');
  });

  it('si el token guardado venció, lo borra y devuelve null', async () => {
    SecureStore.getItemAsync.mockResolvedValue('jwt-vencido');
    global.fetch.mockResolvedValue(respuestaJson(401, { error: { codigo: 'NO_AUTENTICADO', mensaje: 'x' } }));

    await expect(restaurarSesion()).resolves.toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('mano_dura_sesion_token');
    expect(obtenerToken()).toBeNull();
  });

  it('sin sesión guardada no llama al servidor', async () => {
    await expect(restaurarSesion()).resolves.toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('en web guarda la sesión solo en memoria', async () => {
    Platform.OS = 'web';
    global.fetch.mockResolvedValue(respuestaJson(200, { token: 'jwt-web', usuario: USUARIO_SERVIDOR }));
    await iniciarSesion('ana@mitienda.com', '123456');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('pide el permiso, registra el token push y lo da de baja al cerrar sesión', async () => {
    registrarParaPush.mockResolvedValue({ ok: true, token: 'ExponentPushToken[abcdefghijkl]' });
    global.fetch
      .mockResolvedValueOnce(respuestaJson(200, { token: 'jwt', usuario: USUARIO_SERVIDOR }))
      .mockResolvedValueOnce(respuestaJson(201, { pushToken: { id: 1 } }))
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => null });

    await iniciarSesion('ana@mitienda.com', '123456');
    // El registro push corre en segundo plano: esperamos a que termine
    await new Promise((listo) => setTimeout(listo, 0));
    expect(global.fetch.mock.calls[1][0]).toMatch(/\/push-tokens$/);
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({
      token: 'ExponentPushToken[abcdefghijkl]',
      plataforma: 'android',
    });

    await cerrarSesion();
    expect(global.fetch.mock.calls[2][1].method).toBe('DELETE');
    expect(obtenerToken()).toBeNull();
  });

  it('cerrar sesión con el servidor lento no borra la sesión de quien entra después', async () => {
    registrarParaPush.mockResolvedValueOnce({ ok: true, token: 'ExponentPushToken[abcdefghijkl]' });
    global.fetch
      .mockResolvedValueOnce(respuestaJson(200, { token: 'jwt-ana', usuario: USUARIO_SERVIDOR }))
      .mockResolvedValueOnce(respuestaJson(201, { pushToken: { id: 1 } }));
    await iniciarSesion('ana@mitienda.com', '123456');
    await new Promise((listo) => setTimeout(listo, 0));

    let responderBaja;
    global.fetch.mockReturnValueOnce(new Promise((resolver) => (responderBaja = resolver)));
    const cierre = cerrarSesion();
    expect(obtenerToken()).toBeNull();
    expect(global.fetch.mock.lastCall[1].headers.Authorization).toBe('Bearer jwt-ana');

    global.fetch.mockResolvedValueOnce(
      respuestaJson(200, { token: 'jwt-luis', usuario: { ...USUARIO_SERVIDOR, id: 3 } })
    );
    await iniciarSesion('luis@mitienda.com', '123456');
    responderBaja(respuestaJson(401, {})); // el token de Ana ya no servía
    await cierre;

    expect(obtenerToken()).toBe('jwt-luis');
  });

  it('crea la cuenta, deja la sesión abierta e informa si se vinculó a un cliente de mostrador', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(201, { token: 'jwt-nuevo', usuario: { ...USUARIO_SERVIDOR, id: 4, clienteId: 3 }, clienteVinculado: true })
    );

    const resultado = await registrarCuenta({
      nombre: ' Ana ',
      correo: ' Ana@Correo.com ',
      telefono: '+593 99 000 0001',
      clave: '123456',
    });

    expect(global.fetch.mock.calls[0][0]).toMatch(/\/auth\/registro$/);
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
      nombre: 'Ana',
      correo: 'ana@correo.com',
      telefono: '+593 99 000 0001',
      clave: '123456',
    });
    expect(resultado).toEqual({
      usuario: { id: '4', nombre: 'Ana', rol: 'cliente', correo: 'ana@mitienda.com', clienteId: '3' },
      clienteVinculado: true,
    });
    expect(obtenerToken()).toBe('jwt-nuevo');
  });

  it('el correo en uso llega como error del servidor', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(409, { error: { codigo: 'CORREO_EN_USO', mensaje: 'Ese correo ya está registrado.' } })
    );
    await expect(
      registrarCuenta({ nombre: 'Ana', correo: 'a@b.com', telefono: '0990000001', clave: '123456' })
    ).rejects.toMatchObject({ codigo: 'CORREO_EN_USO', message: 'Ese correo ya está registrado.' });
  });
});
