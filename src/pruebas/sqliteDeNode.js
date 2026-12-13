/**
 * sqliteDeNode.js — Reemplazo de expo-sqlite para las pruebas (no lo usa la app).
 *
 * Ofrece los métodos de expo-sqlite que usa baseDatos.js, pero sobre el SQLite
 * real que trae Node: las sentencias, las restricciones y las transacciones se
 * ejecutan de verdad.
 *
 * Las bases quedan abiertas por nombre: volver a cargar baseDatos.js y abrir la
 * misma equivale a cerrar la app y abrirla de nuevo.
 */

// Jest 29 no sabe cargar "node:sqlite" con require; Node la entrega por esta vía
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');

const bases = new Map();

/** Acceso directo a la base, para preparar datos o dañarlos a propósito. */
export function baseReal(nombre = 'mano_dura.db') {
  if (!bases.has(nombre)) bases.set(nombre, new DatabaseSync(':memory:'));
  return bases.get(nombre);
}

/** Como desinstalar la app: la próxima apertura empieza de cero. */
export function borrarBases() {
  bases.forEach((base) => base.close());
  bases.clear();
}

/** Deja las tablas sin filas, sin cerrar la conexión que ya tiene la app. */
export function vaciarBases() {
  bases.forEach((base) => {
    const tablas = base.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
    tablas.forEach(({ name }) => base.exec(`DELETE FROM ${name}`));
  });
}

export async function openDatabaseAsync(nombre) {
  const base = baseReal(nombre);
  const db = {
    execAsync: async (sql) => base.exec(sql),
    runAsync: async (sql, ...valores) => {
      const { changes, lastInsertRowid } = base.prepare(sql).run(...valores);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
    },
    getFirstAsync: async (sql, ...valores) => base.prepare(sql).get(...valores) ?? null,
    getAllAsync: async (sql, ...valores) => base.prepare(sql).all(...valores),
    // Igual que expo-sqlite: no es exclusiva, lo que corra en el medio entra en ella
    withTransactionAsync: async (tarea) => {
      base.exec('BEGIN');
      try {
        await tarea();
        base.exec('COMMIT');
      } catch (e) {
        base.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return db;
}
