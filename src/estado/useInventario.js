/**
 * useInventario — Alta, edición y baja de productos, y ajuste de stock.
 *
 * A diferencia de useEscritura no bloquea los botones: se puede tocar "+" varias
 * veces seguidas. Los cambios se envían en fila, de a uno: así llegan en el orden
 * en que se tocaron y cada aviso de error corresponde a su toque.
 *
 * - sumarStock / restarStock / ajustarStock: promesa con true si el servidor guardó.
 *   El error sale en el aviso de arriba.
 * - agregarProducto / editarProducto / eliminarProducto: promesa con
 *   { ok, error, codigo, campo, producto, errorFoto }. No muestran avisos: el formulario
 *   pone el error al lado del campo y conserva lo escrito.
 */
import { useRef } from 'react';

import { mensajeDeError, mensajeDeEscritura } from '../services/errores';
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

  // Después de guardar: si no se pudo releer, se avisa, pero el cambio cuenta como hecho
  const releer = async () => {
    try {
      await recargar();
    } catch (e) {
      mostrar(avisoSinActualizar('Cambio guardado', e));
    }
  };

  const guardarStock = async (accion) => {
    try {
      await enFila(accion);
    } catch (e) {
      if (!montado.current) return false;
      mostrar(mensajeDeEscritura(e));
      recargar().catch(() => {}); // Muestra el stock real aunque la acción falló
      return false;
    }
    if (!montado.current) return false;
    await releer();
    return true;
  };

  const guardarProducto = async (accion) => {
    let valor;
    try {
      valor = await enFila(accion);
    } catch (e) {
      if (!montado.current) return { ok: false, error: '' };
      recargar().catch(() => {}); // El rechazo puede venir de una lista desactualizada
      // campo: el que rechazó el servidor (VALIDACION), para mostrar el error a su lado
      return { ok: false, error: mensajeDeEscritura(e), codigo: e.codigo, campo: e.detalles?.[0]?.campo ?? null };
    }
    if (!montado.current) return { ok: false, error: '' };
    await releer();
    const { producto = null, errorFoto = null } = valor || {};
    return { ok: true, error: '', producto, errorFoto: errorFoto ? mensajeDeError(errorFoto) : '' };
  };

  // datos: { nombre, precio, stock, codigoBarras, fechaVencimiento, stockMinimo, imagen (URI local o null), ubicacion }
  const agregarProducto = (datos) => guardarProducto(() => tienda.agregarProducto(datos));

  // cambios: solo los campos que cambiaron
  const editarProducto = (id, cambios) => guardarProducto(() => tienda.editarProducto(id, cambios));

  const eliminarProducto = (id) => guardarProducto(() => tienda.eliminarProducto(id));

  const sumarStock = useFuncionEstable((producto) => guardarStock(() => tienda.cambiarStock(producto.id, 1)));

  // Resta 1 unidad (producto roto o vencido). Con stock 0 el servidor responde STOCK_INSUFICIENTE.
  const restarStock = useFuncionEstable((producto) => guardarStock(() => tienda.cambiarStock(producto.id, -1)));

  // Reemplaza el stock por el resultado de un conteo físico
  const ajustarStock = (productoId, nuevoStock) => guardarStock(() => tienda.fijarStock(productoId, nuevoStock));

  return { agregarProducto, editarProducto, eliminarProducto, sumarStock, restarStock, ajustarStock };
}
