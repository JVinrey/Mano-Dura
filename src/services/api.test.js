import {
  alSesionExpirada,
  encabezadosArchivo,
  errorDesdeRespuesta,
  fijarToken,
  obtenerToken,
  pedir,
  pedirArchivo,
  TIEMPO_MAXIMO,
  URL_SERVIDOR,
  urlAbsoluta,
} from './api';
import { ErrorNegocio } from './errores';

function respuestaJson(status, cuerpo) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => cuerpo,
  };
}

describe('api', () => {
  beforeEach(() => {
    fijarToken(null);
    global.fetch = jest.fn();
  });

  it('usa el servidor desplegado por defecto', () => {
    expect(URL_SERVIDOR).toBe('https://mano-dura-api-laravel.onrender.com');
  });

  it('envía JSON con el token Bearer y devuelve el cuerpo', async () => {
    fijarToken('abc');
    global.fetch.mockResolvedValue(respuestaJson(200, { productos: [] }));

    await expect(pedir('/productos', { metodo: 'POST', cuerpo: { a: 1 } })).resolves.toEqual({ productos: [] });

    const [url, opciones] = global.fetch.mock.calls[0];
    expect(url).toBe('https://mano-dura-api-laravel.onrender.com/api/v1/productos');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers.Authorization).toBe('Bearer abc');
    expect(opciones.headers['Content-Type']).toBe('application/json');
    expect(opciones.body).toBe('{"a":1}');
  });

  it('no envía el token en rutas públicas', async () => {
    fijarToken('abc');
    global.fetch.mockResolvedValue(respuestaJson(200, {}));
    await pedir('/auth/login', { metodo: 'POST', cuerpo: {}, autenticado: false });
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('convierte el error del servidor en ErrorNegocio con código, mensaje y detalles', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(409, {
        error: { codigo: 'STOCK_INSUFICIENTE', mensaje: 'No hay stock suficiente de "Pan".', detalles: { productoId: 3 } },
      })
    );

    const error = await pedir('/reservas', { metodo: 'POST', cuerpo: {} }).catch((e) => e);
    expect(error).toBeInstanceOf(ErrorNegocio);
    expect(error.codigo).toBe('STOCK_INSUFICIENTE');
    expect(error.message).toBe('No hay stock suficiente de "Pan".');
    expect(error.status).toBe(409);
    expect(error.detalles).toEqual({ productoId: 3 });
  });

  it('usa un mensaje genérico si la respuesta no trae el formato esperado', () => {
    const error = errorDesdeRespuesta(502, null);
    expect(error.codigo).toBe('ERROR_SERVIDOR');
    expect(error.message).toContain('HTTP 502');
  });

  it('traduce la falta de red a SIN_CONEXION', async () => {
    global.fetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(pedir('/productos')).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
  });

  it('un error propio al armar el cuerpo (foto ilegible) no se confunde con falta de red', async () => {
    global.fetch.mockRejectedValue(new ErrorNegocio('ARCHIVO_ILEGIBLE', 'No se pudo leer la foto'));
    await expect(pedir('/pagos', { metodo: 'POST', formulario: {} })).rejects.toMatchObject({ codigo: 'ARCHIVO_ILEGIBLE' });
  });

  it('traduce la espera cortada a TIEMPO_AGOTADO', async () => {
    const abortado = new Error('aborted');
    abortado.name = 'AbortError';
    global.fetch.mockRejectedValue(abortado);
    await expect(pedir('/productos')).rejects.toMatchObject({ codigo: 'TIEMPO_AGOTADO' });
  });

  // El fetch de Expo (Android e iOS) rechaza con un FetchError, sin name = 'AbortError'
  it('reconoce el tiempo agotado aunque el error no se llame AbortError', async () => {
    jest.useFakeTimers();
    global.fetch.mockImplementation(
      (_url, { signal }) =>
        new Promise((_resolver, rechazar) => {
          signal.addEventListener('abort', () => rechazar(new Error('fetch failed: canceled')));
        })
    );
    const pedido = pedir('/productos').catch((e) => e);
    jest.advanceTimersByTime(TIEMPO_MAXIMO);
    expect((await pedido).codigo).toBe('TIEMPO_AGOTADO');
    jest.useRealTimers();
  });

  it('con 401 y sesión abierta borra el token y avisa que la sesión expiró', async () => {
    const aviso = jest.fn();
    const quitar = alSesionExpirada(aviso);
    fijarToken('vencido');
    global.fetch.mockResolvedValue(
      respuestaJson(401, { error: { codigo: 'NO_AUTENTICADO', mensaje: 'El token no es válido o expiró.' } })
    );

    await expect(pedir('/reservas')).rejects.toMatchObject({ codigo: 'SESION_EXPIRADA' });
    expect(obtenerToken()).toBeNull();
    expect(aviso).toHaveBeenCalledTimes(1);
    quitar();
  });

  it('un 401 tardío de la cuenta anterior no cierra la sesión actual', async () => {
    const aviso = jest.fn();
    const quitar = alSesionExpirada(aviso);
    fijarToken('cuenta-anterior');
    let responder;
    global.fetch.mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const pedido = pedir('/reservas');
    fijarToken('cuenta-actual');
    responder(respuestaJson(401, {}));

    await expect(pedido).rejects.toMatchObject({ codigo: 'SESION_EXPIRADA' });
    expect(obtenerToken()).toBe('cuenta-actual');
    expect(aviso).not.toHaveBeenCalled();
    quitar();
    fijarToken(null);
  });

  it('puede usar otro token que el de la sesión, y su 401 no la cierra', async () => {
    const aviso = jest.fn();
    const quitar = alSesionExpirada(aviso);
    fijarToken('cuenta-actual');
    global.fetch.mockResolvedValue(respuestaJson(401, {}));

    await expect(pedir('/auth/logout', { metodo: 'POST', token: 'cuenta-anterior' })).rejects.toMatchObject({
      codigo: 'SESION_EXPIRADA',
    });
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer cuenta-anterior');
    expect(obtenerToken()).toBe('cuenta-actual');
    expect(aviso).not.toHaveBeenCalled();
    quitar();
  });

  it('con 401 sin sesión (login fallido) devuelve el error del servidor', async () => {
    const aviso = jest.fn();
    const quitar = alSesionExpirada(aviso);
    global.fetch.mockResolvedValue(
      respuestaJson(401, { error: { codigo: 'NO_AUTENTICADO', mensaje: 'Correo o clave incorrectos.' } })
    );

    await expect(pedir('/auth/login', { metodo: 'POST', cuerpo: {}, autenticado: false })).rejects.toMatchObject({
      codigo: 'NO_AUTENTICADO',
    });
    expect(aviso).not.toHaveBeenCalled();
    quitar();
  });

  it('acepta respuestas 204 sin cuerpo', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 204, json: async () => { throw new Error('sin cuerpo'); } });
    await expect(pedir('/push-tokens', { metodo: 'DELETE', cuerpo: { token: 'x' } })).resolves.toBeNull();
  });

  it('un 200 que no es JSON (por ejemplo, el acceso de un Wi-Fi público) no cuenta como éxito', async () => {
    const html = { ok: true, status: 200, json: async () => JSON.parse('<html>') };
    global.fetch.mockResolvedValue(html);
    await expect(pedir('/reservas', { metodo: 'POST', cuerpo: {} })).rejects.toMatchObject({ codigo: 'RESPUESTA_INVALIDA' });
  });

  it('arma URLs absolutas para las imágenes', () => {
    expect(urlAbsoluta('/api/v1/archivos/7')).toBe('https://mano-dura-api-laravel.onrender.com/api/v1/archivos/7');
    expect(urlAbsoluta('https://cdn.ejemplo.com/a.png')).toBe('https://cdn.ejemplo.com/a.png');
    expect(urlAbsoluta(null)).toBeNull();
  });

  it('pide archivos privados con el token y devuelve su tipo', async () => {
    fijarToken('abc');
    expect(encabezadosArchivo()).toEqual({ Authorization: 'Bearer abc' });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/pdf; charset=binary' },
      blob: async () => ({ type: 'application/pdf' }),
    });
    await expect(pedirArchivo('https://x/api/v1/archivos/9', { metodo: 'HEAD' })).resolves.toEqual({
      tipo: 'application/pdf',
      blob: null,
    });
    expect(global.fetch.mock.calls[0][1]).toMatchObject({ method: 'HEAD', headers: { Authorization: 'Bearer abc' } });
  });

  it('un archivo inaccesible lanza ErrorNegocio', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404, headers: { get: () => '' } });
    await expect(pedirArchivo('https://x/api/v1/archivos/9')).rejects.toBeInstanceOf(ErrorNegocio);
    fijarToken(null);
  });
});

