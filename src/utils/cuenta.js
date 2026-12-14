/**
 * cuenta.js — Reglas y textos de la cuenta del cliente (deuda, movimientos,
 * comprobantes) y validaciones de los formularios de la versión 2.
 *
 * Son funciones puras: no usan red ni React. El servidor vuelve a validar
 * todo; estas funciones solo dan mensajes rápidos en pantalla.
 *
 * Las validaciones devuelven { valor, error }: error = '' si todo está bien.
 */

// Estados de un comprobante (el servidor usa minúsculas con guion bajo)
export const ESTADOS_PAGO = {
  POR_APROBAR: 'por_aprobar',
  APROBADO: 'aprobado',
  RECHAZADO: 'rechazado',
};

// Texto y tono de la Etiqueta para cada estado de comprobante
export const TEXTO_ESTADO_PAGO = {
  [ESTADOS_PAGO.POR_APROBAR]: 'Por aprobar',
  [ESTADOS_PAGO.APROBADO]: 'Aprobado',
  [ESTADOS_PAGO.RECHAZADO]: 'Rechazado',
};

export const TONO_ESTADO_PAGO = {
  [ESTADOS_PAGO.POR_APROBAR]: 'fuerte',
  [ESTADOS_PAGO.APROBADO]: 'exito',
  [ESTADOS_PAGO.RECHAZADO]: 'peligro',
};

// Texto de cada tipo de movimiento del libro de la cuenta
export const TEXTO_TIPO_MOVIMIENTO = { cargo: 'Cargo', pago: 'Pago', ajuste: 'Ajuste' };

// De dónde salió el movimiento
export const TEXTO_ORIGEN = {
  reserva: 'Solicitud entregada',
  entrega: 'Pago al retirar',
  manual: 'Anotado por la tienda',
  comprobante: 'Comprobante aprobado',
};

// Límites que también aplica el servidor
const MONTO_MAXIMO = 9999999999;
export const MINIMO_TEXTO_OBLIGATORIO = 3; // descripción del ajuste y motivo de rechazo

const redondear2 = (n) => Math.round(n * 100) / 100;

/**
 * Convierte el texto de un input a número (acepta coma o punto).
 * Devuelve NaN si no es un número válido.
 */
export function leerMonto(texto) {
  const limpio = String(texto ?? '').trim().replace(',', '.');
  if (!limpio || !/^[-+]?\d*\.?\d+$/.test(limpio)) return NaN;
  return Number(limpio);
}

// Monto positivo (cargo, comprobante, límite > 0)
export function validarMonto(texto) {
  const valor = leerMonto(texto);
  if (!String(texto ?? '').trim()) return { valor: null, error: 'Escribe el monto' };
  if (Number.isNaN(valor)) return { valor: null, error: 'Escribe un número válido' };
  if (valor <= 0) return { valor: null, error: 'El monto debe ser mayor a 0' };
  if (valor > MONTO_MAXIMO) return { valor: null, error: 'El monto es demasiado grande' };
  return { valor: redondear2(valor), error: '' };
}

/**
 * Monto pagado en una entrega "Parcial": mayor que 0 y menor que el total
 * (si fuera igual al total, sería efectivo o transferencia).
 */
export function validarMontoPagado(texto, total) {
  const { valor, error } = validarMonto(texto);
  if (error) return { valor: null, error };
  if (valor >= total) return { valor: null, error: 'En un pago parcial el monto debe ser menor que el total' };
  return { valor, error: '' };
}

/**
 * Ajuste de la cuenta: monto con signo distinto de 0 (+ sube la deuda,
 * − la baja) y descripción obligatoria.
 */
export function validarAjuste(textoMonto, descripcion) {
  const errores = { monto: '', descripcion: '' };
  const valor = leerMonto(textoMonto);
  if (!String(textoMonto ?? '').trim()) errores.monto = 'Escribe el monto (usa − para bajar la deuda)';
  else if (Number.isNaN(valor)) errores.monto = 'Escribe un número válido';
  else if (redondear2(valor) === 0) errores.monto = 'El ajuste no puede ser 0';
  else if (Math.abs(valor) > MONTO_MAXIMO) errores.monto = 'El monto es demasiado grande';
  if (String(descripcion ?? '').trim().length < MINIMO_TEXTO_OBLIGATORIO) {
    errores.descripcion = 'Explica el motivo del ajuste';
  }
  const hayError = Boolean(errores.monto || errores.descripcion);
  return { valor: hayError ? null : redondear2(valor), errores };
}

/**
 * Límite de crédito: vacío = volver al valor por defecto de la tienda (null);
 * si no, un número mayor o igual a 0.
 */
