/**
 * solicitudes.js — Reglas puras de las solicitudes (sin base de datos ni React).
 *
 * Se usa desde los hooks de src/estado y las pantallas para que todos hablen de los mismos
 * estados (son los mismos nombres que usa el servidor) y calculen igual.
 */

// Estados posibles de una solicitud
export const ESTADOS = {
  PENDIENTE: 'Pendiente',
  EN_PREPARACION: 'En preparación',
  LISTA: 'Lista para retirar',
  ENTREGADA: 'Entregada',
  CANCELADA: 'Cancelada',
  VENCIDA: 'Vencida', // El servidor la vence si nadie la retiró a tiempo
};

// Único paso permitido desde cada estado (sin saltos ni retrocesos)
export const SIGUIENTE_ESTADO = {
  [ESTADOS.PENDIENTE]: ESTADOS.EN_PREPARACION,
  [ESTADOS.EN_PREPARACION]: ESTADOS.LISTA,
  [ESTADOS.LISTA]: ESTADOS.ENTREGADA,
};

// Estados "activos": todavía ocupan su código de retiro y pueden cancelarse
export const ESTADOS_ACTIVOS = [ESTADOS.PENDIENTE, ESTADOS.EN_PREPARACION, ESTADOS.LISTA];

// Total en dinero de una solicitud (suma precio x cantidad de cada producto)
export const totalSolicitud = (solicitud) =>
  solicitud.items.reduce((suma, i) => suma + i.precio * i.cantidad, 0);

// Tono de la Etiqueta según el estado (lo que requiere atención va en negro)
export const TONO_ESTADO = {
  [ESTADOS.PENDIENTE]: 'fuerte',
  [ESTADOS.EN_PREPARACION]: 'aviso',
  [ESTADOS.LISTA]: 'exito',
  [ESTADOS.ENTREGADA]: 'neutro',
  [ESTADOS.CANCELADA]: 'peligro',
  [ESTADOS.VENCIDA]: 'neutro',
};

// Convierte milisegundos a "DD/MM HH:MM" (ej.: 14/11 09:05)
export const formatearFechaHora = (ms) => {
  const d = new Date(ms);
  const dos = (n) => String(n).padStart(2, '0');
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
};

// ¿La fecha (en milisegundos) cae en el día de hoy, según la hora local?
export const esHoy = (ms) => {
  const x = new Date(ms);
  const hoy = new Date();
  return x.getFullYear() === hoy.getFullYear() && x.getMonth() === hoy.getMonth() && x.getDate() === hoy.getDate();
};
