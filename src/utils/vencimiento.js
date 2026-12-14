/**
 * vencimiento.js — Fechas de vencimiento de los productos.
 *
 * El servidor guarda la fecha como texto "AAAA-MM-DD" (sin hora). La app la
 * muestra como "DD/MM/AAAA" y cuenta los días contra la fecha del CALENDARIO
 * del celular, no contra la hora UTC: new Date('2026-12-13') sería la medianoche
 * UTC, que en Ecuador todavía es el día 12. Por eso aquí nunca se usa Date.parse
 * con estas fechas: se arman con año, mes y día.
 *
 * Los días se calculan en el celular (y no se toma diasParaVencer del servidor)
 * porque la copia sin conexión puede tener días: el número del servidor quedaría viejo.
 *
 * Son funciones puras: "ahora" se puede pasar para probarlas.
 */

// Con esta cantidad de días (o menos) un producto está "por vencer". Igual que
// DIAS_AVISO_VENCIMIENTO del servidor (por defecto 7).
export const DIAS_AVISO_VENCIMIENTO = 7;

const MS_DIA = 24 * 60 * 60 * 1000;
const ANIO_MINIMO = 2000;
const ANIO_MAXIMO = 2100;
const dos = (n) => String(n).padStart(2, '0');

// Partes de "AAAA-MM-DD", o null si el texto no es una fecha real (31/02, por ejemplo)
function partesDeFecha(fecha) {
  const coincide = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fecha ?? ''));
  if (!coincide) return null;
  const [anio, mes, dia] = coincide.slice(1).map(Number);
  const prueba = new Date(Date.UTC(anio, mes - 1, dia));
  if (prueba.getUTCFullYear() !== anio || prueba.getUTCMonth() !== mes - 1 || prueba.getUTCDate() !== dia) return null;
  return { anio, mes, dia };
}

/** ¿Es un texto "AAAA-MM-DD" con una fecha que existe? */
export const esFechaValida = (fecha) => partesDeFecha(fecha) !== null;

/** Fecha del calendario del celular: Date -> "AAAA-MM-DD". */
export const fechaLocal = (ahora = new Date()) =>
  `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;

/** "2026-12-13" -> "13/12/2026" ('' si no hay fecha válida). */
export function formatearFecha(fecha) {
  const partes = partesDeFecha(fecha);
  return partes ? `${dos(partes.dia)}/${dos(partes.mes)}/${partes.anio}` : '';
}

/**
 * Días desde hoy hasta la fecha: 0 = hoy, 1 = mañana, negativo = ya pasó.
 * null si no hay fecha (o no es válida).
 */
export function diasHasta(fecha, ahora = new Date()) {
  const partes = partesDeFecha(fecha);
  if (!partes) return null;
  // Las dos fechas a medianoche UTC: así no cuentan las horas ni el cambio de horario
  const destino = Date.UTC(partes.anio, partes.mes - 1, partes.dia);
  const hoy = Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  return Math.round((destino - hoy) / MS_DIA);
}

/**
 * Texto y tono de la etiqueta de vencimiento, o null si el producto no tiene fecha.
 * - ya pasó -> "Vencido" (peligro)
 * - hoy -> "Vence hoy" (peligro)
 * - 1 a DIAS_AVISO -> "Vence mañana" / "Vence en N días" (aviso)
 * - más adelante -> "Vence el DD/MM/AAAA" (neutro)
 */
export function describirVencimiento(fecha, ahora = new Date()) {
  const dias = diasHasta(fecha, ahora);
  if (dias === null) return null;
  if (dias < 0) return { dias, texto: 'Vencido', tono: 'peligro' };
  if (dias === 0) return { dias, texto: 'Vence hoy', tono: 'peligro' };
  if (dias === 1) return { dias, texto: 'Vence mañana', tono: 'aviso' };
  if (dias <= DIAS_AVISO_VENCIMIENTO) return { dias, texto: `Vence en ${dias} días`, tono: 'aviso' };
  return { dias, texto: `Vence el ${formatearFecha(fecha)}`, tono: 'neutro' };
}

/**
 * ¿Hay que atenderlo? Con stock, vence dentro del aviso o ya venció. Es la misma
 * regla del aviso diario del servidor: sin stock no hay nada que retirar.
 */
export function estaPorVencer(producto, ahora = new Date()) {
  if (!(producto?.stock > 0)) return false;
  const dias = diasHasta(producto.fechaVencimiento, ahora);
  return dias !== null && dias <= DIAS_AVISO_VENCIMIENTO;
}

/** Los productos por vencer, el más urgente primero. */
export function productosPorVencer(productos, ahora = new Date()) {
  return productos
    .filter((p) => estaPorVencer(p, ahora))
    .sort((a, b) => diasHasta(a.fechaVencimiento, ahora) - diasHasta(b.fechaVencimiento, ahora));
}

/**
 * Lo que se escribe en el campo -> "DD/MM/AAAA" mientras se escribe: agrega las
 * barras solas. Si la persona está borrando (el texto se acorta) se respeta lo que
 * dejó; si no, no podría borrar una barra.
 */
export function formatearMientrasEscribe(texto, anterior = '') {
  if (texto.length < anterior.length) return texto;
  const digitos = texto.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos.length === 2 ? `${digitos}/` : digitos;
  if (digitos.length <= 4) {
    return `${digitos.slice(0, 2)}/${digitos.slice(2)}${digitos.length === 4 ? '/' : ''}`;
  }
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

/**
 * Texto del campo -> { fecha: "AAAA-MM-DD" | null, error }.
 * Vacío = sin fecha (no es un error). Una fecha pasada se acepta: el servidor
 * también la acepta y sirve para registrar lo que ya venció.
 */
export function leerFecha(texto) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return { fecha: null, error: '' };
  const coincide = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(limpio);
  if (!coincide) return { fecha: null, error: 'Escribe la fecha como DD/MM/AAAA' };
  const [dia, mes, anio] = coincide.slice(1).map(Number);
  if (anio < ANIO_MINIMO || anio > ANIO_MAXIMO) {
    return { fecha: null, error: `El año va de ${ANIO_MINIMO} a ${ANIO_MAXIMO}` };
  }
  const fecha = `${anio}-${dos(mes)}-${dos(dia)}`;
  if (!esFechaValida(fecha)) return { fecha: null, error: 'Esa fecha no existe' };
  return { fecha, error: '' };
}

/** "AAAA-MM-DD" -> Date a mediodía local, para abrir el calendario en ese día. */
export function fechaParaCalendario(fecha, ahora = new Date()) {
  const partes = partesDeFecha(fecha);
  if (!partes) return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 12);
  return new Date(partes.anio, partes.mes - 1, partes.dia, 12);
}
