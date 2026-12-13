/**
 * useInventario — Alta de productos y ajuste de stock.
 *
 * A diferencia de useEscritura no bloquea los botones: se puede tocar "+" varias
 * veces seguidas. Los cambios se envían en fila, de a uno, porque restar lee el
 * stock y después lo escribe: dos a la vez partirían del mismo número.
 *
 * Cada función devuelve una promesa con true si el servidor guardó el cambio.
 */
import { useRef } from 'react';

import { mensajeDeEscritura } from '../services/errores';
import * as tienda from '../services/tienda';
import { avisoSinActualizar } from './useEscritura';
import useFuncionEstable from './useFuncionEstable';
import useMontado from './useMontado';

export default function useInventario({ recargar, mostrar }) {
  const fila = useRef(Promise.resolve());
  const montado = useMontado();

  // Espera a los cambios anteriores. Si la sesión se cerró, ya no envía el suyo.
  const enFila = (accion) => {
    const turno = fila.current.then(() => {
      if (!montado.current) throw new Error('La sesión se cerró antes de guardar');
      return accion();
    });
    fila.current = turno.catch(() => {});
    return turno;
  };

  // Si accion devuelve un texto, se muestra como aviso (el cambio igual se guardó)
  const guardar = async (accion) => {
    let aviso;
    try {
      aviso = await enFila(accion);
    } catch (e) {
      if (!montado.current) return false;
      mostrar(mensajeDeEscritura(e));
      recargar().catch(() => {}); // Muestra el stock real aunque la acción falló
      return false;
    }
    if (!montado.current) return false;
    if (aviso) mostrar(aviso);
    try {
      await recargar();
    } catch (e) {
      mostrar(avisoSinActualizar(aviso || 'Cambio guardado', e));
    }
    return true;
  };

  // imagen: URI de la foto (o null). ubicacion: coordenadas del depósito (o null).
  const agregarProducto = (nombre, precio, stock, imagen, ubicacion) =>
    guardar(async () => {
      const { imagenSubida } = await tienda.agregarProducto({ nombre, precio, stock, imagen, ubicacion });
      return imagen && !imagenSubida ? 'Producto creado, pero no se pudo subir la foto' : '';
    });

  const sumarStock = useFuncionEstable((producto) => guardar(() => tienda.cambiarStock(producto.id, 1)));

  // Resta 1 unidad (producto roto o vencido). El stock nunca baja de 0.
  const restarStock = useFuncionEstable((producto) => guardar(() => tienda.cambiarStock(producto.id, -1)));

  // Reemplaza el stock por el resultado de un conteo físico
  const ajustarStock = (productoId, nuevoStock) => guardar(() => tienda.fijarStock(productoId, nuevoStock));

  return { agregarProducto, sumarStock, restarStock, ajustarStock };
}
