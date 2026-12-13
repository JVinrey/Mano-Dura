import { buscarPorCodigo, digitoVerificador, esCodigoInterno, normalizarCodigo } from './codigoBarras';

describe('digitoVerificador', () => {
  it.each([
    ['544900000099', '6'], // EAN-13
    ['03600029145', '2'], // UPC-A
    ['9638507', '4'], // EAN-8
    ['0000000', '0'],
  ])('%s -> %s', (datos, esperado) => {
    expect(digitoVerificador(datos)).toBe(esperado);
  });
});

describe('normalizarCodigo', () => {
  it.each([
    ['EAN-13 queda igual', '5449000000996', '5449000000996'],
    ['EAN-8 queda igual', '96385074', '96385074'],
    ['UPC-A pasa a EAN-13', '036000291452', '0036000291452'],
    ['UPC-A leído por iOS (con 0) da lo mismo', '0036000291452', '0036000291452'],
    ['GTIN-14 de la unidad da el EAN-13', '05449000000996', '5449000000996'],
    ['GTIN-14 de caja queda igual', '15449000000993', '15449000000993'],
    ['acepta espacios y guiones', ' 5 449000-000996 ', '5449000000996'],
  ])('%s', (_caso, entrada, esperado) => {
    expect(normalizarCodigo(entrada)).toEqual({ codigo: esperado, error: '' });
  });

  // Cada forma de acortar un UPC-A, según el sexto dígito de datos
  it.each([
    ['04252614', '042100005264'],
    ['01234531', '012300000451'],
    ['01234543', '012340000053'],
    ['01234572', '012345000072'],
  ])('UPC-E %s se expande a %s', (upcE, upcA) => {
    expect(normalizarCodigo(upcE)).toEqual({ codigo: `0${upcA}`, error: '' });
  });

  it('el mismo producto leído como UPC-E, UPC-A o EAN-13 tiene un solo código', () => {
    const formas = ['04252614', '042100005264', '0042100005264', '00042100005264'];
    expect(new Set(formas.map((forma) => normalizarCodigo(forma).codigo))).toEqual(new Set(['0042100005264']));
  });

  it.each([
    ['', 'Escribe el código de barras'],
    ['abc12345', 'Solo lleva números'],
    ['12345', 'Debe tener 8, 12, 13 o 14 dígitos'],
    ['5449000000997', 'El código no es válido: revisa los números'],
    ['96385075', 'El código no es válido: revisa los números'],
  ])('rechaza "%s"', (entrada, error) => {
    expect(normalizarCodigo(entrada)).toEqual({ codigo: '', error });
  });
});

it('reconoce los códigos internos de una tienda', () => {
  expect(['2000000000015', '0212345678900', '0412345678900'].every(esCodigoInterno)).toBe(true);
  expect(['5449000000996', '0036000291452', '96385074'].some(esCodigoInterno)).toBe(false);
});

it('encuentra un producto aunque su código se haya guardado sin normalizar', () => {
  const productos = [
    { id: '1', codigoBarras: null },
    { id: '2', codigoBarras: '036000291452' },
  ];
  expect(buscarPorCodigo(productos, '0036000291452')?.id).toBe('2');
  expect(buscarPorCodigo(productos, '5449000000996')).toBeUndefined();
});
