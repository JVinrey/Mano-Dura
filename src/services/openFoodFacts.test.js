/**
 * openFoodFacts.test.js — La consulta con la red simulada: ninguna prueba sale a internet.
 * Las respuestas copian la forma de las reales de la API v3.
 */
import { fijarToken } from './api';
import { descargarImagen } from './archivos';
import { ESPERA_MAXIMA, MAXIMO_POR_MINUTO, armarNombre, consultarProducto, descargarFoto, olvidarConsultas } from './openFoodFacts';

jest.mock('./archivos', () => ({ descargarImagen: jest.fn() }));

const COLA = '5449000000996';
const FOTO = 'https://images.openfoodfacts.org/images/products/544/900/000/0996/front_en.1129.400.jpg';

const responder = (status, cuerpo) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)),
});
const encontrado = (product) => responder(200, { status: 'success', result: { id: 'product_found' }, product });

// Rechaza como el fetch de Expo en el celular: un error sin name = 'AbortError'
const colgado = (_url, { signal }) =>
  new Promise((_resolver, rechazar) => {
    signal.addEventListener('abort', () => rechazar(new Error('fetch failed: canceled')));
  });

beforeEach(() => {
  olvidarConsultas();
  descargarImagen.mockReset();
  global.fetch = jest.fn();
});
afterEach(() => {
  jest.useRealTimers();
  fijarToken(null);
});

