import { mensajeDeError, ErrorNegocio } from './errores';
import {
  clienteDesdeServidor,
  cuentaDesdeServidor,
  estadisticasDesdeServidor,
  itemsParaServidor,
  movimientoDesdeServidor,
  pagoDesdeServidor,
  productoDesdeServidor,
  solicitudDesdeServidor,
  usuarioDesdeServidor,
} from './mapeos';

describe('mapeos', () => {
  it('convierte el usuario del servidor a la forma de la app', () => {
    expect(
      usuarioDesdeServidor({ id: 2, correo: 'ana@mitienda.com', nombre: 'Ana', rol: 'cliente', clienteId: 1 })
    ).toEqual({ id: '2', nombre: 'Ana', rol: 'cliente', correo: 'ana@mitienda.com', clienteId: '1' });

    expect(usuarioDesdeServidor({ id: 1, correo: 'a@b.com', nombre: 'Admin', rol: 'admin', clienteId: null })).toMatchObject({
      rol: 'admin',
      clienteId: null,
    });
  });

  it('convierte el producto: id texto, imagen absoluta y ubicación agrupada', () => {
    const producto = productoDesdeServidor({
      id: 1,
      nombre: 'Agua mineral 1L',
      codigoBarras: '0012345678905',
      precio: '1.20',
      stock: 10,
      imagenUrl: '/api/v1/archivos/7',
      latitud: -0.18,
      longitud: -78.47,
      precision: 12,
      activo: true,
    });
    expect(producto).toEqual({
      id: '1',
      nombre: 'Agua mineral 1L',
      codigoBarras: '0012345678905',
      precio: 1.2,
      stock: 10,
      fechaVencimiento: null,
      stockMinimo: null,
      diasParaVencer: null,
      imagen: 'https://mano-dura-api-laravel.onrender.com/api/v1/archivos/7',
      ubicacion: { latitud: -0.18, longitud: -78.47, precision: 12 },
    });
  });

  it('deja imagen y ubicación en null cuando no existen', () => {
    const producto = productoDesdeServidor({ id: 3, nombre: 'Pan', precio: 0.5, stock: 0, imagenUrl: null, latitud: null, longitud: null });
    expect(producto.imagen).toBeNull();
    expect(producto.codigoBarras).toBeNull();
    expect(producto.ubicacion).toBeNull();
  });

  it('lee la fecha de vencimiento, el stock mínimo y los días para vencer', () => {
    const base = { id: 4, nombre: 'Yogur', precio: 1, stock: 5 };
    expect(productoDesdeServidor({ ...base, fechaVencimiento: '2026-12-20', stockMinimo: 8, diasParaVencer: 7 })).toMatchObject({
      fechaVencimiento: '2026-12-20',
      stockMinimo: 8,
      diasParaVencer: 7,
    });
    // Vencido: días negativos. Si llegara con hora se toma solo el día.
    expect(
      productoDesdeServidor({ ...base, fechaVencimiento: '2026-12-01T00:00:00.000000Z', diasParaVencer: -12 })
    ).toMatchObject({ fechaVencimiento: '2026-12-01', diasParaVencer: -12 });
    // Un servidor anterior no los manda; un valor dañado no pasa
    expect(productoDesdeServidor(base)).toMatchObject({ fechaVencimiento: null, stockMinimo: null, diasParaVencer: null });
    expect(productoDesdeServidor({ ...base, fechaVencimiento: '2026-02-31', stockMinimo: 'x' })).toMatchObject({
      fechaVencimiento: null,
      stockMinimo: null,
    });
    expect(productoDesdeServidor({ ...base, stockMinimo: 0 }).stockMinimo).toBe(0);
  });

  it('convierte las estadísticas: montos como número y días del más viejo al de hoy', () => {
    expect(
      estadisticasDesdeServidor({
        dias: [
          { fecha: '2026-12-13', pedidos: 2, entregados: 1, ventas: '4.50' },
          { fecha: '2026-12-12', pedidos: 0, entregados: 0, ventas: 0 },
          { fecha: 'basura', pedidos: 9, entregados: 9, ventas: 9 },
        ],
        totales: { pedidos: 2, entregados: 1, ventas: '4.50' },
      })
    ).toEqual({
      dias: [
        { fecha: '2026-12-12', pedidos: 0, entregados: 0, ventas: 0 },
        { fecha: '2026-12-13', pedidos: 2, entregados: 1, ventas: 4.5 },
      ],
      totales: { pedidos: 2, entregados: 1, ventas: 4.5 },
    });
    expect(estadisticasDesdeServidor({})).toEqual({ dias: [], totales: { pedidos: 0, entregados: 0, ventas: 0 } });
  });

  it('convierte la reserva en solicitud con sus productos', () => {
    const solicitud = solicitudDesdeServidor({
      id: 12,
      clienteId: 1,
      cliente: { id: 1, nombre: 'Ana', telefono: '0990000001' },
      estado: 'Pendiente',
      codigo: '2143',
      nota: 'Sin bolsa',
      items: [{ productoId: 1, nombre: 'Agua mineral 1L', precio: 1.2, cantidad: 2, subtotal: 2.4 }],
      total: 2.4,
      formaPago: null,
      creadaEn: '2026-12-10T21:38:43.280Z',
      actualizadaEn: '2026-12-10T21:38:43.280Z',
      venceEn: '2026-12-11T21:38:43.280Z',
    });
    expect(solicitud).toMatchObject({
      id: 12,
      cliente: '1',
      clienteNombre: 'Ana',
      estado: 'Pendiente',
      codigo: '2143',
      nota: 'Sin bolsa',
      total: 2.4,
      creadaEn: Date.parse('2026-12-10T21:38:43.280Z'),
      items: [{ productoId: '1', nombre: 'Agua mineral 1L', precio: 1.2, cantidad: 2 }],
    });
  });

  it('la reserva vista por el admin no trae código ni nota', () => {
    const solicitud = solicitudDesdeServidor({ id: 5, clienteId: 2, estado: 'Lista para retirar', nota: null, items: [] });
    expect(solicitud.codigo).toBeNull();
    expect(solicitud.nota).toBe('');
    expect(solicitud.items).toEqual([]);
  });

  it('envía los ids de producto como número', () => {
    expect(itemsParaServidor([{ productoId: '3', cantidad: 2 }])).toEqual([{ productoId: 3, cantidad: 2 }]);
  });
});