export function validarLimite(texto) {
  if (!String(texto ?? '').trim()) return { valor: null, error: '' };
  const valor = leerMonto(texto);
  if (Number.isNaN(valor) || valor < 0) return { valor: null, error: 'Escribe un número desde 0' };
  if (valor > MONTO_MAXIMO) return { valor: null, error: 'El límite es demasiado grande' };
  return { valor: redondear2(valor), error: '' };
}

// Cliente de mostrador: nombre (2+ letras) y teléfono de 7 a 15 dígitos
export function validarClienteMostrador({ nombre, telefono }) {
  const digitos = String(telefono ?? '').replace(/\D/g, '');
  return {
    nombre: String(nombre ?? '').trim().length < 2 ? 'Escribe el nombre' : '',
    telefono: digitos.length < 7 || digitos.length > 15 ? 'Entre 7 y 15 dígitos' : '',
  };
}

// Datos de "Crear cuenta": devuelve los errores de cada campo
export function validarRegistro({ nombre, correo, telefono, clave, confirmacion }) {
  const errores = { nombre: '', correo: '', telefono: '', clave: '', confirmacion: '' };
  const digitos = String(telefono ?? '').replace(/\D/g, '');
  if (String(nombre ?? '').trim().length < 2) errores.nombre = 'Escribe tu nombre';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(correo ?? '').trim())) errores.correo = 'Escribe un correo válido';
  if (digitos.length < 7 || digitos.length > 15) errores.telefono = 'Entre 7 y 15 dígitos';
  if (String(clave ?? '').length < 6) errores.clave = 'Mínimo 6 caracteres';
  if (clave !== confirmacion) errores.confirmacion = 'Las contraseñas no coinciden';
  return errores;
}

// Los mismos límites que el registro (el servidor vuelve a validar)
export const CLAVE_MINIMA = 6;
export const CLAVE_MAXIMA = 200;

/** Cambiar contraseña: { actual, nueva, confirmacion } -> errores de cada campo. */
export function validarCambioClave({ actual, nueva, confirmacion }) {
  const errores = { actual: '', nueva: '', confirmacion: '' };
  const textoNueva = String(nueva ?? '');
  if (!String(actual ?? '')) errores.actual = 'Escribe tu contraseña actual';
  if (textoNueva.length < CLAVE_MINIMA) errores.nueva = `Mínimo ${CLAVE_MINIMA} caracteres`;
  else if (textoNueva.length > CLAVE_MAXIMA) errores.nueva = `Máximo ${CLAVE_MAXIMA} caracteres`;
  else if (textoNueva === actual) errores.nueva = 'Debe ser distinta de la actual';
  if (!errores.nueva && confirmacion !== textoNueva) errores.confirmacion = 'Las contraseñas no coinciden';
  return errores;
}

// ¿Hay algún error en un objeto de errores por campo?
export const hayErrores = (errores) => Object.values(errores).some((texto) => texto);

/**
 * El servidor bloquea nuevas reservas cuando la deuda SUPERA el límite
 * (deuda igual al límite todavía permite reservar).
 */
export const reservasBloqueadas = (deuda, limiteCredito) => deuda > limiteCredito;

// Crédito que le queda al cliente antes de llegar al límite (mínimo 0)
export const creditoDisponible = (deuda, limiteCredito) => Math.max(0, redondear2(limiteCredito - deuda));

// Monto con signo para mostrar: "+$6.30" o "−$10.30" (efecto en la deuda)
export function formatearEfecto(efecto) {
  const signo = efecto < 0 ? '−' : '+';
  return `${signo}$${Math.abs(efecto).toFixed(2)}`;
}

// Comprobantes: los "Por aprobar" primero; dentro de cada grupo, el más nuevo primero
export function ordenarComprobantes(pagos) {
  return [...pagos].sort((a, b) => {
    const prioridadA = a.estado === ESTADOS_PAGO.POR_APROBAR ? 0 : 1;
    const prioridadB = b.estado === ESTADOS_PAGO.POR_APROBAR ? 0 : 1;
    if (prioridadA !== prioridadB) return prioridadA - prioridadB;
    return (b.creadoEn || 0) - (a.creadoEn || 0);
  });
}

// Busca clientes por nombre o teléfono (sin distinguir mayúsculas ni tildes; el teléfono por dígitos)
const comparable = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function filtrarClientes(clientes, busqueda) {
  const texto = comparable(busqueda);
  if (!texto) return clientes;
  const digitos = texto.replace(/\D/g, '');
  return clientes.filter(
    (c) => comparable(c.nombre).includes(texto) || (digitos && String(c.telefono || '').includes(digitos))
  );
}
