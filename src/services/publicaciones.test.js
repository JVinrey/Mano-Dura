import { consultarPublicaciones, destinoVisible } from './publicaciones';

function respuestaJson(status, cuerpo) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => cuerpo,
  };
}

describe('consultarPublicaciones', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it('devuelve el JSON cuando el servidor responde 200', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, [{ id: 1, title: 'Hola' }]));
    await expect(consultarPublicaciones('https://jsonplaceholder.typicode.com/posts?_limit=5')).resolves.toEqual([
      { id: 1, title: 'Hola' },
    ]);
  });

  it('traduce un fallo de red a un mensaje y un registro sin cuerpo sensible', async () => {
    global.fetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(consultarPublicaciones('https://servidor-inexistente.manodura.invalid/posts')).rejects.toMatchObject({
      message: expect.stringMatching(/Reintentar/),
      registro: { tipo: 'red', nombre: 'TypeError', destino: 'servidor-inexistente.manodura.invalid' },
    });
  });

  it('registra el código HTTP cuando la respuesta no es correcta', async () => {
    global.fetch.mockResolvedValue(respuestaJson(500, {}));
    await expect(consultarPublicaciones('https://jsonplaceholder.typicode.com/posts?_limit=5')).rejects.toMatchObject({
      registro: { tipo: 'http', codigo: 500, destino: 'jsonplaceholder.typicode.com' },
    });
  });
});

describe('destinoVisible', () => {
  it('se queda con el host', () => {
    expect(destinoVisible('https://jsonplaceholder.typicode.com/posts?_limit=5')).toBe('jsonplaceholder.typicode.com');
  });
});