describe('mensajeDeError', () => {
  it('traduce los códigos de estado y de código de retiro', () => {
    expect(mensajeDeError(new ErrorNegocio('TRANSICION_INVALIDA', 'x'))).toBe(
      'La solicitud cambió de estado. Actualiza e intenta de nuevo'
    );
    expect(mensajeDeError(new ErrorNegocio('CODIGO_INCORRECTO', 'x'))).toBe('El código no coincide');
  });

  it('explica el límite de crédito superado con las cifras', () => {
    const error = new ErrorNegocio('LIMITE_CREDITO_SUPERADO', 'Tu deuda supera el límite de crédito.');
    error.detalles = { deuda: 55.5, limiteCredito: 50 };
    expect(mensajeDeError(error)).toBe(
      'Tu deuda supera tu límite de crédito (deuda $55.50, límite $50.00). Sube un comprobante en Mi cuenta para volver a reservar'
    );
  });

  it('muestra el primer detalle de VALIDACION', () => {
    const error = new ErrorNegocio('VALIDACION', 'Los datos enviados no son válidos.');
    error.detalles = [{ campo: 'motivo', mensaje: 'El motivo es obligatorio.' }];
    expect(mensajeDeError(error)).toBe('El motivo es obligatorio.');
  });

  it('usa el mensaje del servidor para el resto', () => {
    expect(mensajeDeError(new ErrorNegocio('STOCK_INSUFICIENTE', 'No hay stock suficiente de "Pan".'))).toBe(
      'No hay stock suficiente de "Pan".'
    );
  });
});

