import { convertFormDataAsync } from 'expo/src/winter/fetch/convertFormData';
import { File, Paths } from 'expo-file-system';
import FormDataDelCelular from 'react-native/Libraries/Network/FormData';

import { fijarToken } from './api';
import { tipoDeImagen } from './archivos';
import {
  agregarProducto,
  anotarCargo,
  aprobarPago,
  cambiarLimiteCredito,
  cambiarStock,
  crearSolicitud,
  editarProducto,
  eliminarProducto,
  entregarSolicitud,
  listarClientes,
  listarPagos,
  listarSolicitudes,
  obtenerCliente,
  obtenerEstadisticas,
  obtenerMiCuenta,
  rechazarPago,
  registrarAjuste,
  registrarCliente,
  subirComprobante,
} from './tienda';

// Fotos que existen de verdad en la caché simulada (una que no existe no se puede subir)
let PAN;
let CAPTURA;
beforeAll(() => {
  const foto = (nombre) => {
    const archivo = new File(Paths.cache, nombre);
    archivo.write('bytes');
    return archivo.uri;
  };
  PAN = foto('pan.jpg');
  CAPTURA = foto('captura.png');
});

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

  it('restar stock registra una salida en una sola petición', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { producto: { id: 5, stock: 3 } }));
    await cambiarStock('5', -2);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/productos\/5\/salida$/);
    expect(global.fetch.mock.calls[0][1].method).toBe('POST');
    expect(cuerpoEnviado(0)).toEqual({ cantidad: 2 });
  });

  it('si no alcanza el stock, el servidor lo rechaza con su mensaje', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(409, { error: { codigo: 'STOCK_INSUFICIENTE', mensaje: 'No hay stock suficiente de "Arroz".' } })
    );
    await expect(cambiarStock('5', -1)).rejects.toMatchObject({ codigo: 'STOCK_INSUFICIENTE', status: 409 });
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
      imagen: { uri: CAPTURA, tipo: 'image/png' },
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

  // En el celular, FormData es el de React Native y fetch arma el cuerpo con
  // convertFormDataAsync. Se usan los dos reales: con la forma clásica
  // { uri, name, type } falla y no se sube ninguna foto.
  it('el archivo adjunto es uno que el fetch de Expo sabe enviar', async () => {
    // jest-expo simula este módulo
    const { installFormDataPatch } = jest.requireActual('expo/src/winter/FormData');
    const FormDataDeNode = global.FormData;
    global.FormData = installFormDataPatch(FormDataDelCelular);
    try {
      const foto = new File(Paths.cache, 'captura.png');
      foto.write('bytes-de-la-foto');
      global.fetch.mockResolvedValue(respuestaJson(201, { pago: { id: 5 } }));
      await subirComprobante({ imagen: { uri: foto.uri, tipo: 'image/png' }, monto: 10 });

      const { body } = await convertFormDataAsync(global.fetch.mock.calls[0][1].body, 'limite');
      const texto = new TextDecoder().decode(body);
      expect(texto).toContain('name="archivo"; filename="comprobante.png"');
      expect(texto).toContain('content-type: image/png');
      expect(texto).toContain('bytes-de-la-foto');
    } finally {
      global.FormData = FormDataDeNode;
    }
  });
});

it('si la foto ya no está en el celular lo dice, en vez de culpar a la conexión', async () => {
  fijarToken('t');
  global.fetch = jest.fn();
  await expect(
    subirComprobante({ imagen: { uri: 'file:///no/existe.png', tipo: 'image/png' }, monto: 10 })
  ).rejects.toMatchObject({ codigo: 'ARCHIVO_ILEGIBLE' });
  expect(global.fetch).not.toHaveBeenCalled();
});

