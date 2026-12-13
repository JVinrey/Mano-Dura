/**
 * useCarrito — Solicitud que el cliente está armando (o editando). Solo memoria:
 * no llama al servidor.
 *
 * Devuelve { carrito, nota, editandoId, error, items, unidades,
 *            disponibleDe, agregar, cambiarCantidad, quitar, vaciar,
 *            cargarSolicitud, revisar, setNota, setError }
 */
import { useState } from 'react';

import useFuncionEstable from './useFuncionEstable';

const aCarrito = (items) => Object.fromEntries(items.map((i) => [i.productoId, i.cantidad]));

export default function useCarrito({ productos, solicitudes }) {
  const [carrito, setCarrito] = useState({}); // { productoId: cantidad }
  const [nota, setNota] = useState('');
  const [editandoId, setEditandoId] = useState(null); // null = solicitud nueva
  const [error, setError] = useState('');

  const items = Object.keys(carrito).map((productoId) => ({ productoId, cantidad: carrito[productoId] }));
  const unidades = items.reduce((suma, i) => suma + i.cantidad, 0);

  // Unidades que se pueden pedir. Al editar, las que la solicitud ya tenía
  // apartadas cuentan como disponibles.
  const original = editandoId ? solicitudes.find((s) => s.id === editandoId) : null;
  const disponibleDe = (producto) => {
    const apartadas = original
      ? original.items.filter((i) => i.productoId === producto.id).reduce((suma, i) => suma + i.cantidad, 0)
      : 0;
    return producto.stock + apartadas;
  };

  // Suma 1 unidad, sin pasar de lo disponible
  const agregar = useFuncionEstable((producto) => {
    const enCarrito = carrito[producto.id] || 0;
    if (enCarrito >= disponibleDe(producto)) {
      setError(`No hay más unidades de ${producto.nombre}`);
      return;
    }
    setError('');
    setCarrito({ ...carrito, [producto.id]: enCarrito + 1 });
  });

  const quitar = (productoId) => {
    setCarrito(aCarrito(items.filter((i) => i.productoId !== productoId)));
    setError('');
  };

  // Con 0 o menos, el producto sale del carrito
  const cambiarCantidad = (productoId, cantidad) => {
    if (cantidad <= 0) {
      quitar(productoId);
      return;
    }
    const producto = productos.find((p) => p.id === productoId);
    if (producto && cantidad > disponibleDe(producto)) {
      setError(`Solo hay ${disponibleDe(producto)} unidades de ${producto.nombre}`);
      return;
    }
    setError('');
    setCarrito({ ...carrito, [productoId]: cantidad });
  };

  const vaciar = () => {
    setCarrito({});
    setNota('');
    setEditandoId(null);
    setError('');
  };

  // Pasa una solicitud guardada al carrito para modificarla
  const cargarSolicitud = (solicitud) => {
    setCarrito(aCarrito(solicitud.items));
    setNota(solicitud.nota || '');
    setEditandoId(solicitud.id);
    setError('');
  };

  const buscarProblema = () => {
    if (items.length === 0) return 'Agrega al menos un producto';
    // Un producto dado de baja no se ve en el carrito: si quedara ahí, la
    // persona no tendría cómo quitarlo y nunca podría enviar la solicitud.
    const vigentes = items.filter((i) => productos.some((p) => p.id === i.productoId));
    if (vigentes.length < items.length) {
      setCarrito(aCarrito(vigentes));
      return 'Quitamos un producto que ya no está disponible. Revisa y vuelve a enviar';
    }
    for (const i of items) {
      const producto = productos.find((p) => p.id === i.productoId);
      const disponible = disponibleDe(producto);
      if (i.cantidad > disponible) return `Solo hay ${disponible} unidades de ${producto.nombre}`;
    }
    return '';
  };

  // Revisa el carrito antes de enviarlo: true si se puede; si no, deja el motivo en "error"
  const revisar = () => {
    const problema = buscarProblema();
    if (problema) setError(problema);
    return !problema;
  };

  return {
    carrito,
    nota,
    editandoId,
    error,
    items,
    unidades,
    disponibleDe,
    agregar,
    cambiarCantidad,
    quitar,
    vaciar,
    cargarSolicitud,
    revisar,
    setNota,
    setError,
  };
}
