/**
 * stock.js — Reglas para mostrar el estado del stock de un producto.
 *
 * Se usa en Catálogo, Inventario e Inicio para que todas las pantallas digan lo mismo.
 *
 * Cada producto puede tener su propio stock mínimo (stockMinimo). Si no lo tiene
 * (null, o una copia guardada antes de que existiera el campo) se usa STOCK_BAJO.
 */
import { STOCK_BAJO } from '../theme';

// Umbral del producto: el suyo si es un entero desde 0; si no, el de la tienda
export const umbralDeStock = (stockMinimo) =>
  Number.isInteger(stockMinimo) && stockMinimo >= 0 ? stockMinimo : STOCK_BAJO;

// ¿El producto está por agotarse? (tiene stock, pero no más que su mínimo)
export const esStockBajo = (stock, stockMinimo = null) => stock > 0 && stock <= umbralDeStock(stockMinimo);

// ¿Hay que reponerlo? (agotado o con stock bajo)
export const hayQueReponer = (producto) => producto.stock === 0 || esStockBajo(producto.stock, producto.stockMinimo);

/**
 * Devuelve el texto y el tono de etiqueta para un stock dado.
 * - 0 → "Agotado" (peligro)
 * - 1..mínimo → "Quedan N" (aviso)
 * - más → "N disponibles" (sin etiqueta: tono null)
 */
export const describirStock = (stock, stockMinimo = null) => {
  if (stock === 0) return { texto: 'Agotado', tono: 'peligro' };
  if (esStockBajo(stock, stockMinimo)) return { texto: `Quedan ${stock}`, tono: 'aviso' };
  return { texto: `${stock} disponibles`, tono: null };
};
