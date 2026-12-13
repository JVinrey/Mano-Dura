/**
 * registrosLocales.js — Cómo se interpretan los registros de la base local.
 *
 * Lo usan baseDatos.js (SQLite) y baseDatos.web.js (localStorage), para que las
 * dos versiones lean igual. Son funciones puras: no abren ninguna base.
 *
 * Los datos se guardan como texto JSON. Un texto dañado nunca debe impedir que
 * la app abra, por eso aquí no se lanza ningún error.
 */

// Estados de una solicitud en la cola. "Enviando" no se guarda: si la app se
// cierra a mitad de un envío, al abrir tiene que volver a intentarse.
export const ESTADOS_COLA = { PENDIENTE: 'pendiente', RECHAZADA: 'rechazada' };

function leerJson(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}

const LISTAS = ['productos', 'solicitudes', 'comprobantes', 'clientes'];

/**
 * Filas { clave, datos, actualizado_en } -> { datos, actualizadoEn }, o null si
 * no hay copia o alguna parte está dañada: mostrar la mitad sería engañoso.
 * La fecha es la más antigua de las partes.
 */
export function copiaDesdeFilas(filas) {
  if (filas.length === 0) return null;
  const datos = {};
  for (const fila of filas) {
    datos[fila.clave] = leerJson(fila.datos);
    if (datos[fila.clave] === undefined) return null;
  }
  if (!LISTAS.every((clave) => Array.isArray(datos[clave]))) return null;
  return { datos, actualizadoEn: Math.min(...filas.map((f) => f.actualizado_en)) };
}

/**
 * Fila de la cola -> { id, items, nota, estado, error, incierta, creadaEn }.
 * - id: es también la clave de idempotencia que recibe el servidor
 * - incierta: true si algún intento pudo haber llegado a la tienda
 */
export function entradaDesdeFila(fila) {
  const comunes = { id: fila.id, creadaEn: fila.creada_en, incierta: Boolean(fila.incierta) };
  const datos = leerJson(fila.datos);
  if (!Array.isArray(datos?.items)) {
    // Ilegible: no se puede enviar, pero se muestra para que la persona lo sepa
    return {
      ...comunes,
      items: [],
      nota: '',
      estado: ESTADOS_COLA.RECHAZADA,
      error: 'No se pudo leer esta solicitud guardada. Descártala y vuelve a armarla',
    };
  }
  return { ...comunes, items: datos.items, nota: datos.nota || '', estado: fila.estado, error: fila.error || '' };
}

// Entrada de la cola -> borrador del carrito ({ carrito: { productoId: cantidad }, nota })
export function borradorDesdeEntrada(entrada) {
  if (entrada.items.length === 0) return null;
  return {
    carrito: Object.fromEntries(entrada.items.map((i) => [i.productoId, i.cantidad])),
    nota: entrada.nota,
  };
}

export function borradorDesdeTexto(texto) {
  const borrador = leerJson(texto ?? '');
  return borrador?.carrito && typeof borrador.carrito === 'object' ? borrador : null;
}