describe('despertar el servidor', () => {
  // Cada prueba con el módulo recién cargado: "despierto" empieza en false
  const cargarApi = () => {
    let modulo;
    jest.isolateModules(() => {
      modulo = require('./api');
    });
    return modulo;
  };

  it('pide /salud fuera de /api/v1, una sola vez aunque se llame dos veces', async () => {
    const api = cargarApi();
    global.fetch = jest.fn().mockResolvedValue(respuestaJson(200, { estado: 'ok' }));
    expect(api.servidorDespierto()).toBe(false);
    const [a, b] = await Promise.all([api.despertarServidor(), api.despertarServidor()]);
    expect([a, b]).toEqual([true, true]);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toBe('https://mano-dura-api-laravel.onrender.com/salud');
    expect(api.servidorDespierto()).toBe(true);
    // Ya despierto: no vuelve a preguntar
    await api.despertarServidor();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('sin red no lanza y queda dormido para reintentar después', async () => {
    const api = cargarApi();
    global.fetch = jest.fn().mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api.despertarServidor()).resolves.toBe(false);
    expect(api.servidorDespierto()).toBe(false);
    global.fetch.mockResolvedValueOnce(respuestaJson(503, { estado: 'error' }));
    await expect(api.despertarServidor()).resolves.toBe(true); // respondió: ya despertó
  });

  it('cualquier respuesta de una petición normal también lo marca despierto', async () => {
    const api = cargarApi();
    global.fetch = jest.fn().mockResolvedValue(respuestaJson(400, { error: { codigo: 'VALIDACION', mensaje: 'x' } }));
    await expect(api.pedir('/auth/login', { metodo: 'POST', cuerpo: {}, autenticado: false })).rejects.toBeInstanceOf(Error);
    expect(api.servidorDespierto()).toBe(true);
  });
});
