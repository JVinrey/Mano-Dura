import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { obtenerToken } from './api';
import { olvidarRegistroPush, registrarParaPush } from './notificaciones';
import { cerrarSesion, confirmarSesion, iniciarSesion, registrarCuenta, restaurarSesion } from './sesion';

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(),
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('./notificaciones', () => ({
  registrarParaPush: jest.fn(),
  olvidarRegistroPush: jest.fn(),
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
    olvidarRegistroPush.mockClear();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    Platform.OS = sistemaOriginal;
  });

  it('inicia sesión, guarda el token en el almacén seguro y devuelve el usuario de la app', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { token: 'tok', usuario: USUARIO_SERVIDOR }));

    const usuario = await iniciarSesion(' Ana@MiTienda.com ', '123456');

    expect(usuario).toEqual({ id: '2', nombre: 'Ana', rol: 'cliente', correo: 'ana@mitienda.com', clienteId: '1' });
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ correo: 'ana@mitienda.com', clave: '123456' });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('mano_dura_sesion_token', 'tok');
    expect(obtenerToken()).toBe('tok');
  });

  it('restaura la sesión guardada con /auth/yo', async () => {
    SecureStore.getItemAsync.mockResolvedValue('tok-guardado');
    global.fetch.mockResolvedValue(respuestaJson(200, { usuario: USUARIO_SERVIDOR }));

    await expect(restaurarSesion()).resolves.toMatchObject({ id: '2', rol: 'cliente' });
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/auth\/yo$/);
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok-guardado');
  });

  it('si el token guardado venció, lo borra y devuelve null', async () => {
    SecureStore.getItemAsync.mockResolvedValue('tok-vencido');
    global.fetch.mockResolvedValue(respuestaJson(401, { error: { codigo: 'NO_AUTENTICADO', mensaje: 'x' } }));

    await expect(restaurarSesion()).resolves.toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('mano_dura_sesion_token');
    expect(obtenerToken()).toBeNull();
  });

  describe('sin esperar al servidor', () => {
    const ANA = { id: '2', nombre: 'Ana', rol: 'cliente', correo: 'ana@mitienda.com', clienteId: '1' };
    const guardados = (token, usuario) =>
      SecureStore.getItemAsync.mockImplementation(async (clave) => (clave.endsWith('token') ? token : usuario));

    it('con token y usuario guardados entra sin red y deja el token listo', async () => {
      guardados('tok-guardado', JSON.stringify(ANA));
      await expect(restaurarSesion()).resolves.toEqual(ANA);
      expect(global.fetch).not.toHaveBeenCalled();
      expect(obtenerToken()).toBe('tok-guardado');
    });

    it('con el usuario guardado dañado lo pide al servidor; sin red ofrece reintentar', async () => {
      guardados('tok-guardado', '{roto');
      global.fetch.mockRejectedValue(new TypeError('Network request failed'));
      await expect(restaurarSesion()).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
      expect(obtenerToken()).toBeNull();
    });

    it('confirmar trae el usuario actualizado y lo guarda', async () => {
      guardados('tok-guardado', JSON.stringify(ANA));
      await restaurarSesion();
      global.fetch.mockResolvedValue(respuestaJson(200, { usuario: { ...USUARIO_SERVIDOR, nombre: 'Ana María' } }));
      await expect(confirmarSesion()).resolves.toMatchObject({ nombre: 'Ana María' });
      expect(JSON.parse(SecureStore.setItemAsync.mock.lastCall[1]).nombre).toBe('Ana María');
    });

    it('si al confirmar no hay red, la sesión sigue abierta', async () => {
      guardados('tok-guardado', JSON.stringify(ANA));
      await restaurarSesion();
      SecureStore.deleteItemAsync.mockClear();
      global.fetch.mockRejectedValue(new TypeError('Network request failed'));
      await expect(confirmarSesion()).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
      expect(obtenerToken()).toBe('tok-guardado');
      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    });

    it('si al confirmar el token venció, lo borra', async () => {
      guardados('tok-guardado', JSON.stringify(ANA));
      await restaurarSesion();
      global.fetch.mockResolvedValue(respuestaJson(401, {}));
      await expect(confirmarSesion()).rejects.toMatchObject({ codigo: 'SESION_EXPIRADA' });
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('mano_dura_sesion_token');
    });

    it('una confirmación que llega después de salir no vuelve a guardar la sesión', async () => {
      guardados('tok-guardado', JSON.stringify(ANA));
      await restaurarSesion();
      let responder;
      global.fetch.mockReturnValueOnce(new Promise((resolver) => (responder = resolver)));
      const confirmacion = confirmarSesion();
      await cerrarSesion();
      SecureStore.setItemAsync.mockClear();
      responder(respuestaJson(200, { usuario: USUARIO_SERVIDOR }));
      await expect(confirmacion).resolves.toBeNull();
      expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    });
  });

  it('sin sesión guardada no llama al servidor', async () => {
    await expect(restaurarSesion()).resolves.toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('en web guarda la sesión solo en memoria', async () => {
    Platform.OS = 'web';
    global.fetch.mockResolvedValue(respuestaJson(200, { token: 'tok-web', usuario: USUARIO_SERVIDOR }));
    await iniciarSesion('ana@mitienda.com', '123456');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('pide el permiso, registra el token push y lo da de baja al cerrar sesión con /auth/logout', async () => {
    registrarParaPush.mockResolvedValue({ ok: true, token: 'ExponentPushToken[abcdefghijkl]' });
    global.fetch
      .mockResolvedValueOnce(respuestaJson(200, { token: 'tok', usuario: USUARIO_SERVIDOR }))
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
    const [url, { method, body, headers }] = global.fetch.mock.calls[2];
    expect([method, url.endsWith('/auth/logout'), headers.Authorization]).toEqual(['POST', true, 'Bearer tok']);
    expect(JSON.parse(body)).toEqual({ pushToken: 'ExponentPushToken[abcdefghijkl]' });
    expect(obtenerToken()).toBeNull();
    expect(olvidarRegistroPush).not.toHaveBeenCalled();
  });

  describe('cerrar sesión', () => {
    const entrarSinPush = async () => {
      global.fetch.mockResolvedValueOnce(respuestaJson(200, { token: 'tok', usuario: USUARIO_SERVIDOR }));
      await iniciarSesion('ana@mitienda.com', '123456');
      await new Promise((listo) => setTimeout(listo, 0));
    };

    it('sin token push avisa al servidor con un cuerpo vacío y borra la sesión guardada', async () => {
      await entrarSinPush();
      global.fetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => null });
      await cerrarSesion();
      expect(global.fetch.mock.lastCall[0]).toMatch(/\/auth\/logout$/);
      expect(JSON.parse(global.fetch.mock.lastCall[1].body)).toEqual({});
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('mano_dura_sesion_token');
      expect(olvidarRegistroPush).not.toHaveBeenCalled();
    });

    it('sin red cierra igual e invalida el registro push del celular', async () => {
      await entrarSinPush();
      global.fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
      await cerrarSesion();
      expect(obtenerToken()).toBeNull();
      expect(olvidarRegistroPush).toHaveBeenCalledTimes(1);
    });

    it('da de baja el token push registrado antes de cerrar y abrir la app', async () => {
      const guardado = { mano_dura_sesion_token: 'tok-guardado', mano_dura_sesion_push: 'ExponentPushToken[viejo]' };
      SecureStore.getItemAsync.mockImplementation(async (clave) => guardado[clave] ?? null);
      global.fetch.mockResolvedValueOnce(respuestaJson(200, { usuario: USUARIO_SERVIDOR }));
      await restaurarSesion();
      global.fetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => null });
      await cerrarSesion();
      expect(JSON.parse(global.fetch.mock.lastCall[1].body)).toEqual({ pushToken: 'ExponentPushToken[viejo]' });
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('mano_dura_sesion_push');
    });

    it('si otra cuenta entró mientras se esperaba, no toca su registro push', async () => {
      await entrarSinPush();
      let responder;
      global.fetch.mockReturnValueOnce(new Promise((resolver) => (responder = resolver)));
      const cierre = cerrarSesion();
      global.fetch.mockResolvedValueOnce(respuestaJson(200, { token: 'tok-luis', usuario: { ...USUARIO_SERVIDOR, id: 3 } }));
      await iniciarSesion('luis@mitienda.com', '123456');
      responder(respuestaJson(500, {}));
      await cierre;
      expect(olvidarRegistroPush).not.toHaveBeenCalled();
      expect(obtenerToken()).toBe('tok-luis');
      global.fetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => null });
      await cerrarSesion();
    });
  });

  it('cerrar sesión con el servidor lento no borra la sesión de quien entra después', async () => {
    registrarParaPush.mockResolvedValueOnce({ ok: true, token: 'ExponentPushToken[abcdefghijkl]' });
    global.fetch
      .mockResolvedValueOnce(respuestaJson(200, { token: 'tok-ana', usuario: USUARIO_SERVIDOR }))
      .mockResolvedValueOnce(respuestaJson(201, { pushToken: { id: 1 } }));
    await iniciarSesion('ana@mitienda.com', '123456');
    await new Promise((listo) => setTimeout(listo, 0));

    let responderBaja;
    global.fetch.mockReturnValueOnce(new Promise((resolver) => (responderBaja = resolver)));
    const cierre = cerrarSesion();
    expect(obtenerToken()).toBeNull();
    expect(global.fetch.mock.lastCall[1].headers.Authorization).toBe('Bearer tok-ana');

    global.fetch.mockResolvedValueOnce(
      respuestaJson(200, { token: 'tok-luis', usuario: { ...USUARIO_SERVIDOR, id: 3 } })
    );
    await iniciarSesion('luis@mitienda.com', '123456');
    responderBaja(respuestaJson(401, {})); // el token de Ana ya no servía
    await cierre;

    expect(obtenerToken()).toBe('tok-luis');
  });

  it('la cuenta que entra después registra el mismo token push para ella', async () => {
    registrarParaPush.mockResolvedValue({ ok: true, token: 'ExponentPushToken[abcdefghijkl]' });
    const entrar = async (token, id) => {
      global.fetch
        .mockResolvedValueOnce(respuestaJson(200, { token, usuario: { ...USUARIO_SERVIDOR, id } }))
        .mockResolvedValueOnce(respuestaJson(201, { pushToken: { id } }));
      await iniciarSesion('x@mitienda.com', '123456');
      await new Promise((listo) => setTimeout(listo, 0));
    };
    await entrar('tok-ana', 2);
    global.fetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => null });
    await cerrarSesion();
    await entrar('tok-luis', 3);

    const [url, { method, headers }] = global.fetch.mock.lastCall;
    expect([method, url.endsWith('/push-tokens'), headers.Authorization]).toEqual(['POST', true, 'Bearer tok-luis']);

    global.fetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => null });
    await cerrarSesion(); // Deja el módulo sin token para la prueba siguiente
  });

  it('crea la cuenta, deja la sesión abierta e informa si se vinculó a un cliente de mostrador', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(201, { token: 'tok-nuevo', usuario: { ...USUARIO_SERVIDOR, id: 4, clienteId: 3 }, clienteVinculado: true })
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
    expect(obtenerToken()).toBe('tok-nuevo');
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