describe('consultarProducto', () => {
  it('devuelve nombre y foto, sin enviar el token de la tienda ni datos personales', async () => {
    fijarToken('token-de-la-tienda');
    global.fetch.mockResolvedValue(
      encontrado({ product_name: 'Coca-Cola Original', brands: 'COCA-COLA SERVICES SA/NV', quantity: '330 ml', image_front_url: FOTO })
    );
    expect(await consultarProducto(COLA)).toEqual({ codigo: COLA, nombre: 'Coca-Cola Original 330 ml', fotoUrl: FOTO });

    const [url, opciones] = global.fetch.mock.calls[0];
    expect(url).toMatch(/^https:\/\/world\.openfoodfacts\.org\/api\/v3\/product\/5449000000996\.json\?fields=/);
    expect(opciones.headers).toEqual({ Accept: 'application/json', 'User-Agent': 'ManoPoderosa/1.0' });
    expect(opciones.credentials).toBe('omit');
    expect(JSON.stringify([url, opciones])).not.toMatch(/token-de-la-tienda|@/);
  });

  it('un producto sin nombre devuelve nombre vacío', async () => {
    global.fetch.mockResolvedValue(encontrado({ code: COLA, product_name: '', brands: 'Marca' }));
    expect(await consultarProducto(COLA)).toEqual({ codigo: COLA, nombre: '', fotoUrl: null });
  });

  it('un código inexistente (404 con JSON) devuelve null y no se vuelve a consultar', async () => {
    global.fetch.mockResolvedValue(responder(404, { status: 'failure', result: { id: 'product_not_found' } }));
    expect(await consultarProducto(COLA)).toBeNull();
    expect(await consultarProducto(COLA)).toBeNull();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['429', () => Promise.resolve(responder(429, '<html>Too many requests</html>')), 'OFF_LIMITE'],
    ['HTML con estado 200', () => Promise.resolve(responder(200, '<!DOCTYPE html><html></html>')), 'OFF_NO_DISPONIBLE'],
    ['HTML con estado 404', () => Promise.resolve(responder(404, '<html></html>')), 'OFF_NO_DISPONIBLE'],
    ['503', () => Promise.resolve(responder(503, { error: 'busy' })), 'OFF_NO_DISPONIBLE'],
    ['JSON que no es un objeto', () => Promise.resolve(responder(200, 'null')), 'OFF_NO_DISPONIBLE'],
    ['sin red', () => Promise.reject(new TypeError('Network request failed')), 'OFF_SIN_CONEXION'],
  ])('con %s avisa el motivo y deja reintentar', async (_caso, respuesta, codigo) => {
    global.fetch.mockImplementationOnce(respuesta);
    await expect(consultarProducto(COLA)).rejects.toMatchObject({ codigo });

    // Un fallo no se recuerda
    global.fetch.mockResolvedValue(encontrado({ product_name: 'Cola' }));
    expect(await consultarProducto(COLA)).toMatchObject({ nombre: 'Cola' });
  });

  it('corta a los 8 segundos', async () => {
    jest.useFakeTimers();
    global.fetch.mockImplementation(colgado);
    const consulta = consultarProducto(COLA).catch((e) => e);
    jest.advanceTimersByTime(ESPERA_MAXIMA - 1);
    expect(global.fetch.mock.calls[0][1].signal.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    expect(await consulta).toMatchObject({ codigo: 'OFF_TIEMPO_AGOTADO' });
  });

  it('se puede cancelar desde afuera', async () => {
    global.fetch.mockImplementation(colgado);
    const control = new AbortController();
    const consulta = consultarProducto(COLA, { senal: control.signal });
    control.abort();
    await expect(consulta).rejects.toMatchObject({ codigo: 'CONSULTA_CANCELADA' });
  });

  it('no pasa de su límite por minuto, pero lo ya consultado no cuenta', async () => {
    jest.useFakeTimers();
    global.fetch.mockImplementation(async () => encontrado({ product_name: 'Algo' }));
    const codigos = Array.from({ length: MAXIMO_POR_MINUTO + 1 }, (_, i) => `54490000${10000 + i}`);
    for (const codigo of codigos.slice(0, -1)) await consultarProducto(codigo);
    await expect(consultarProducto(codigos.at(-1))).rejects.toMatchObject({ codigo: 'OFF_LIMITE' });
    expect(await consultarProducto(codigos[0])).toMatchObject({ nombre: 'Algo' });
    expect(global.fetch).toHaveBeenCalledTimes(MAXIMO_POR_MINUTO);

    jest.advanceTimersByTime(60000);
    expect(await consultarProducto(codigos.at(-1))).toMatchObject({ nombre: 'Algo' });
  });

  it('no consulta los códigos internos de la tienda', async () => {
    expect(await consultarProducto('2000000000015')).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('descarta fotos que no sean de su servidor de imágenes', async () => {
    global.fetch.mockResolvedValue(encontrado({ product_name: 'X', image_front_url: 'https://otro.example/foto.jpg' }));
    expect((await consultarProducto(COLA)).fotoUrl).toBeNull();
  });
});

describe('armarNombre', () => {
  it.each([
    ['agrega marca y contenido', { product_name: 'Leche entera', brands: 'La Lechera, Nestlé', quantity: '1 l' }, 'La Lechera Leche entera 1 L'],
    ['no repite la marca', { product_name: 'Nutella', brands: 'Ferrero, Nutella', quantity: '400 g e' }, 'Nutella 400 g'],
    ['no repite el contenido', { product_name: 'Agua 500ml', quantity: '500 ml' }, 'Agua 500ml'],
    ['prefiere el español', { product_name: 'Milk', product_name_es: 'Leche' }, 'Leche'],
    ['ignora un contenido sin medida', { product_name: 'Pan', quantity: 'varios' }, 'Pan'],
    ['solo con marca no hay nombre', { brands: 'Marca' }, ''],
    ['sin producto', undefined, ''],
  ])('%s', (_caso, producto, esperado) => {
    expect(armarNombre(producto)).toBe(esperado);
  });

  it('respeta el largo máximo del servidor', () => {
    expect(armarNombre({ product_name: 'a'.repeat(300) })).toHaveLength(120);
  });
});

describe('descargarFoto', () => {
  it('la baja a un archivo local', async () => {
    descargarImagen.mockResolvedValue({ uri: 'file:///cache/off.jpg', bytes: 12000 });
    expect(await descargarFoto({ codigo: COLA, fotoUrl: FOTO })).toBe('file:///cache/off.jpg');
    expect(descargarImagen).toHaveBeenCalledWith(FOTO, expect.objectContaining({ nombre: `off-${COLA}` }));
  });

  it.each([0, 6 * 1024 * 1024])('rechaza una foto de %s bytes', async (bytes) => {
    descargarImagen.mockResolvedValue({ uri: 'file:///x.jpg', bytes });
    await expect(descargarFoto({ codigo: COLA, fotoUrl: FOTO })).rejects.toMatchObject({ codigo: 'OFF_FOTO_INVALIDA' });
  });
});
