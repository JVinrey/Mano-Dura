import { fijarToken } from './api';
import { cambiarStock, crearSolicitud, entregarSolicitud, listarSolicitudes, tipoDeImagen } from './tienda';

function respuestaJson(status, cuerpo) {
  return { ok: status >= 200 && status < 300, status, json: async () => cuerpo };
}

const cuerpoEnviado = (llamada) => JSON.parse(global.fetch.mock.calls[llamada][1].body);

describe('tienda', () => {
  beforeEach(() => {
    fijarToken('t');
    global.fetch = jest.fn();
  });

  it('crea la solicitud con ids numéricos y devuelve id y código', async () => {
    global.fetch.mockResolvedValue(respuestaJson(201, { reserva: { id: 9, codigo: '0042' } }));

    await expect(crearSolicitud({ items: [{ productoId: '1', cantidad: 2 }], nota: '' })).resolves.toEqual({
      id: 9,
      codigo: '0042',
    });
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/api\/v1\/reservas$/);
    expect(cuerpoEnviado(0)).toEqual({ items: [{ productoId: 1, cantidad: 2 }], nota: null });
  });

  it('lista las reservas como solicitudes', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(200, { reservas: [{ id: 1, clienteId: 4, estado: 'Pendiente', items: [], creadaEn: '2026-12-10T00:00:00Z' }] })
    );
    const [solicitud] = await listarSolicitudes();
    expect(solicitud).toMatchObject({ id: 1, cliente: '4', estado: 'Pendiente' });
  });

  it('entrega con efectivo por defecto', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { reserva: {} }));
    await entregarSolicitud({ id: 3, codigo: '1234' });
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/reservas\/3\/entregar$/);
    expect(cuerpoEnviado(0)).toEqual({ codigo: '1234', formaPago: 'efectivo' });
  });

  it('sumar stock usa reposición', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { producto: {} }));
    await cambiarStock('5', 1);
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/productos\/5\/reposicion$/);
    expect(cuerpoEnviado(0)).toEqual({ cantidad: 1 });
  });

  it('restar stock lee el stock actual y registra un conteo sin bajar de 0', async () => {
    global.fetch
      .mockResolvedValueOnce(respuestaJson(200, { producto: { id: 5, stock: 0 } }))
      .mockResolvedValueOnce(respuestaJson(200, { producto: {} }));
    await cambiarStock('5', -1);
    expect(global.fetch.mock.calls[1][0]).toMatch(/\/productos\/5\/conteo$/);
    expect(cuerpoEnviado(1)).toEqual({ stock: 0 });
  });

  it('deduce el tipo de imagen por la extensión', () => {
    expect(tipoDeImagen('file:///foto.PNG')).toBe('image/png');
    expect(tipoDeImagen('file:///foto.webp')).toBe('image/webp');
    expect(tipoDeImagen('file:///foto.jpg')).toBe('image/jpeg');
  });
});