// Objetos tal como los devuelve el servidor (docs/API.md del backend)
const MOVIMIENTO = {
  id: 5,
  clienteId: 1,
  tipo: 'cargo',
  monto: 6.3,
  efecto: 6.3,
  origen: 'reserva',
  referencia: '12',
  descripcion: 'Reserva #12 entregada',
  creadoPor: 1,
  creadoEn: '2026-12-10T21:38:43.280Z',
};
const CLIENTE = {
  id: 1,
  nombre: 'Ana',
  telefono: '0990000001',
  correo: 'ana@mitienda.com',
  tieneCuenta: true,
  usuarioId: 2,
  limitePersonalizado: null,
  limiteCredito: 50,
  deuda: 6.3,
  creadoEn: '2026-12-11T03:16:55.436Z',
};

describe('mapeos de la versión 2', () => {
  it('convierte el movimiento con fecha en milisegundos', () => {
    expect(movimientoDesdeServidor(MOVIMIENTO)).toEqual({
      id: '5',
      clienteId: '1',
      tipo: 'cargo',
      monto: 6.3,
      efecto: 6.3,
      origen: 'reserva',
      referencia: '12',
      descripcion: 'Reserva #12 entregada',
      fecha: Date.parse('2026-12-10T21:38:43.280Z'),
    });
  });

  it('calcula el efecto si no viene (pago resta)', () => {
    expect(movimientoDesdeServidor({ id: 1, tipo: 'pago', monto: '10.30' }).efecto).toBe(-10.3);
    expect(movimientoDesdeServidor({ id: 2, tipo: 'ajuste', monto: -1.5 }).efecto).toBe(-1.5);
  });

  it('convierte el cliente (sin movimientos en la lista; con movimientos en el detalle)', () => {
    expect(clienteDesdeServidor(CLIENTE)).toEqual({
      id: '1',
      nombre: 'Ana',
      telefono: '0990000001',
      correo: 'ana@mitienda.com',
      tieneCuenta: true,
      limitePersonalizado: null,
      limiteCredito: 50,
      deuda: 6.3,
      creadoEn: Date.parse('2026-12-11T03:16:55.436Z'),
      movimientos: [],
    });
    const detalle = clienteDesdeServidor({ ...CLIENTE, limitePersonalizado: '80.00', movimientos: [MOVIMIENTO] });
    expect(detalle.limitePersonalizado).toBe(80);
    expect(detalle.movimientos[0].id).toBe('5');
  });

  it('convierte el comprobante con la URL del archivo absoluta', () => {
    const pago = pagoDesdeServidor({
      id: 3,
      clienteId: 1,
      cliente: { id: 1, nombre: 'Ana', telefono: '0990000001' },
      monto: 10.3,
      estado: 'rechazado',
      nota: null,
      motivoRechazo: 'No se lee',
      archivoId: 9,
      archivoUrl: '/api/v1/archivos/9',
      revisadoPor: 1,
      revisadoEn: '2026-12-10T22:00:00.000Z',
      creadoEn: '2026-12-10T21:00:00.000Z',
    });
    expect(pago).toMatchObject({
      id: '3',
      clienteId: '1',
      clienteNombre: 'Ana',
      monto: 10.3,
      estado: 'rechazado',
      nota: '',
      motivoRechazo: 'No se lee',
      creadoEn: Date.parse('2026-12-10T21:00:00.000Z'),
    });
    expect(pago.archivoUrl).toMatch(/^https?:\/\/.+\/api\/v1\/archivos\/9$/);
  });

  it('convierte la respuesta de GET /cuenta', () => {
    const cuenta = cuentaDesdeServidor({ cliente: CLIENTE, deuda: 6.3, limiteCredito: 50, movimientos: [MOVIMIENTO] });
    expect(cuenta.deuda).toBe(6.3);
    expect(cuenta.limiteCredito).toBe(50);
    expect(cuenta.cliente.nombre).toBe('Ana');
    expect(cuenta.movimientos).toHaveLength(1);
  });
});
