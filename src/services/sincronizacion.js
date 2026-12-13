/**
 * sincronizacion.js — Envía al servidor las solicitudes de la cola.
 *
 *   pendiente --enviar--> confirmada (201 o 200)          -> sale de la cola
 *                     \-> rechazada (4xx con su motivo)   -> espera a la persona
 *                     \-> sin red, demora, 5xx, 429, 401  -> sigue pendiente
 *
 * Reglas:
 * - Una a la vez en toda la app, de la más antigua a la más nueva. El turno vive
 *   en este módulo y no en un componente: si alguien sale y vuelve a entrar, la
 *   sincronización nueva espera a que termine la petición anterior.
 * - El id de la entrada es la clave de idempotencia: se guardó antes del primer
 *   intento y no cambia. Repetir un envío nunca crea otra solicitud.
 * - Antes de cada intento se anota "incierta": si la app se cierra en ese
 *   momento, al abrirla se sabe que la tienda pudo haberla recibido.
 */
import * as base from './baseDatos';
import { redCortada } from './conexion';
import { mensajeDeError } from './errores';
import { ESTADOS_COLA } from './registrosLocales';
import { crearSolicitud } from './tienda';

const ESPERA_INICIAL = 5000; // milisegundos; se duplica en cada falla seguida
const ESPERA_MAXIMA = 5 * 60 * 1000;

let turno = Promise.resolve();
let enviandoId = null; // entrada que está viajando al servidor
// Fallas seguidas: cuántas, hasta cuándo esperar y si el problema era la red
let fallas = { cantidad: 0, hasta: 0, porRed: false };

/**
 * ¿La tienda la rechazó? Solo cuenta un 4xx con el formato del backend. Un 4xx
 * sin ese formato (ERROR_SERVIDOR) viene del proxy; 401 y 429 no dicen nada
 * sobre la solicitud.
 */
const esRechazo = (e) =>
  e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429 && e.codigo !== 'ERROR_SERVIDOR';

// ¿Una falla transitoria deja la duda de si el servidor guardó la solicitud?
function pudoLlegar(e, sinRed) {
  if (e.codigo === 'SIN_CONEXION') return !sinRed; // la conexión pudo cortarse después de enviar
  if (e.codigo === 'SESION_EXPIRADA') return false;
  return !(e.status >= 400 && e.status < 500);
}

// Un 500 con formato del backend puede deberse a esa solicitud: se prueba con la
// siguiente. Con cualquier otra falla, insistir solo cargaría al servidor.
const detieneTodo = (e) => e.codigo !== 'ERROR_INTERNO';

// Envía una entrada y anota el resultado. Devuelve null si ya no había que enviarla.
async function enviar(entrada, { usuarioId, vigente, alCambiar }) {
  enviandoId = entrada.id; // desde aquí, descartar() ya no puede quitarla
  try {
    const sinRed = await redCortada();
    const existe = await base.actualizarEnCola(usuarioId, entrada.id, { incierta: true });
    if (!existe) return null;
    if (!vigente()) {
      await base.actualizarEnCola(usuarioId, entrada.id, { incierta: entrada.incierta });
      return null;
    }
    alCambiar(entrada.id);
    try {
      // Sin esperas entre vigente() y esta llamada: usa el token de esta cuenta
      const solicitud = await crearSolicitud({
        items: entrada.items.map(({ productoId, cantidad }) => ({ productoId, cantidad })),
        nota: entrada.nota,
        claveIdempotencia: entrada.id,
      });
      await base.quitarDeCola(usuarioId, entrada.id);
      return { solicitud };
    } catch (error) {
      if (esRechazo(error)) {
        await base.actualizarEnCola(usuarioId, entrada.id, {
          estado: ESTADOS_COLA.RECHAZADA,
          error: mensajeDeError(error),
          incierta: false, // si la hubiera guardado antes, habría devuelto la original
        });
        return { error, rechazada: true };
      }
      await base.actualizarEnCola(usuarioId, entrada.id, { incierta: entrada.incierta || pudoLlegar(error, sinRed) });
      return { error, rechazada: false };
    }
  } finally {
    enviandoId = null;
    alCambiar(null);
  }
}

async function recorrerCola(opciones) {
  const resumen = { enviadas: [], rechazadas: [], error: null, reintentarEn: null };
  const { usuarioId, vigente, automatica = false } = opciones;

  const falta = fallas.hasta - Date.now();
  if (automatica && falta > 0 && !fallas.porRed) return { ...resumen, reintentarEn: falta };

  const probadas = new Set();
  while (vigente()) {
    // Se relee en cada vuelta: mientras tanto pudo agregarse o descartarse alguna
    const cola = await base.leerCola(usuarioId);
    const entrada = cola.find((e) => e.estado === ESTADOS_COLA.PENDIENTE && !probadas.has(e.id));
    if (!entrada) break;
    probadas.add(entrada.id);

    const resultado = await enviar(entrada, opciones);
    if (!resultado) continue;
    if (resultado.solicitud) resumen.enviadas.push({ ...resultado.solicitud, id: entrada.id, entrada });
    else if (resultado.rechazada) resumen.rechazadas.push({ id: entrada.id, error: resultado.error });
    else {
      resumen.error = resultado.error;
      if (detieneTodo(resultado.error)) break;
    }
  }

  if (resumen.error) {
    const espera = Math.min(ESPERA_INICIAL * 2 ** fallas.cantidad, ESPERA_MAXIMA);
    fallas = {
      cantidad: fallas.cantidad + 1,
      hasta: Date.now() + espera,
      porRed: resumen.error.codigo === 'SIN_CONEXION',
    };
    resumen.reintentarEn = espera;
  } else if (probadas.size > 0) {
    fallas = { cantidad: 0, hasta: 0, porRed: false };
  }
  return resumen;
}

/**
 * Envía todo lo pendiente de una cuenta. Opciones:
 * - usuarioId
 * - vigente: función que dice si la sesión de esa cuenta sigue abierta. Si deja de
 *   estarlo no se envía nada más, pero lo que ya salió se anota igual.
 * - alCambiar: función (id | null) con la entrada que se está enviando
 * - automatica: true si no lo pidió la persona; respeta la espera entre fallas
 *
 * Devuelve { enviadas: [{ id, codigo, estado, total, entrada }],
 *            rechazadas: [{ id, error }],
 *            error: última falla transitoria o null,
 *            reintentarEn: milisegundos hasta el próximo intento, o null }
 * (id es el de la entrada en la cola). Solo falla si no se puede usar la base local.
 */
export function sincronizar(opciones) {
  const resultado = turno.then(() => recorrerCola(opciones));
  turno = resultado.catch(() => {});
  return resultado;
}

/** Quita una solicitud de la cola. Devuelve false si se está enviando o ya no estaba. */
export async function descartar(usuarioId, id) {
  if (id === enviandoId) return false;
  return base.quitarDeCola(usuarioId, id);
}
