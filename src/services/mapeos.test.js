import { mensajeDeError, ErrorNegocio } from './errores';
import { itemsParaServidor, productoDesdeServidor, solicitudDesdeServidor, usuarioDesdeServidor } from './mapeos';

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
      precio: 1.2,
      stock: 10,
      imagen: 'https://mano-dura-api.onrender.com/api/v1/archivos/7',
      ubicacion: { latitud: -0.18, longitud: -78.47, precision: 12 },
    });
  });

  it('deja imagen y ubicación en null cuando no existen', () => {
    const producto = productoDesdeServidor({ id: 3, nombre: 'Pan', precio: 0.5, stock: 0, imagenUrl: null, latitud: null, longitud: null });
    expect(producto.imagen).toBeNull();
    expect(producto.ubicacion).toBeNull();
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

  it('usa el mensaje del servidor para el resto', () => {
    expect(mensajeDeError(new ErrorNegocio('STOCK_INSUFICIENTE', 'No hay stock suficiente de "Pan".'))).toBe(
      'No hay stock suficiente de "Pan".'
    );
  });
});
