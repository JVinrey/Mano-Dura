import { generarSolicitudesPrueba } from './generarSolicitudesPrueba';

describe('generarSolicitudesPrueba', () => {
  it('crea 100 registros con identificadores estables y únicos', () => {
    const lista = generarSolicitudesPrueba(100);
    const ids = lista.map((item) => item.id);
    expect(lista).toHaveLength(100);
    expect(new Set(ids).size).toBe(100);
    expect(lista[0].id).toBe('prueba-1');
    expect(lista[99].id).toBe('prueba-100');
    expect(lista[0].codigo).toBe('0001');
  });
});
