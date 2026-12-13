/**
 * listas.js — Ayuda para listas que se vuelven a leer completas del servidor.
 */

/**
 * Cada lectura trae objetos nuevos aunque digan lo mismo. Esta función conserva
 * el objeto anterior de los elementos que no cambiaron (comparados por contenido)
 * y, si no cambió nada, la misma lista. Así React.memo puede saltarse esas filas.
 */
export function mantenerIguales(anterior, nueva) {
  const previos = new Map(anterior.map((elemento) => [elemento.id, elemento]));
  let sinCambios = anterior.length === nueva.length;
  const resultado = nueva.map((elemento, indice) => {
    const previo = previos.get(elemento.id);
    const elegido = previo && JSON.stringify(previo) === JSON.stringify(elemento) ? previo : elemento;
    if (elegido !== anterior[indice]) sinCambios = false;
    return elegido;
  });
  return sinCambios ? anterior : resultado;
}
