/**
 * validarSolicitud — Comprueba que un texto libre tenga al menos cinco
 * caracteres útiles (los espacios no cuentan).
 *
 * Es un auxiliar de práctica. Las solicitudes de la tienda no lo usan:
 * la nota del pedido es opcional y puede ser más corta.
 * @param {unknown} texto
 * @returns {boolean}
 */
export function validarSolicitud(texto) {
  if (typeof texto !== 'string') return false;
  const caracteresUtiles = texto.replace(/\s/g, '').length;
  return caracteresUtiles >= 5;
}
