/**
 * sincronizacion.test.js — Envío de la cola contra un servidor simulado que
 * respeta la clave de idempotencia, con la base local sobre un SQLite real.
 */
import * as sqliteDeNode from '../pruebas/sqliteDeNode';
import { diferida } from '../pruebas/datos';

let mockServidor;
jest.mock('./tienda', () => ({ crearSolicitud: (datos) => mockServidor.crear(datos) }));
jest.mock('expo-crypto', () => {
  const { webcrypto } = jest.requireActual('node:crypto');
  return {
    randomUUID: jest.fn(() => webcrypto.randomUUID()),
    getRandomValues: (bytes) => webcrypto.getRandomValues(bytes),
  };
});
let mockSinRed = false;
jest.mock('./conexion', () => ({ redCortada: async () => mockSinRed }));

const ANA = '2';
const LUIS = '3';
const pedido = (id, cantidad = 1) => ({
  id,
  items: [{ productoId: '1', nombre: 'Arroz', precio: 1.5, cantidad }],
  nota: '',
});

// Carga los módulos de nuevo sobre las mismas bases: como cerrar la app y abrirla
function abrirApp() {
  let modulos;
  jest.isolateModules(() => {
    jest.doMock('expo-sqlite', () => sqliteDeNode);
    modulos = {
      base: require('./baseDatos'),
      motor: require('./sincronizacion'),
      ErrorNegocio: require('./errores').ErrorNegocio,
    };
  });
  return modulos;
}

// Guarda cada clave una sola vez. fallar(llamada) permite simular problemas.
function crearServidor() {
  const reservas = new Map();
  const llamadas = [];
  return {
    reservas,
    llamadas,
    antes: async () => {}, // falla antes de guardar
    despues: async () => {}, // guarda, pero se pierde la respuesta
    async crear(datos) {
      llamadas.push(datos);
      await this.antes(datos);
      const clave = datos.claveIdempotencia;
      if (!reservas.has(clave))
        reservas.set(clave, { id: reservas.size + 1, codigo: `100${reservas.size}`, estado: 'Pendiente', total: 1.5 });
      await this.despues(datos);
      return reservas.get(clave);
    },
  };
}

let app;
let vigente;
const sincronizar = (opciones) =>
  app.motor.sincronizar({ usuarioId: ANA, vigente: () => vigente, alCambiar: () => {}, ...opciones });
const falla = (codigo, status) => Object.assign(new app.ErrorNegocio(codigo, `Motivo ${codigo}`), { status });

beforeEach(() => {
  sqliteDeNode.borrarBases();
  mockServidor = crearServidor();
  mockSinRed = false;
  vigente = true;
  app = abrirApp();
});

it('envía en orden, con la clave de cada una y solo los datos que espera el servidor', async () => {
  await app.base.encolar(ANA, pedido('a'), 2000);
  await app.base.encolar(ANA, pedido('b'), 1000);
  const resumen = await sincronizar();
  expect(mockServidor.llamadas).toEqual([
    { items: [{ productoId: '1', cantidad: 1 }], nota: '', claveIdempotencia: 'b' },
    { items: [{ productoId: '1', cantidad: 1 }], nota: '', claveIdempotencia: 'a' },
  ]);
  expect(resumen).toMatchObject({
    rechazadas: [],
    error: null,
    enviadas: [
      { id: 'b', codigo: '1000' },
      { id: 'a', codigo: '1001' },
    ],
  });
  expect(await app.base.leerCola(ANA)).toEqual([]);
});

it('si el servidor guardó pero se perdió la respuesta, repetir no duplica', async () => {
  await app.base.encolar(ANA, pedido('a'));
  mockServidor.despues = async () => {
    throw falla('TIEMPO_AGOTADO');
  };
  expect((await sincronizar()).error.codigo).toBe('TIEMPO_AGOTADO');
  expect((await app.base.leerCola(ANA))[0]).toMatchObject({ estado: 'pendiente', incierta: true });

  mockServidor.despues = async () => {};
  expect((await sincronizar()).enviadas).toHaveLength(1);
  expect(mockServidor.llamadas.map((l) => l.claveIdempotencia)).toEqual(['a', 'a']);
  expect(mockServidor.reservas.size).toBe(1);
});

it('si la app se cierra a mitad del envío, al abrirla se reintenta con la misma clave', async () => {
  await app.base.encolar(ANA, pedido('a'));
  const respuesta = diferida();
  mockServidor.despues = () => respuesta.promesa;
  sincronizar(); // nunca termina: la app se cerró
  while (mockServidor.reservas.size === 0) await new Promise(setImmediate);

  app = abrirApp();
  mockServidor.despues = async () => {};
  expect((await app.base.leerCola(ANA))[0]).toMatchObject({ estado: 'pendiente', incierta: true });
  expect((await sincronizar()).enviadas).toHaveLength(1);
  expect(mockServidor.reservas.size).toBe(1);
  expect(await app.base.leerCola(ANA)).toEqual([]);
});

