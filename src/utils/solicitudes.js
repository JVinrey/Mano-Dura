/**
 * solicitudes.js — Reglas puras de las solicitudes (sin base de datos ni React).
 *
 * Se usa desde App.js, las pantallas y los servicios de base de datos para que
 * todos hablen de los mismos estados y calculen igual.
 */

// Estados posibles de una solicitud
export const ESTADOS = {
  PENDIENTE: 'Pendiente',
  EN_PREPARACION: 'En preparación',
  LISTA: 'Lista para retirar',
  ENTREGADA: 'Entregada',
  CANCELADA: 'Cancelada',
};

// Único paso permitido desde cada estado (sin saltos ni retrocesos)
export const SIGUIENTE_ESTADO = {
  [ESTADOS.PENDIENTE]: ESTADOS.EN_PREPARACION,
  [ESTADOS.EN_PREPARACION]: ESTADOS.LISTA,
  [ESTADOS.LISTA]: ESTADOS.ENTREGADA,
};

// Estados "activos": todavía ocupan su código de retiro y pueden cancelarse
export const ESTADOS_ACTIVOS = [ESTADOS.PENDIENTE, ESTADOS.EN_PREPARACION, ESTADOS.LISTA];

/**
 * Compara los productos guardados con los nuevos y devuelve el cambio por producto.
 * viejos y nuevos son listas de { productoId, cantidad }.
 * Resultado: { [productoId]: nuevo - viejo } sin incluir los que no cambian.
 * Positivo = hay que descontar más stock; negativo = hay que devolver stock.
 */
export const calcularDiferencias = (viejos, nuevos) => {
  const diferencias = {};
  nuevos.forEach((i) => {
    diferencias[i.productoId] = (diferencias[i.productoId] || 0) + i.cantidad;
  });
  viejos.forEach((i) => {
    diferencias[i.productoId] = (diferencias[i.productoId] || 0) - i.cantidad;
  });
  Object.keys(diferencias).forEach((id) => {
    if (diferencias[id] === 0) delete diferencias[id];
  });
  return diferencias;
};

// Total en dinero de una solicitud (suma precio x cantidad de cada producto)
export const totalSolicitud = (solicitud) =>
  solicitud.items.reduce((suma, i) => suma + i.precio * i.cantidad, 0);

// Código de retiro de 4 dígitos, con ceros a la izquierda ('0000'-'9999')
export const generarCodigo = () => String(Math.floor(Math.random() * 10000)).padStart(4, '0');

// Tono de la Etiqueta según el estado (lo que requiere atención va en negro)
export const TONO_ESTADO = {
  [ESTADOS.PENDIENTE]: 'fuerte',
  [ESTADOS.EN_PREPARACION]: 'aviso',
  [ESTADOS.LISTA]: 'exito',
  [ESTADOS.ENTREGADA]: 'neutro',
  [ESTADOS.CANCELADA]: 'peligro',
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
