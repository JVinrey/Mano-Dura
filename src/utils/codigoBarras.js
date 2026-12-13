/**
 * codigoBarras.js — Validar códigos de barras y guardarlos siempre de la misma forma.
 *
 * Un mismo producto puede leerse con distinta cantidad de dígitos: un UPC-A de 12 es
 * el mismo EAN-13 con un 0 delante (iOS ya lo entrega así; Android no) y un UPC-E es
 * la versión corta de un UPC-A. Si se guardaran tal cual, el producto quedaría con dos
 * códigos. Por eso todo se lleva a EAN-13, salvo EAN-8 y GTIN-14, que son códigos propios.
 */

// Formatos que busca la cámara (nombres de expo-camera)
export const FORMATOS_PRODUCTO = ['ean13', 'ean8', 'upc_a', 'upc_e'];

/**
 * Último dígito de un código GTIN: desde la derecha, los demás se multiplican por
 * 3, 1, 3, 1…; lo que falta para la siguiente decena es el verificador.
 */
export function digitoVerificador(sinVerificador) {
  const suma = [...sinVerificador].reverse().reduce((total, d, i) => total + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
  return String((10 - (suma % 10)) % 10);
}

const verificadorCorrecto = (codigo) => digitoVerificador(codigo.slice(0, -1)) === codigo.slice(-1);

// UPC-E (8 dígitos: sistema, 6 de datos y verificador) -> UPC-A de 12
function expandirUpcE(codigo) {
  const sistema = codigo[0];
  const d = codigo.slice(1, 7);
  const verificador = codigo[7];
  let datos;
  if ('012'.includes(d[5])) datos = `${d.slice(0, 2)}${d[5]}0000${d.slice(2, 5)}`;
  else if (d[5] === '3') datos = `${d.slice(0, 3)}00000${d.slice(3, 5)}`;
  else if (d[5] === '4') datos = `${d.slice(0, 4)}00000${d[4]}`;
  else datos = `${d.slice(0, 5)}0000${d[5]}`;
  return `${sistema}${datos}${verificador}`;
}

const ERROR_LARGO = 'Debe tener 8, 12, 13 o 14 dígitos';
const ERROR_DIGITO = 'El código no es válido: revisa los números';

/**
 * Devuelve { codigo, error }. Acepta espacios y guiones al escribirlo.
 *
 * Ocho dígitos que empiezan con 0 pueden ser UPC-E o EAN-8: en comercio son UPC-E (los
 * EAN-8 con 0 se reservan para uso interno), así que se prueba primero como UPC-E. No
 * se usa el formato que informa la cámara para que escanear y escribir den lo mismo.
 */
export function normalizarCodigo(texto) {
  const limpio = String(texto ?? '').replace(/[\s-]/g, '');
  if (!limpio) return { codigo: '', error: 'Escribe el código de barras' };
  if (!/^\d+$/.test(limpio)) return { codigo: '', error: 'Solo lleva números' };

  if (limpio.length === 8) {
    if (limpio[0] === '0') {
      const upcA = expandirUpcE(limpio);
      if (verificadorCorrecto(upcA)) return { codigo: `0${upcA}`, error: '' };
    }
    return verificadorCorrecto(limpio) ? { codigo: limpio, error: '' } : { codigo: '', error: ERROR_DIGITO };
  }
  if (![12, 13, 14].includes(limpio.length)) return { codigo: '', error: ERROR_LARGO };
  if (!verificadorCorrecto(limpio)) return { codigo: '', error: ERROR_DIGITO };
  if (limpio.length === 12) return { codigo: `0${limpio}`, error: '' };
  if (limpio.length === 14 && limpio[0] === '0') return { codigo: limpio.slice(1), error: '' };
  return { codigo: limpio, error: '' };
}

/**
 * ¿Es un código que cada tienda arma para sí (productos pesados, etiquetas propias)?
 * GS1 reserva los prefijos 02, 04 y 20-29. Fuera de la tienda no significan nada: en un
 * catálogo mundial el mismo número puede ser otro producto.
 */
export function esCodigoInterno(codigo) {
  if (codigo.length === 8) return codigo[0] === '0' || codigo[0] === '2';
  return codigo.length === 13 && /^(02|04|2)/.test(codigo);
}

/** Producto que ya tiene ese código, aunque se haya guardado sin normalizar. */
export function buscarPorCodigo(productos, codigo) {
  return productos.find((p) => {
    if (!p.codigoBarras) return false;
    return p.codigoBarras === codigo || normalizarCodigo(p.codigoBarras).codigo === codigo;
  });
}
