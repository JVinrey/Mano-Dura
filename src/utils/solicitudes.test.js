import { ESTADOS, SIGUIENTE_ESTADO, esHoy, totalSolicitud } from './solicitudes';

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
    expect(SIGUIENTE_ESTADO[ESTADOS.VENCIDA]).toBeUndefined();
  });
});
