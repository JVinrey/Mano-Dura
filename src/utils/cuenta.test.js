import {
  creditoDisponible,
  filtrarClientes,
  formatearEfecto,
  hayErrores,
  leerMonto,
  ordenarComprobantes,
  reservasBloqueadas,
  validarAjuste,
  validarCambioClave,
  validarClienteMostrador,
  validarLimite,
  validarMonto,
  validarMontoPagado,
  validarRegistro,
} from './cuenta';

describe('leerMonto y validarMonto', () => {
  it('acepta coma o punto y rechaza texto', () => {
    expect(leerMonto('2,5')).toBe(2.5);
    expect(leerMonto(' 3.10 ')).toBe(3.1);
    expect(leerMonto('-1.5')).toBe(-1.5);
    expect(leerMonto('abc')).toBeNaN();
    expect(leerMonto('1.2.3')).toBeNaN();
    expect(leerMonto('')).toBeNaN();
  });

  it('exige un monto mayor a 0 y lo redondea a 2 decimales', () => {
    expect(validarMonto('')).toEqual({ valor: null, error: 'Escribe el monto' });
    expect(validarMonto('x').error).toBe('Escribe un número válido');
    expect(validarMonto('0').error).toBe('El monto debe ser mayor a 0');
    expect(validarMonto('-2').error).toBe('El monto debe ser mayor a 0');
    expect(validarMonto('4,256')).toEqual({ valor: 4.26, error: '' });
  });
});

describe('validarMontoPagado (entrega parcial)', () => {
  it('debe ser mayor que 0 y menor que el total', () => {
    expect(validarMontoPagado('2.50', 6.3)).toEqual({ valor: 2.5, error: '' });
    expect(validarMontoPagado('6.30', 6.3).error).toMatch(/menor que el total/);
    expect(validarMontoPagado('7', 6.3).error).toMatch(/menor que el total/);
    expect(validarMontoPagado('0', 6.3).error).toBe('El monto debe ser mayor a 0');
    expect(validarMontoPagado('', 6.3).error).toBe('Escribe el monto');
  });
});

describe('validarAjuste', () => {
  it('acepta montos con signo distintos de 0 con descripción', () => {
    expect(validarAjuste('-1.5', 'Error de cobro')).toEqual({ valor: -1.5, errores: { monto: '', descripcion: '' } });
    expect(validarAjuste('+2', 'Faltó anotar').valor).toBe(2);
  });

  it('rechaza 0, texto vacío y descripción corta', () => {
    const { valor, errores } = validarAjuste('0', 'ab');
    expect(valor).toBeNull();
    expect(errores.monto).toBe('El ajuste no puede ser 0');
    expect(errores.descripcion).toBe('Explica el motivo del ajuste');
    expect(validarAjuste('', 'Motivo válido').errores.monto).toMatch(/Escribe el monto/);
    expect(validarAjuste('x', 'Motivo válido').errores.monto).toBe('Escribe un número válido');
  });
});

describe('validarLimite', () => {
  it('vacío vuelve al valor por defecto (null); negativo no se acepta', () => {
    expect(validarLimite('')).toEqual({ valor: null, error: '' });
    expect(validarLimite('80')).toEqual({ valor: 80, error: '' });
    expect(validarLimite('0')).toEqual({ valor: 0, error: '' });
    expect(validarLimite('-5').error).toBe('Escribe un número desde 0');
  });
});

describe('validarRegistro y validarClienteMostrador', () => {
  const datosValidos = {
    nombre: 'Ana',
    correo: 'ana@correo.com',
    telefono: '+593 99 000 0001',
    clave: '123456',
    confirmacion: '123456',
  };

  it('no marca errores con datos válidos', () => {
    expect(hayErrores(validarRegistro(datosValidos))).toBe(false);
  });

  it('marca cada campo inválido', () => {
    const errores = validarRegistro({ nombre: 'A', correo: 'ana', telefono: '123', clave: '123', confirmacion: '1234' });
    expect(errores).toEqual({
      nombre: 'Escribe tu nombre',
      correo: 'Escribe un correo válido',
      telefono: 'Entre 7 y 15 dígitos',
      clave: 'Mínimo 6 caracteres',
      confirmacion: 'Las contraseñas no coinciden',
    });
  });

  it('valida el cliente de mostrador', () => {
    expect(validarClienteMostrador({ nombre: 'Don Pepe', telefono: '099 555 1234' })).toEqual({ nombre: '', telefono: '' });
    expect(validarClienteMostrador({ nombre: ' ', telefono: '12' })).toEqual({
      nombre: 'Escribe el nombre',
      telefono: 'Entre 7 y 15 dígitos',
    });
  });
});

describe('validarCambioClave', () => {
  const validar = (datos) => validarCambioClave({ actual: 'vieja1', nueva: 'nueva12', confirmacion: 'nueva12', ...datos });

  it('sin errores con datos correctos', () => {
    expect(hayErrores(validar())).toBe(false);
  });

  it.each([
    [{ actual: '' }, 'actual', 'Escribe tu contraseña actual'],
    [{ nueva: '12345', confirmacion: '12345' }, 'nueva', 'Mínimo 6 caracteres'],
    [{ nueva: 'x'.repeat(201), confirmacion: 'x'.repeat(201) }, 'nueva', 'Máximo 200 caracteres'],
    [{ nueva: 'vieja1', confirmacion: 'vieja1' }, 'nueva', 'Debe ser distinta de la actual'],
    [{ confirmacion: 'nueva13' }, 'confirmacion', 'Las contraseñas no coinciden'],
  ])('%o -> %s: %s', (datos, campo, error) => {
    expect(validar(datos)[campo]).toBe(error);
  });

  it('con la nueva inválida no se marca también la confirmación', () => {
    expect(validar({ nueva: '1', confirmacion: '' }).confirmacion).toBe('');
  });
});

describe('deuda y presentación', () => {
  it('bloquea solicitudes solo si la deuda SUPERA el límite', () => {
    expect(reservasBloqueadas(50, 50)).toBe(false);
    expect(reservasBloqueadas(50.01, 50)).toBe(true);
    expect(creditoDisponible(20, 50)).toBe(30);
    expect(creditoDisponible(60, 50)).toBe(0);
  });

  it('muestra el efecto con signo', () => {
    expect(formatearEfecto(6.3)).toBe('+$6.30');
    expect(formatearEfecto(-10.3)).toBe('−$10.30');
  });

  it('ordena los comprobantes por aprobar primero y luego por fecha', () => {
    const pagos = [
      { id: '1', estado: 'aprobado', creadoEn: 300 },
      { id: '2', estado: 'por_aprobar', creadoEn: 100 },
      { id: '3', estado: 'por_aprobar', creadoEn: 200 },
    ];
    expect(ordenarComprobantes(pagos).map((p) => p.id)).toEqual(['3', '2', '1']);
  });

  it('busca clientes por nombre o teléfono', () => {
    const clientes = [
      { id: '1', nombre: 'Ana', telefono: '0990000001' },
      { id: '2', nombre: 'Don Pepe', telefono: '0995551234' },
    ];
    expect(filtrarClientes(clientes, 'pepe').map((c) => c.id)).toEqual(['2']);
    expect(filtrarClientes([{ id: '3', nombre: 'José', telefono: '' }], 'jose').map((c) => c.id)).toEqual(['3']);
    expect(filtrarClientes(clientes, '555 12').map((c) => c.id)).toEqual(['2']);
    expect(filtrarClientes(clientes, '')).toHaveLength(2);
  });
});
