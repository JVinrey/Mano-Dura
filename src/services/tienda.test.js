import { fijarToken } from './api';
import {
  anotarCargo,
  aprobarPago,
  cambiarLimiteCredito,
  cambiarStock,
  crearSolicitud,
  entregarSolicitud,
  listarClientes,
  listarPagos,
  listarSolicitudes,
  obtenerCliente,
  obtenerMiCuenta,
  rechazarPago,
  registrarAjuste,
  registrarCliente,
  subirComprobante,
  tipoDeImagen,
} from './tienda';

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

  it('envía la clave de idempotencia e informa el estado actual de la solicitud', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(200, { reserva: { id: 9, codigo: '0042', estado: 'Vencida', total: '3.50' } })
    );
    await expect(
      crearSolicitud({ items: [{ productoId: '1', cantidad: 2 }], nota: 'x', claveIdempotencia: 'clave' })
    ).resolves.toEqual({ id: 9, codigo: '0042', estado: 'Vencida', total: 3.5 });
    expect(cuerpoEnviado(0).claveIdempotencia).toBe('clave');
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

  it('entrega con pago parcial enviando el monto pagado', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { reserva: {} }));
    await entregarSolicitud({ id: 3, codigo: '1234', formaPago: 'parcial', montoPagado: 2.5 });
    expect(cuerpoEnviado(0)).toEqual({ codigo: '1234', formaPago: 'parcial', montoPagado: 2.5 });
  });

  it('no envía montoPagado con otras formas de pago', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { reserva: {} }));
    await entregarSolicitud({ id: 3, codigo: '1234', formaPago: 'credito', montoPagado: 2.5 });
    expect(cuerpoEnviado(0)).toEqual({ codigo: '1234', formaPago: 'credito' });
  });

  it('el límite de crédito superado llega como error con sus detalles', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(409, {
        error: { codigo: 'LIMITE_CREDITO_SUPERADO', mensaje: 'x', detalles: { deuda: 60, limiteCredito: 50 } },
      })
    );
    await expect(crearSolicitud({ items: [{ productoId: '1', cantidad: 1 }] })).rejects.toMatchObject({
      codigo: 'LIMITE_CREDITO_SUPERADO',
      detalles: { deuda: 60, limiteCredito: 50 },
    });
  });

  it('lee la cuenta del cliente', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(200, {
        cliente: { id: 1, nombre: 'Ana', limiteCredito: 50, deuda: 4 },
        deuda: 4,
        limiteCredito: 50,
        movimientos: [{ id: 7, tipo: 'cargo', monto: 4, efecto: 4, origen: 'manual', creadoEn: '2026-12-10T00:00:00Z' }],
      })
    );
    const cuenta = await obtenerMiCuenta();
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/api\/v1\/cuenta$/);
    expect(cuenta).toMatchObject({ deuda: 4, limiteCredito: 50 });
    expect(cuenta.movimientos[0]).toMatchObject({ id: '7', tipo: 'cargo', efecto: 4 });
  });

  it('lista comprobantes y clientes', async () => {
    global.fetch
      .mockResolvedValueOnce(respuestaJson(200, { pagos: [{ id: 3, clienteId: 1, monto: 5, estado: 'por_aprobar' }] }))
      .mockResolvedValueOnce(respuestaJson(200, { clientes: [{ id: 1, nombre: 'Ana', deuda: 2, limiteCredito: 50 }] }));
    const [pago] = await listarPagos();
    const [cliente] = await listarClientes();
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/pagos$/);
    expect(global.fetch.mock.calls[1][0]).toMatch(/\/clientes$/);
    expect(pago).toMatchObject({ id: '3', estado: 'por_aprobar', monto: 5 });
    expect(cliente).toMatchObject({ id: '1', deuda: 2, limiteCredito: 50 });
  });

  it('registra un cliente de mostrador y lee su detalle', async () => {
    global.fetch
      .mockResolvedValueOnce(respuestaJson(201, { cliente: { id: 9, nombre: 'Don Pepe', telefono: '0995551234' } }))
      .mockResolvedValueOnce(respuestaJson(200, { cliente: { id: 9, nombre: 'Don Pepe', movimientos: [] } }));
    const creado = await registrarCliente({ nombre: 'Don Pepe', telefono: '099 555 1234' });
    expect(cuerpoEnviado(0)).toEqual({ nombre: 'Don Pepe', telefono: '099 555 1234' });
    expect(creado.id).toBe('9');
    await obtenerCliente('9');
    expect(global.fetch.mock.calls[1][0]).toMatch(/\/clientes\/9$/);
  });

  it('cambia el límite, anota cargos y ajustes en las rutas correctas', async () => {
    global.fetch
      .mockResolvedValueOnce(respuestaJson(200, { cliente: {} }))
      .mockResolvedValueOnce(respuestaJson(201, { movimiento: { id: 1, tipo: 'cargo', monto: 4 } }))
      .mockResolvedValueOnce(respuestaJson(201, { movimiento: { id: 2, tipo: 'ajuste', monto: -1.5 } }));

    await cambiarLimiteCredito('1', null);
    expect(global.fetch.mock.calls[0][1].method).toBe('PATCH');
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/clientes\/1\/limite-credito$/);
    expect(cuerpoEnviado(0)).toEqual({ limiteCredito: null });

    await anotarCargo('1', { monto: 4, descripcion: '' });
    expect(global.fetch.mock.calls[1][0]).toMatch(/\/clientes\/1\/cargos$/);
    expect(cuerpoEnviado(1)).toEqual({ monto: 4 });

    const ajuste = await registrarAjuste('1', { monto: -1.5, descripcion: 'Error de cobro' });
    expect(global.fetch.mock.calls[2][0]).toMatch(/\/clientes\/1\/ajustes$/);
    expect(cuerpoEnviado(2)).toEqual({ monto: -1.5, descripcion: 'Error de cobro' });
    expect(ajuste.efecto).toBe(-1.5);
  });

  it('aprueba y rechaza comprobantes', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { pago: {} }));
    await aprobarPago('3');
    await rechazarPago('4', 'No se lee');
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/pagos\/3\/aprobar$/);
    expect(global.fetch.mock.calls[1][0]).toMatch(/\/pagos\/4\/rechazar$/);
    expect(cuerpoEnviado(1)).toEqual({ motivo: 'No se lee' });
  });

  it('sube el comprobante como multipart con archivo, monto y nota', async () => {
    global.fetch.mockResolvedValue(respuestaJson(201, { pago: { id: 5, monto: 10, estado: 'por_aprobar' } }));
    const pago = await subirComprobante({
      imagen: { uri: 'file:///captura.png', tipo: 'image/png' },
      monto: 10,
      nota: 'Transferencia',
    });
    const [url, opciones] = global.fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/pagos$/);
    expect(opciones.method).toBe('POST');
    expect(opciones.body).toBeInstanceOf(FormData);
    expect(opciones.headers['Content-Type']).toBeUndefined();
    expect(pago).toMatchObject({ id: '5', estado: 'por_aprobar' });
  });
});