describe('clasificación de las fallas', () => {
  it.each([
    ['SIN_CONEXION', undefined, true],
    ['TIEMPO_AGOTADO', undefined, true],
    ['ERROR_SERVIDOR', 502, true],
    ['ERROR_INTERNO', 500, true],
    ['RESPUESTA_INVALIDA', undefined, true],
    ['DEMASIADOS_INTENTOS', 429, false],
    ['SESION_EXPIRADA', undefined, false],
    ['NO_AUTENTICADO', 401, false],
    ['ERROR_SERVIDOR', 404, false], // página de error del proxy: no es una respuesta de la tienda
  ])('%s (%s) deja la solicitud pendiente; pudo llegar: %s', async (codigo, status, incierta) => {
    await app.base.encolar(ANA, pedido('a'));
    mockServidor.antes = async () => {
      throw falla(codigo, status);
    };
    const resumen = await sincronizar();
    expect(resumen.error.codigo).toBe(codigo);
    expect((await app.base.leerCola(ANA))[0]).toMatchObject({ estado: 'pendiente', incierta });
  });

  it('sin ninguna red la solicitud no pudo salir del celular', async () => {
    await app.base.encolar(ANA, pedido('a'));
    mockSinRed = true;
    mockServidor.antes = async () => {
      throw falla('SIN_CONEXION');
    };
    await sincronizar();
    expect((await app.base.leerCola(ANA))[0].incierta).toBe(false);
  });

  it('una duda anterior no se borra con una falla que no llegó', async () => {
    await app.base.encolar(ANA, pedido('a'));
    await app.base.actualizarEnCola(ANA, 'a', { incierta: true });
    mockSinRed = true;
    mockServidor.antes = async () => {
      throw falla('SIN_CONEXION');
    };
    await sincronizar();
    expect((await app.base.leerCola(ANA))[0].incierta).toBe(true);
  });

  it.each([
    ['STOCK_INSUFICIENTE', 409],
    ['LIMITE_CREDITO_SUPERADO', 409],
    ['NO_ENCONTRADO', 404],
    ['VALIDACION', 400],
  ])('%s la rechaza con su motivo y sigue con la siguiente', async (codigo, status) => {
    await app.base.encolar(ANA, pedido('a'), 1);
    await app.base.encolar(ANA, pedido('b'), 2);
    mockServidor.antes = async ({ claveIdempotencia }) => {
      if (claveIdempotencia === 'a') throw falla(codigo, status);
    };
    const resumen = await sincronizar();
    expect(resumen.rechazadas).toEqual([{ id: 'a', error: expect.objectContaining({ codigo }) }]);
    expect(resumen.enviadas.map((e) => e.id)).toEqual(['b']);
    const [rechazada] = await app.base.leerCola(ANA);
    expect(rechazada).toMatchObject({ id: 'a', estado: 'rechazada', incierta: false });
    expect(rechazada.error).not.toBe('');

    await sincronizar(); // una rechazada no se vuelve a enviar sola
    expect(mockServidor.llamadas).toHaveLength(2);
  });
});

it('sin conexión se detiene en la primera: no prueba con las demás', async () => {
  await app.base.encolar(ANA, pedido('a'), 1);
  await app.base.encolar(ANA, pedido('b'), 2);
  mockServidor.antes = async () => {
    throw falla('SIN_CONEXION');
  };
  await sincronizar();
  expect(mockServidor.llamadas).toHaveLength(1);
});

it('una solicitud que siempre rompe al servidor no bloquea a las siguientes', async () => {
  await app.base.encolar(ANA, pedido('a'), 1);
  await app.base.encolar(ANA, pedido('b'), 2);
  mockServidor.antes = async ({ claveIdempotencia }) => {
    if (claveIdempotencia === 'a') throw falla('ERROR_INTERNO', 500);
  };
  const resumen = await sincronizar();
  expect(resumen.enviadas.map((e) => e.id)).toEqual(['b']);
  expect(resumen.error.codigo).toBe('ERROR_INTERNO');
});

it('dos sincronizaciones a la vez no envían dos veces la misma solicitud', async () => {
  await app.base.encolar(ANA, pedido('a'));
  let enCurso = 0;
  let maximo = 0;
  mockServidor.antes = async () => {
    maximo = Math.max(maximo, ++enCurso);
    await new Promise(setImmediate);
  };
  mockServidor.despues = async () => {
    enCurso -= 1;
  };
  await Promise.all([sincronizar(), sincronizar(), sincronizar()]);
  expect(mockServidor.llamadas).toHaveLength(1);
  expect(maximo).toBe(1);
});

