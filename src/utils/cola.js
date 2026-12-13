/**
 * cola.js — Textos y cuentas de las solicitudes por enviar (funciones puras).
 */
import { formatearPrecio } from '../theme';
import { ESTADOS_ACTIVOS, totalSolicitud } from './solicitudes';

// ¿La solicitud que devolvió el servidor sigue en curso? (sin estado: recién creada)
export const sigueActiva = ({ estado }) => !estado || ESTADOS_ACTIVOS.includes(estado);

/**
 * Aviso al confirmar un envío. Si la tienda ya la tenía de un intento anterior,
 * la devuelve en su estado actual: puede estar Vencida o Cancelada.
 */
export function textoEnviada(solicitud, entrada) {
  if (!sigueActiva(solicitud)) {
    return `La tienda ya tenía tu solicitud ${solicitud.codigo}, pero está ${solicitud.estado}`;
  }
  const cambioElTotal = solicitud.total != null && Math.abs(solicitud.total - totalSolicitud(entrada)) >= 0.005;
  const total = cambioElTotal ? `. El total cambió a ${formatearPrecio(solicitud.total)}` : '';
  return `Solicitud registrada. Código ${solicitud.codigo}${total}`;
}

/** Aviso de una sincronización que no se pidió desde el carrito. */
export function textoResumen({ enviadas, rechazadas }) {
  const partes = [];
  if (enviadas.length === 1) partes.push(textoEnviada(enviadas[0], enviadas[0].entrada));
  if (enviadas.length > 1) partes.push(`Se enviaron ${enviadas.length} solicitudes`);
  if (rechazadas.length === 1) partes.push('La tienda no aceptó una solicitud: mira el motivo en Mis solicitudes');
  if (rechazadas.length > 1) {
    partes.push(`La tienda no aceptó ${rechazadas.length} solicitudes: mira los motivos en Mis solicitudes`);
  }
  return partes.join('. ');
}

// "2 × Arroz, 1 × Leche"
export const resumenItems = (items) => items.map((i) => `${i.cantidad} × ${i.nombre}`).join(', ');
