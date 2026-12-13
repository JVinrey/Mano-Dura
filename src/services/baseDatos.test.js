/**
 * baseDatos.test.js — El mismo contrato para las dos versiones de la base local:
 * la nativa (sobre un SQLite real) y la web (sobre un localStorage simulado).
 */
import * as sqliteDeNode from '../pruebas/sqliteDeNode';

jest.mock('expo-sqlite', () => jest.requireActual('../pruebas/sqliteDeNode'));

const ANA = '2';
const LUIS = '3';
const DATOS = {
  productos: [{ id: '1', nombre: 'Arroz' }],
  solicitudes: [],
  comprobantes: [],
  clientes: [],
  cuenta: { deuda: 5 },
};
const PEDIDO = {
  id: 'clave-1',
  items: [{ productoId: '1', nombre: 'Arroz', precio: 1.5, cantidad: 2 }],
  nota: 'a las 5',
};

function crearLocalStorage() {
  const datos = new Map();
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => datos.set(clave, String(valor)),
    removeItem: (clave) => datos.delete(clave),
    datos,
  };
}

// Vuelve a cargar el módulo: pierde su memoria, como al cerrar y abrir la app
function cargar(ruta) {
  let modulo;
  jest.isolateModules(() => {
    modulo = require(ruta);
  });
  return modulo;
}

// Web guarda cada tabla como una lista de filas en una clave
const CLAVES_WEB = { cache: 'mano_poderosa:cache', cola: 'mano_poderosa:cola' };

const VERSIONES = [
  {
    nombre: 'nativa',
    limpiar: () => sqliteDeNode.borrarBases(),
    abrir: () => {
      // isolateModules crea otra copia de sqliteDeNode: se le pasa esta, que conserva las bases
      jest.doMock('expo-sqlite', () => sqliteDeNode);
      return cargar('./baseDatos.js');
    },
    danar: (tabla) => sqliteDeNode.baseReal().exec(`UPDATE ${tabla} SET datos = '{roto'`),
  },
  {
    nombre: 'web',
    limpiar: () => {
      global.localStorage = crearLocalStorage();
    },
    abrir: () => cargar('./baseDatos.web.js'),
    danar: (tabla) => {
      const filas = JSON.parse(global.localStorage.getItem(CLAVES_WEB[tabla]));
      filas.forEach((f) => (f.datos = '{roto'));
      global.localStorage.setItem(CLAVES_WEB[tabla], JSON.stringify(filas));
    },
  },
];

