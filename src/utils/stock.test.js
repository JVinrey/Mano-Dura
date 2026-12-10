import { describirStock, esStockBajo } from './stock';

describe('esStockBajo', () => {
  it('marca de 1 a 3 unidades y no marca agotado ni stock holgado', () => {
    expect(esStockBajo(0)).toBe(false);
    expect(esStockBajo(1)).toBe(true);
    expect(esStockBajo(3)).toBe(true);
    expect(esStockBajo(4)).toBe(false);
  });
});

describe('describirStock', () => {
  it('describe agotado, stock bajo y stock suficiente', () => {
    expect(describirStock(0)).toEqual({ texto: 'Agotado', tono: 'peligro' });
    expect(describirStock(2)).toEqual({ texto: 'Quedan 2', tono: 'aviso' });
    expect(describirStock(8)).toEqual({ texto: '8 disponibles', tono: null });
  });
});
