/**
 * generarSolicitudesPrueba — Arreglo fijo de solicitudes ficticias.
 *
 * Sirve para comparar ScrollView y FlatList. No se escribe en SQLite
 * ni se mezcla con las solicitudes reales de la tienda.
 */
export function generarSolicitudesPrueba(cantidad = 100) {
  const total = Number.isInteger(cantidad) && cantidad > 0 ? cantidad : 0;
  const clientes = ['Ana', 'Luis'];
  return Array.from({ length: total }, (_, indice) => {
    const numero = indice + 1;
    return {
      id: `prueba-${numero}`,
      cliente: clientes[indice % clientes.length],
      codigo: String(numero).padStart(4, '0'),
      estado: 'Pendiente',
      total: Number((1.2 + (indice % 8) * 0.35).toFixed(2)),
    };
  });
}
