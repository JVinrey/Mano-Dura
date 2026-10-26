/**
 * productos.js — Datos iniciales de prueba.
 *
 * No hay base de datos: App.js usa esta lista como valor inicial del estado
 * "productos". Al reiniciar la app, los datos vuelven a estos valores.
 *
 * Cada producto tiene:
 * - id: identificador único (texto)
 * - nombre: nombre visible del producto
 * - precio: precio en dólares
 * - stock: unidades disponibles
 */
export const PRODUCTOS_INICIALES = [
  { id: '1', nombre: 'Agua mineral 1L', precio: 1.2, stock: 10 },
  { id: '2', nombre: 'Gaseosa cola 2L', precio: 2.5, stock: 6 },
  { id: '3', nombre: 'Papas fritas', precio: 1.75, stock: 4 },
  { id: '4', nombre: 'Galletas de chocolate', precio: 1.1, stock: 8 },
  { id: '5', nombre: 'Arroz 1kg', precio: 1.6, stock: 5 },
];
