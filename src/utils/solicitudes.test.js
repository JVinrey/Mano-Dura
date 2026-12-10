import { ESTADOS, SIGUIENTE_ESTADO, calcularDiferencias, esHoy, generarCodigo, totalSolicitud } from './solicitudes';

describe('calcularDiferencias', () => {
  it('resta lo guardado de lo nuevo y omite los que no cambian', () => {
    const viejos = [
      { productoId: '1', cantidad: 2 },
      { productoId: '3', cantidad: 1 },
    ];
    const nuevos = [
      { productoId: '1', cantidad: 5 },
      { productoId: '2', cantidad: 1 },
      { productoId: '3', cantidad: 1 },
    ];
    expect(calcularDiferencias(viejos, nuevos)).toEqual({ 1: 3, 2: 1 });
  });

  it('devuelve negativo cuando hay que devolver stock', () => {
    expect(calcularDiferencias([{ productoId: 'a', cantidad: 4 }], [{ productoId: 'a', cantidad: 1 }])).toEqual({
      a: -3,
    });
  });
});

describe('totalSolicitud', () => {
  it('suma precio por cantidad de cada producto', () => {
    const solicitud = {
      items: [
        { precio: 1.5, cantidad: 2 },
        { precio: 2, cantidad: 1 },
      ],
    };
    expect(totalSolicitud(solicitud)).toBe(5);
  });
});

describe('generarCodigo', () => {
  it('devuelve cuatro dígitos', () => {
    for (let i = 0; i < 20; i += 1) {
      expect(generarCodigo()).toMatch(/^\d{4}$/);
    }
  });
});

describe('esHoy', () => {
  it('reconoce el día local de hoy y rechaza una fecha antigua', () => {
    expect(esHoy(Date.now())).toBe(true);
    expect(esHoy(new Date(2000, 0, 1).getTime())).toBe(false);
  });
});

describe('SIGUIENTE_ESTADO', () => {
  it('avanza un solo paso y no define salida para los estados finales', () => {
    expect(SIGUIENTE_ESTADO[ESTADOS.PENDIENTE]).toBe(ESTADOS.EN_PREPARACION);
    expect(SIGUIENTE_ESTADO[ESTADOS.EN_PREPARACION]).toBe(ESTADOS.LISTA);
    expect(SIGUIENTE_ESTADO[ESTADOS.LISTA]).toBe(ESTADOS.ENTREGADA);
    expect(SIGUIENTE_ESTADO[ESTADOS.ENTREGADA]).toBeUndefined();
    expect(SIGUIENTE_ESTADO[ESTADOS.CANCELADA]).toBeUndefined();
  });
});
