import { crearCliente, crearProducto } from '../pruebas/datos';
import {
  cambiosDeProducto,
  filtrarProductos,
  textosDeProducto,
  totalPorCobrar,
  validarProducto,
  valorInventario,
} from './productos';

const UBICACION = { latitud: -0.18, longitud: -78.46, precision: 12 };
const textos = (datos = {}) => ({ nombre: 'Pan', precio: '0,25', stock: '3', codigo: '', ...datos });

describe('validarProducto', () => {
  it('convierte los textos y normaliza el código', () => {
    const { errores, valores } = validarProducto(textos({ nombre: ' Pan ', codigo: '036000291452' }));
    expect(Object.values(errores).join('')).toBe('');
    expect(valores).toEqual({
      nombre: 'Pan',
      precio: 0.25,
      stock: 3,
      codigoBarras: '0036000291452',
      fechaVencimiento: null,
      stockMinimo: null,
    });
  });

  it.each([
    ['nombre', ' ', 'Escribe el nombre del producto'],
    ['nombre', 'a'.repeat(121), 'Máximo 120 caracteres'],
    ['precio', '', 'Requerido'],
    ['precio', 'abc', 'Debe ser mayor a 0'],
    ['precio', '0.001', 'Debe ser mayor a 0'],
    ['precio', '99999999999', 'Es demasiado grande'],
    ['stock', '', 'Requerido'],
    ['stock', '1.5', 'Entero desde 0'],
    ['stock', '-1', 'Entero desde 0'],
    ['stock', '3000000000', 'Es demasiado grande'],
    ['codigo', '123', 'Debe tener 8, 12, 13 o 14 dígitos'],
    ['vencimiento', '31/02/2027', 'Esa fecha no existe'],
    ['vencimiento', '2027-01-01', 'Escribe la fecha como DD/MM/AAAA'],
    ['stockMinimo', '-1', 'Entero desde 0'],
    ['stockMinimo', '2.5', 'Entero desde 0'],
    ['stockMinimo', '100001', 'Máximo 100000'],
  ])('%s = "%s" -> %s', (campo, valor, error) => {
    expect(validarProducto(textos({ [campo]: valor })).errores[campo]).toBe(error);
  });

  it('al editar no pide stock ni revisa un código viejo que no se tocó', () => {
    const producto = crearProducto({ codigoBarras: '123456789' });
    const { errores, valores } = validarProducto(textosDeProducto(producto), producto);
    expect(Object.values(errores).join('')).toBe('');
    expect(valores.codigoBarras).toBe('123456789');
  });
});

describe('vencimiento y stock mínimo', () => {
  it('vacíos = sin fecha y umbral de la tienda; una fecha pasada se acepta', () => {
    expect(validarProducto(textos({ vencimiento: '', stockMinimo: '' })).valores).toMatchObject({
      fechaVencimiento: null,
      stockMinimo: null,
    });
    const { errores, valores } = validarProducto(textos({ vencimiento: '01/01/2020', stockMinimo: '0' }));
    expect(Object.values(errores).join('')).toBe('');
    expect(valores).toMatchObject({ fechaVencimiento: '2020-01-01', stockMinimo: 0 });
  });

  it('los textos del formulario muestran la fecha como DD/MM/AAAA', () => {
    expect(textosDeProducto(crearProducto({ fechaVencimiento: '2026-12-20', stockMinimo: 5 }))).toMatchObject({
      vencimiento: '20/12/2026',
      stockMinimo: '5',
    });
  });

  it('un producto de una copia vieja (sin los campos) abre vacío y sin cambios', () => {
    const viejo = crearProducto();
    const textosViejo = textosDeProducto(viejo);
    expect(textosViejo).toMatchObject({ vencimiento: '', stockMinimo: '' });
    const { valores } = validarProducto(textosViejo, viejo);
    expect(cambiosDeProducto(viejo, { ...valores, imagen: null, ubicacion: null })).toEqual({});
  });

  it('quitar la fecha o el mínimo envía null', () => {
    const producto = crearProducto({ fechaVencimiento: '2026-12-20', stockMinimo: 5 });
    const datos = { nombre: 'Arroz', precio: 1.5, codigoBarras: null, imagen: null, ubicacion: null };
    expect(cambiosDeProducto(producto, { ...datos, fechaVencimiento: null, stockMinimo: null })).toEqual({
      fechaVencimiento: null,
      stockMinimo: null,
    });
    expect(cambiosDeProducto(producto, { ...datos, fechaVencimiento: '2026-12-21', stockMinimo: 5 })).toEqual({
      fechaVencimiento: '2026-12-21',
    });
  });
});

describe('cambiosDeProducto', () => {
  const producto = crearProducto({ codigoBarras: '5449000000996', imagen: 'http://x/7', ubicacion: UBICACION });
  const iguales = { nombre: 'Arroz', precio: 1.5, codigoBarras: '5449000000996', imagen: 'http://x/7', ubicacion: UBICACION };

  it('sin cambios devuelve un objeto vacío', () => {
    expect(cambiosDeProducto(producto, { ...iguales, ubicacion: { ...UBICACION } })).toEqual({});
  });

  it('devuelve solo lo que cambió, con null para lo que se quitó', () => {
    expect(cambiosDeProducto(producto, { ...iguales, precio: 2 })).toEqual({ precio: 2 });
    expect(cambiosDeProducto(producto, { ...iguales, codigoBarras: null, imagen: null, ubicacion: null })).toEqual({
      codigoBarras: null,
      imagen: null,
      ubicacion: null,
    });
  });
});

it('busca por nombre, sin tildes ni mayúsculas, o por código', () => {
  const productos = [
    crearProducto({ id: '1', nombre: 'Azúcar' }),
    crearProducto({ id: '2', nombre: 'Cola', codigoBarras: '5449000000996' }),
  ];
  const ids = (busqueda) => filtrarProductos(productos, busqueda).map((p) => p.id);
  expect(ids('AZUCAR')).toEqual(['1']);
  expect(ids('5449 000')).toEqual(['2']);
  expect(ids('0996')).toEqual(['2']);
  expect(ids('nada')).toEqual([]);
  expect(filtrarProductos(productos, '  ')).toBe(productos);
});

it('suma el valor del inventario y lo que deben los clientes', () => {
  expect(valorInventario([crearProducto({ precio: 0.1, stock: 3 }), crearProducto({ precio: 1.25, stock: 2 })])).toBe(2.8);
  // El saldo a favor de uno no reduce la deuda de otro
  expect(totalPorCobrar([crearCliente({ deuda: 5.1 }), crearCliente({ deuda: -3 }), crearCliente({ deuda: 0.2 })])).toBe(5.3);
});
