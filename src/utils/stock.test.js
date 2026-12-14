import { crearProducto } from '../pruebas/datos';
import { describirStock, esStockBajo, hayQueReponer, umbralDeStock } from './stock';

describe('esStockBajo', () => {
  it('marca de 1 a 3 unidades y no marca agotado ni stock holgado', () => {
    expect(esStockBajo(0)).toBe(false);
    expect(esStockBajo(1)).toBe(true);
    expect(esStockBajo(3)).toBe(true);
    expect(esStockBajo(4)).toBe(false);
  });

  it('usa el stock mínimo del producto cuando lo tiene', () => {
    expect(esStockBajo(8, 10)).toBe(true);
    expect(esStockBajo(11, 10)).toBe(false);
    expect(esStockBajo(1, 0)).toBe(false); // 0 = avisar solo cuando se agota
  });

  it('sin mínimo, null o un valor raro (copia vieja) vuelve al de la tienda', () => {
    expect(umbralDeStock(undefined)).toBe(3);
    expect(umbralDeStock(null)).toBe(3);
    expect(umbralDeStock(-1)).toBe(3);
    expect(umbralDeStock('5')).toBe(3);
  });
});

describe('describirStock', () => {
  it('describe agotado, stock bajo y stock suficiente', () => {
    expect(describirStock(0)).toEqual({ texto: 'Agotado', tono: 'peligro' });
    expect(describirStock(2)).toEqual({ texto: 'Quedan 2', tono: 'aviso' });
    expect(describirStock(8)).toEqual({ texto: '8 disponibles', tono: null });
    expect(describirStock(8, 10)).toEqual({ texto: 'Quedan 8', tono: 'aviso' });
  });
});

describe('hayQueReponer', () => {
  it('agotados y con stock bajo según su mínimo', () => {
    expect(hayQueReponer(crearProducto({ stock: 0 }))).toBe(true);
    expect(hayQueReponer(crearProducto({ stock: 6, stockMinimo: 6 }))).toBe(true);
    expect(hayQueReponer(crearProducto({ stock: 6 }))).toBe(false);
  });
});