describe.each(VERSIONES)('base local $nombre', ({ nombre, limpiar, abrir, danar }) => {
  let base;

  beforeEach(() => {
    limpiar();
    base = abrir();
  });
  afterAll(() => {
    delete global.localStorage;
  });

  describe('copia de los datos', () => {
    it('sin copia devuelve null', async () => {
      await expect(base.leerCopia(ANA)).resolves.toBeNull();
    });

    it('guarda, reemplaza y recupera después de cerrar la app', async () => {
      await base.guardarCopia(ANA, { ...DATOS, productos: [] }, 1000);
      await base.guardarCopia(ANA, DATOS, 2000);
      await expect(abrir().leerCopia(ANA)).resolves.toEqual({ datos: DATOS, actualizadoEn: 2000 });
    });

    it('cada cuenta ve solo la suya y borrar una no toca la otra', async () => {
      await base.guardarCopia(ANA, DATOS, 1000);
      await expect(base.leerCopia(LUIS)).resolves.toBeNull();
      await base.guardarCopia(LUIS, { ...DATOS, cuenta: { deuda: 9 } }, 1500);
      await base.borrarCopia(ANA);
      await expect(base.leerCopia(ANA)).resolves.toBeNull();
      expect((await base.leerCopia(LUIS)).datos.cuenta).toEqual({ deuda: 9 });
    });

    it('con JSON dañado es como si no hubiera copia, y se puede volver a guardar', async () => {
      await base.guardarCopia(ANA, DATOS, 1000);
      danar('cache');
      await expect(base.leerCopia(ANA)).resolves.toBeNull();
      await base.guardarCopia(ANA, DATOS, 3000);
      expect((await base.leerCopia(ANA)).actualizadoEn).toBe(3000);
    });

    it('un borrado pedido después de un guardado siempre gana', async () => {
      const guardado = base.guardarCopia(ANA, DATOS, 1000);
      const borrado = base.borrarCopia(ANA);
      await Promise.all([guardado, borrado]);
      await expect(base.leerCopia(ANA)).resolves.toBeNull();
    });
  });

  describe('cola', () => {
    it('encola en orden y lo conserva al cerrar la app', async () => {
      await base.encolar(ANA, PEDIDO, 1000);
      await base.encolar(ANA, { ...PEDIDO, id: 'clave-2', nota: '' }, 1000); // misma fecha: vale el orden de llegada
      const cola = await abrir().leerCola(ANA);
      expect(cola.map((e) => e.id)).toEqual(['clave-1', 'clave-2']);
      expect(cola[0]).toEqual({ ...PEDIDO, estado: 'pendiente', error: '', incierta: false, creadaEn: 1000 });
    });

    it('encolar vacía el borrador: si la app se cierra, el pedido no queda en los dos lados', async () => {
      await base.guardarBorrador(ANA, { carrito: { 1: 2 }, nota: '' });
      await base.encolar(ANA, PEDIDO);
      await expect(base.leerBorrador(ANA)).resolves.toBeNull();
    });

    it('cambia solo lo indicado y avisa si la entrada ya no existe', async () => {
      await base.encolar(ANA, PEDIDO, 1000);
      await expect(base.actualizarEnCola(ANA, 'clave-1', { incierta: true })).resolves.toBe(true);
      await base.actualizarEnCola(ANA, 'clave-1', { estado: 'rechazada', error: 'Sin stock' });
      expect((await base.leerCola(ANA))[0]).toMatchObject({
        incierta: true,
        estado: 'rechazada',
        error: 'Sin stock',
        nota: 'a las 5',
      });
      await expect(base.actualizarEnCola(ANA, 'otra', { incierta: true })).resolves.toBe(false);
    });

    it('una cuenta no puede leer, cambiar ni quitar lo de otra', async () => {
      await base.encolar(ANA, PEDIDO);
      await expect(base.leerCola(LUIS)).resolves.toEqual([]);
      await expect(base.actualizarEnCola(LUIS, 'clave-1', { estado: 'rechazada' })).resolves.toBe(false);
      await expect(base.quitarDeCola(LUIS, 'clave-1')).resolves.toBe(false);
      await expect(base.devolverAlBorrador(LUIS, 'clave-1')).resolves.toBeNull();
      expect(await base.leerCola(ANA)).toHaveLength(1);
    });

    it('borrar la copia de la cuenta conserva su cola y su borrador', async () => {
      await base.guardarCopia(ANA, DATOS);
      await base.encolar(ANA, PEDIDO);
      await base.guardarBorrador(ANA, { carrito: { 1: 1 }, nota: 'x' });
      await base.borrarCopia(ANA);
      expect(await base.leerCola(ANA)).toHaveLength(1);
      await expect(base.leerBorrador(ANA)).resolves.toEqual({ carrito: { 1: 1 }, nota: 'x' });
    });

    it('devuelve una entrada al borrador y la quita de la cola', async () => {
      await base.encolar(ANA, PEDIDO);
      await expect(base.devolverAlBorrador(ANA, 'clave-1')).resolves.toEqual({ carrito: { 1: 2 }, nota: 'a las 5' });
      await expect(base.leerCola(ANA)).resolves.toEqual([]);
      await expect(abrir().leerBorrador(ANA)).resolves.toEqual({ carrito: { 1: 2 }, nota: 'a las 5' });
    });

    it('una entrada ilegible no desaparece ni bloquea: queda rechazada con su motivo', async () => {
      await base.encolar(ANA, PEDIDO);
      danar('cola');
      const [entrada] = await base.leerCola(ANA);
      expect(entrada).toMatchObject({ id: 'clave-1', estado: 'rechazada', items: [] });
      expect(entrada.error).toMatch(/no se pudo leer/i);
      await expect(base.devolverAlBorrador(ANA, 'clave-1')).resolves.toBeNull();
      await expect(base.quitarDeCola(ANA, 'clave-1')).resolves.toBe(true);
    });
  });

  it('el borrador es de cada cuenta y guardar null lo borra', async () => {
    await base.guardarBorrador(ANA, { carrito: { 1: 1 }, nota: '' });
    await expect(base.leerBorrador(LUIS)).resolves.toBeNull();
    await base.guardarBorrador(ANA, { carrito: { 1: 3 }, nota: 'y' });
    await expect(base.leerBorrador(ANA)).resolves.toEqual({ carrito: { 1: 3 }, nota: 'y' });
    await base.guardarBorrador(ANA, null);
    await expect(base.leerBorrador(ANA)).resolves.toBeNull();
  });

  it('el perfil sigue funcionando igual', async () => {
    await base.guardarPerfil({ usuarioId: ANA, nombre: ' Ana ', correo: 'ana@correo.com' });
    await expect(base.obtenerPerfil(ANA)).resolves.toMatchObject({ usuarioId: ANA, nombre: 'Ana', telefono: '' });
    await expect(base.guardarPerfil({ usuarioId: ANA, nombre: '', correo: 'a@b.c' })).rejects.toMatchObject({
      codigo: 'DATOS_INVALIDOS',
    });
  });

  it('borrar el perfil de una cuenta no toca el de otra', async () => {
    await base.guardarPerfil({ usuarioId: ANA, nombre: 'Ana', correo: 'ana@correo.com', cedula: '1712345678' });
    await base.guardarPerfil({ usuarioId: LUIS, nombre: 'Luis', correo: 'luis@correo.com' });
    await base.borrarPerfil(ANA);
    await expect(base.obtenerPerfil(ANA)).resolves.toBeNull();
    await expect(base.obtenerPerfil(LUIS)).resolves.toMatchObject({ nombre: 'Luis' });
  });

  if (nombre === 'nativa') {
    it('una instalación anterior migra sin perder el perfil ni sus tablas viejas', async () => {
      const real = sqliteDeNode.baseReal();
      real.exec(`
        CREATE TABLE perfiles (usuario_id TEXT PRIMARY KEY, nombre TEXT NOT NULL, correo TEXT NOT NULL, telefono TEXT,
          direccion TEXT, cedula TEXT, imagen TEXT, actualizado_en INTEGER NOT NULL);
        INSERT INTO perfiles VALUES ('2', 'Ana', 'ana@correo.com', '099', 'Calle 1', '17', 'file:///a.jpg', 5);
        CREATE TABLE solicitudes (id INTEGER PRIMARY KEY, nota TEXT);
        INSERT INTO solicitudes VALUES (1, 'vieja');
      `);
      const antes = real.prepare("SELECT sql FROM sqlite_master WHERE name = 'perfiles'").get().sql;

      await expect(base.obtenerPerfil(ANA)).resolves.toMatchObject({
        nombre: 'Ana',
        direccion: 'Calle 1',
        actualizadoEn: 5,
      });
      await base.encolar(ANA, PEDIDO);

      expect(real.prepare('PRAGMA user_version').get().user_version).toBe(1);
      expect(real.prepare("SELECT sql FROM sqlite_master WHERE name = 'perfiles'").get().sql).toBe(antes);
      expect(real.prepare('SELECT nota FROM solicitudes').get().nota).toBe('vieja');
      expect(await abrir().leerCola(ANA)).toHaveLength(1); // abrir otra vez no migra de nuevo
    });

    it('si la migración falla no queda a medias y el siguiente intento la completa', async () => {
      const real = sqliteDeNode.baseReal();
      real.exec('CREATE VIEW cola AS SELECT 1 AS id'); // obliga a fallar después de crear otras tablas
      await expect(base.leerCola(ANA)).rejects.toThrow();
      expect(real.prepare('PRAGMA user_version').get().user_version).toBe(0);
      expect(real.prepare("SELECT name FROM sqlite_master WHERE name = 'cache'").get()).toBeUndefined();

      real.exec('DROP VIEW cola');
      await base.encolar(ANA, PEDIDO);
      expect(await base.leerCola(ANA)).toHaveLength(1);
    });
  } else {
    it('sin localStorage (modo privado) funciona en memoria', async () => {
      Object.defineProperty(global, 'localStorage', {
        configurable: true,
        get() {
          throw new Error('SecurityError');
        },
      });
      try {
        const enMemoria = abrir();
        await enMemoria.encolar(ANA, PEDIDO);
        expect(await enMemoria.leerCola(ANA)).toHaveLength(1);
      } finally {
        Object.defineProperty(global, 'localStorage', {
          configurable: true,
          writable: true,
          value: crearLocalStorage(),
        });
      }
    });

    it('si no hay espacio, encolar falla en vez de fingir que guardó', async () => {
      global.localStorage.setItem = () => {
        throw new Error('QuotaExceededError');
      };
      await expect(base.encolar(ANA, PEDIDO)).rejects.toThrow('QuotaExceededError');
    });
  }
});