describe('productos', () => {
  const producto = { id: 5, nombre: 'Pan', precio: 0.25, stock: 3, codigoBarras: null, imagenUrl: null };
  const llamadas = () => global.fetch.mock.calls.map(([url, { method }]) => `${method} ${url.split('/api/v1')[1]}`);

  beforeEach(() => {
    fijarToken('t');
    global.fetch = jest.fn();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('crea con todos los campos y después sube la foto', async () => {
    global.fetch
      .mockResolvedValueOnce(respuestaJson(201, { producto }))
      .mockResolvedValueOnce(respuestaJson(200, { producto: { ...producto, imagenUrl: '/api/v1/archivos/7' } }));
    const guardado = await agregarProducto({
      nombre: 'Pan',
      precio: 0.25,
      stock: 3,
      codigoBarras: '5449000000996',
      imagen: PAN,
      ubicacion: { latitud: -0.1, longitud: -78.4, precision: 9 },
    });
    expect(llamadas()).toEqual(['POST /productos', 'POST /productos/5/imagen']);
    expect(cuerpoEnviado(0)).toEqual({
      nombre: 'Pan',
      precio: 0.25,
      stock: 3,
      codigoBarras: '5449000000996',
      latitud: -0.1,
      longitud: -78.4,
      precision: 9,
    });
    expect(guardado.errorFoto).toBeNull();
    expect(guardado.producto.imagen).toMatch(/archivos\/7$/);
  });

  it('si la foto falla, el producto creado igual se devuelve con el motivo', async () => {
    global.fetch
      .mockResolvedValueOnce(respuestaJson(201, { producto }))
      .mockResolvedValueOnce(respuestaJson(413, { error: { codigo: 'ARCHIVO_DEMASIADO_GRANDE', mensaje: 'Pesa más de 5 MB.' } }));
    const guardado = await agregarProducto({ nombre: 'Pan', precio: 0.25, stock: 3, imagen: PAN });
    expect(guardado.producto.id).toBe('5');
    expect(guardado.errorFoto).toMatchObject({ message: 'Pesa más de 5 MB.' });
  });

  it('edita enviando solo lo que cambió, sin stock', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { producto }));
    await editarProducto('5', { precio: 0.3 });
    expect(llamadas()).toEqual(['PATCH /productos/5']);
    expect(cuerpoEnviado(0)).toEqual({ precio: 0.3 });
  });

  it('quita la foto, la ubicación y el código con null', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { producto }));
    await editarProducto('5', { imagen: null, ubicacion: null, codigoBarras: null });
    expect(cuerpoEnviado(0)).toEqual({ codigoBarras: null, imagenUrl: null, latitud: null, longitud: null, precision: null });
  });

  it('con solo la foto no hace PATCH, y si la subida falla lanza el error', async () => {
    global.fetch.mockResolvedValueOnce(respuestaJson(200, { producto }));
    await editarProducto('5', { imagen: PAN });
    expect(llamadas()).toEqual(['POST /productos/5/imagen']);

    global.fetch.mockRejectedValueOnce(new TypeError('sin red'));
    await expect(editarProducto('5', { imagen: PAN })).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
  });

  it('si el PATCH falla no intenta subir la foto', async () => {
    global.fetch.mockResolvedValue(respuestaJson(409, { error: { codigo: 'CODIGO_BARRAS_EN_USO', mensaje: 'Ya existe.' } }));
    await expect(editarProducto('5', { codigoBarras: '5449000000996', imagen: PAN })).rejects.toMatchObject({
      codigo: 'CODIGO_BARRAS_EN_USO',
    });
    expect(llamadas()).toEqual(['PATCH /productos/5']);
  });

  it('elimina con DELETE', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { producto }));
    await eliminarProducto('5');
    expect(llamadas()).toEqual(['DELETE /productos/5']);
  });

  it('crea con fecha de vencimiento y stock mínimo; vacíos no se envían', async () => {
    global.fetch.mockResolvedValue(respuestaJson(201, { producto }));
    await agregarProducto({ nombre: 'Yogur', precio: 1, stock: 4, fechaVencimiento: '2026-12-20', stockMinimo: 6 });
    expect(cuerpoEnviado(0)).toEqual({ nombre: 'Yogur', precio: 1, stock: 4, fechaVencimiento: '2026-12-20', stockMinimo: 6 });

    await agregarProducto({ nombre: 'Pan', precio: 1, stock: 4, fechaVencimiento: null, stockMinimo: null });
    expect(cuerpoEnviado(1)).toEqual({ nombre: 'Pan', precio: 1, stock: 4 });
  });

  it('al editar, null quita la fecha y el stock mínimo', async () => {
    global.fetch.mockResolvedValue(respuestaJson(200, { producto }));
    await editarProducto('5', { fechaVencimiento: null, stockMinimo: null });
    expect(cuerpoEnviado(0)).toEqual({ fechaVencimiento: null, stockMinimo: null });
    await editarProducto('5', { fechaVencimiento: '2026-01-02', stockMinimo: 0 });
    expect(cuerpoEnviado(1)).toEqual({ fechaVencimiento: '2026-01-02', stockMinimo: 0 });
  });

  it('un error de validación del servidor llega con su campo', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(400, {
        error: { codigo: 'VALIDACION', mensaje: 'Datos inválidos', detalles: [{ campo: 'fechaVencimiento', mensaje: 'Fecha inválida.' }] },
      })
    );
    await expect(editarProducto('5', { fechaVencimiento: '2026-01-02' })).rejects.toMatchObject({
      codigo: 'VALIDACION',
      detalles: [{ campo: 'fechaVencimiento', mensaje: 'Fecha inválida.' }],
    });
  });
});

describe('estadísticas', () => {
  beforeEach(() => {
    fijarToken('t');
    global.fetch = jest.fn();
  });

  it('pide los últimos 7 días y devuelve montos como número', async () => {
    global.fetch.mockResolvedValue(
      respuestaJson(200, {
        dias: [{ fecha: '2026-12-13', pedidos: 3, entregados: 2, ventas: '10.50' }],
        totales: { pedidos: 3, entregados: 2, ventas: '10.50' },
      })
    );
    await expect(obtenerEstadisticas()).resolves.toEqual({
      dias: [{ fecha: '2026-12-13', pedidos: 3, entregados: 2, ventas: 10.5 }],
      totales: { pedidos: 3, entregados: 2, ventas: 10.5 },
    });
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/api\/v1\/estadisticas\?dias=7$/);
  });
});
