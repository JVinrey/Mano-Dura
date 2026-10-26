/**
 * stock.js — Reglas para mostrar el estado del stock de un producto.
 *
 * Se usa en Catálogo e Inventario para que ambas pantallas digan lo mismo.
 */
import { STOCK_BAJO } from '../theme';

// ¿El producto está por agotarse? (tiene stock, pero poco)
export const esStockBajo = (stock) => stock > 0 && stock <= STOCK_BAJO;

/**
 * Devuelve el texto y el tono de etiqueta para un stock dado.
 * - 0 → "Agotado" (peligro)
 * - 1..STOCK_BAJO → "Quedan N" (aviso)
 * - más → "N disponibles" (sin etiqueta: tono null)
 */
export const describirStock = (stock) => {
  if (stock === 0) return { texto: 'Agotado', tono: 'peligro' };
  if (esStockBajo(stock)) return { texto: `Quedan ${stock}`, tono: 'aviso' };
  return { texto: `${stock} disponibles`, tono: null };
};