describe('cambio de cuenta', () => {
  it('cerrar la sesión a mitad del envío detiene el resto, pero registra lo que el servidor confirmó', async () => {
    await app.base.encolar(ANA, pedido('a'), 1);
    await app.base.encolar(ANA, pedido('b'), 2);
    const respuesta = diferida();
    mockServidor.despues = () => respuesta.promesa;
    const enCurso = sincronizar();
    while (mockServidor.reservas.size === 0) await new Promise(setImmediate);
    vigente = false;
    respuesta.resolver();
    await enCurso;
    expect(mockServidor.llamadas).toHaveLength(1);
    expect((await app.base.leerCola(ANA)).map((e) => e.id)).toEqual(['b']);
  });

  it('cada cuenta envía solo lo suyo', async () => {
    await app.base.encolar(ANA, pedido('a'));
    await sincronizar({ usuarioId: LUIS });
    expect(mockServidor.llamadas).toHaveLength(0);
    expect(await app.base.leerCola(ANA)).toHaveLength(1);
  });
});

describe('espera creciente', () => {
  let ahora;
  beforeEach(() => {
    ahora = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => ahora);
  });
  afterEach(() => jest.restoreAllMocks());

  it('crece en cada falla, tiene un máximo y se reinicia al lograrlo', async () => {
    await app.base.encolar(ANA, pedido('a'));
    mockServidor.antes = async () => {
      throw falla('TIEMPO_AGOTADO');
    };
    const esperas = [];
    for (let i = 0; i < 9; i++) esperas.push((await sincronizar()).reintentarEn);
    expect(esperas.slice(0, 4)).toEqual([5000, 10000, 20000, 40000]);
    expect(Math.max(...esperas)).toBe(300000);

    mockServidor.antes = async () => {};
    expect((await sincronizar()).reintentarEn).toBeNull();
    await app.base.encolar(ANA, pedido('b'));
    mockServidor.antes = async () => {
      throw falla('TIEMPO_AGOTADO');
    };
    expect((await sincronizar()).reintentarEn).toBe(5000);
  });

  it('un intento automático respeta la espera si el servidor está en problemas; uno pedido por la persona no', async () => {
    await app.base.encolar(ANA, pedido('a'));
    mockServidor.antes = async () => {
      throw falla('ERROR_SERVIDOR', 503);
    };
    await sincronizar();
    ahora += 2000;
    expect(await sincronizar({ automatica: true })).toMatchObject({ reintentarEn: 3000, error: null });
    expect(mockServidor.llamadas).toHaveLength(1);
    ahora += 3000;
    await sincronizar({ automatica: true });
    expect(mockServidor.llamadas).toHaveLength(2);
    await sincronizar();
    expect(mockServidor.llamadas).toHaveLength(3);
  });

  it('si lo que faltaba era la red, recuperarla permite intentar enseguida', async () => {
    await app.base.encolar(ANA, pedido('a'));
    mockServidor.antes = async () => {
      throw falla('SIN_CONEXION');
    };
    await sincronizar();
    mockServidor.antes = async () => {};
    expect((await sincronizar({ automatica: true })).enviadas).toHaveLength(1);
  });
});

describe('descartar', () => {
  it('quita la solicitud y no se envía', async () => {
    await app.base.encolar(ANA, pedido('a'));
    await expect(app.motor.descartar(ANA, 'a')).resolves.toBe(true);
    await sincronizar();
    expect(mockServidor.llamadas).toHaveLength(0);
  });

  it('no permite quitar la que se está enviando en ese momento', async () => {
    await app.base.encolar(ANA, pedido('a'));
    const respuesta = diferida();
    mockServidor.antes = () => respuesta.promesa;
    const avisos = [];
    const enCurso = sincronizar({ alCambiar: (id) => avisos.push(id) });
    while (mockServidor.llamadas.length === 0) await new Promise(setImmediate);
    expect(avisos).toEqual(['a']);
    await expect(app.motor.descartar(ANA, 'a')).resolves.toBe(false);
    respuesta.resolver();
    await enCurso;
    expect(avisos).toEqual(['a', null]);
    expect(await app.base.leerCola(ANA)).toEqual([]);
  });
});

it('genera claves UUID v4 distintas, también sin contexto seguro en el navegador', () => {
  const { nuevaClave } = require('../utils/uuid');
  const Crypto = require('expo-crypto');
  const uuid4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  expect(nuevaClave()).toMatch(uuid4);
  // En http:// (salvo localhost) el navegador no ofrece randomUUID, pero sí getRandomValues
  Crypto.randomUUID.mockImplementation(() => {
    throw new TypeError('randomUUID is not a function');
  });
  const claves = new Set(Array.from({ length: 50 }, nuevaClave));
  expect(claves.size).toBe(50);
  claves.forEach((clave) => expect(clave).toMatch(uuid4));
});
