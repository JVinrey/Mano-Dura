import { mantenerIguales } from './listas';

describe('mantenerIguales', () => {
  const anterior = [
    { id: '1', stock: 1 },
    { id: '2', stock: 2 },
  ];
  const copia = () => JSON.parse(JSON.stringify(anterior));

  it('devuelve la misma lista si no cambió nada', () => {
    expect(mantenerIguales(anterior, copia())).toBe(anterior);
  });

  it('cambia solo el elemento distinto', () => {
    const nueva = copia();
    nueva[1].stock = 9;
    const resultado = mantenerIguales(anterior, nueva);
    expect(resultado[0]).toBe(anterior[0]);
    expect(resultado[1]).toEqual({ id: '2', stock: 9 });
  });

  it('respeta el orden y las altas y bajas de la lista nueva', () => {
    const invertida = copia().reverse();
    const resultado = mantenerIguales(anterior, invertida);
    expect(resultado.map((e) => e.id)).toEqual(['2', '1']);
    expect(resultado[0]).toBe(anterior[1]);
    expect(mantenerIguales(anterior, [])).toEqual([]);
    expect(mantenerIguales([], copia())).toHaveLength(2);
  });
});
