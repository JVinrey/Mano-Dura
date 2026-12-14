import { crearProducto } from '../pruebas/datos';
import {
  describirVencimiento,
  diasHasta,
  esFechaValida,
  estaPorVencer,
  fechaLocal,
  fechaParaCalendario,
  formatearFecha,
  formatearMientrasEscribe,
  leerFecha,
  productosPorVencer,
} from './vencimiento';

// Hora local del celular: 13/12/2026
const HOY = new Date(2026, 11, 13, 10, 0);

describe('diasHasta', () => {
  it('cuenta días de calendario: hoy, mañana y una fecha pasada', () => {
    expect(diasHasta('2026-12-13', HOY)).toBe(0);
    expect(diasHasta('2026-12-14', HOY)).toBe(1);
    expect(diasHasta('2026-12-10', HOY)).toBe(-3);
    expect(diasHasta('2027-01-02', HOY)).toBe(20);
  });

  it('sin fecha, vacía o inválida -> null', () => {
    expect(diasHasta(null, HOY)).toBeNull();
    expect(diasHasta(undefined, HOY)).toBeNull();
    expect(diasHasta('', HOY)).toBeNull();
    expect(diasHasta('2026-02-31', HOY)).toBeNull();
    expect(diasHasta('13/12/2026', HOY)).toBeNull();
  });

  it('zona horaria: la fecha no se lee como medianoche UTC', () => {
    // A las 23:59 y a las 00:01 locales sigue siendo el mismo día, en cualquier zona
    expect(diasHasta('2026-12-13', new Date(2026, 11, 13, 23, 59))).toBe(0);
    expect(diasHasta('2026-12-13', new Date(2026, 11, 13, 0, 1))).toBe(0);
    // Date.parse('2026-12-13') sería la medianoche UTC; aquí no importa la zona del celular
    expect(fechaLocal(new Date(2026, 11, 13, 0, 1))).toBe('2026-12-13');
  });

  it('las pruebas corren fuera de UTC (por defecto, la zona de la tienda: UTC-5)', () => {
    const esperado = { 'America/Guayaquil': 300, 'Asia/Tokyo': -540 }[process.env.TZ];
    expect(new Date(2026, 11, 13).getTimezoneOffset()).toBe(esperado);
  });

  // La zona del proceso no se puede cambiar dentro de Jest: se corre este mismo archivo
  // en otro proceso con una zona adelantada a UTC (ver ZONA_PRUEBAS en jest.config.js)
  const enOtraZona = process.env.ZONA_PRUEBAS ? it.skip : it;
  enOtraZona(
    'zona horaria: también en una zona adelantada a UTC (Asia/Tokio, UTC+9)',
    () => {
      const { spawnSync } = require('child_process');
      const resultado = spawnSync(
        process.execPath,
        [require.resolve('jest/bin/jest'), 'src/utils/vencimiento.test.js', '-t', 'diasHasta', '--ci'],
        { env: { ...process.env, ZONA_PRUEBAS: 'Asia/Tokyo' }, encoding: 'utf8' }
      );
      expect(resultado.stderr).toMatch(/Tests:\s+\d+ skipped, \d+ passed/);
      expect(resultado.status).toBe(0);
    },
    60000
  );

  it('el cambio de mes y de año no se corre un día', () => {
    expect(diasHasta('2027-01-01', new Date(2026, 11, 31, 23, 0))).toBe(1);
    expect(diasHasta('2026-03-01', new Date(2026, 1, 28, 12, 0))).toBe(1);
  });
});

describe('describirVencimiento', () => {
  it.each([
    ['2026-12-12', 'Vencido', 'peligro'],
    ['2026-12-13', 'Vence hoy', 'peligro'],
    ['2026-12-14', 'Vence mañana', 'aviso'],
    ['2026-12-18', 'Vence en 5 días', 'aviso'],
    ['2026-12-20', 'Vence en 7 días', 'aviso'],
    ['2026-12-21', 'Vence el 21/12/2026', 'neutro'],
  ])('%s -> %s', (fecha, texto, tono) => {
    expect(describirVencimiento(fecha, HOY)).toMatchObject({ texto, tono });
  });

  it('sin fecha no hay etiqueta', () => {
    expect(describirVencimiento(null, HOY)).toBeNull();
  });
});

describe('productos por vencer', () => {
  const productos = [
    crearProducto({ id: '1', fechaVencimiento: '2026-12-18' }),
    crearProducto({ id: '2', fechaVencimiento: '2026-12-01' }),
    crearProducto({ id: '3', fechaVencimiento: '2027-05-01' }),
    crearProducto({ id: '4', fechaVencimiento: '2026-12-14', stock: 0 }),
    crearProducto({ id: '5', fechaVencimiento: null }),
    crearProducto({ id: '6' }), // copia vieja: sin el campo
  ];

  it('solo con stock y dentro del aviso (o vencidos), el más urgente primero', () => {
    expect(productosPorVencer(productos, HOY).map((p) => p.id)).toEqual(['2', '1']);
  });

  it('un producto de una copia vieja sin el campo no rompe', () => {
    expect(estaPorVencer(crearProducto(), HOY)).toBe(false);
    expect(estaPorVencer(undefined, HOY)).toBe(false);
  });
});

describe('campo de fecha', () => {
  it('agrega las barras mientras se escribe y deja borrarlas', () => {
    expect(formatearMientrasEscribe('1', '')).toBe('1');
    expect(formatearMientrasEscribe('13', '1')).toBe('13/');
    expect(formatearMientrasEscribe('13/12', '13/1')).toBe('13/12/');
    expect(formatearMientrasEscribe('13/12/2026', '13/12/202')).toBe('13/12/2026');
    expect(formatearMientrasEscribe('13122026', '')).toBe('13/12/2026');
    expect(formatearMientrasEscribe('13/12', '13/12/')).toBe('13/12'); // borrando
  });

  it('lee DD/MM/AAAA y acepta fechas pasadas', () => {
    expect(leerFecha('13/12/2026')).toEqual({ fecha: '2026-12-13', error: '' });
    expect(leerFecha('1/2/2020')).toEqual({ fecha: '2020-02-01', error: '' });
    expect(leerFecha(' ')).toEqual({ fecha: null, error: '' });
  });

  it.each([
    ['13/12', 'Escribe la fecha como DD/MM/AAAA'],
    ['31/02/2027', 'Esa fecha no existe'],
    ['10/13/2027', 'Esa fecha no existe'],
    ['10/10/1999', 'El año va de 2000 a 2100'],
  ])('"%s" -> %s', (texto, error) => {
    expect(leerFecha(texto).error).toBe(error);
  });

  it('formatea y abre el calendario en el día guardado o en hoy', () => {
    expect(formatearFecha('2026-12-05')).toBe('05/12/2026');
    expect(formatearFecha(null)).toBe('');
    expect(esFechaValida('2028-02-29')).toBe(true);
    expect(fechaLocal(fechaParaCalendario('2026-12-05'))).toBe('2026-12-05');
    expect(fechaLocal(fechaParaCalendario(null, HOY))).toBe('2026-12-13');
  });
});
