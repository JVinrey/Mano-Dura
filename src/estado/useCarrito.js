/**
 * useCarrito — Solicitud que el cliente está armando (o editando). No llama al servidor.
 *
 * Lo que se arma se guarda como borrador de la cuenta en el celular: sigue ahí al
 * volver a abrir la app. Una edición no se guarda: la solicitud original ya está
 * en el servidor.
 *
 * Parámetros:
 * - usuarioId: dueño del borrador
 * - productos, solicitudes
 * - porEnviar: { productoId: unidades } que ya están en solicitudes por enviar
 * - bloqueado: true mientras se guarda. Cambiar el carrito a mitad de un envío
 *   haría creer que el cambio también se envió.
 *
 * Devuelve { carrito, nota, editandoId, error, items, unidades,
 *            disponibleDe, agregar, cambiarCantidad, quitar, vaciar,
 *            cargarSolicitud, cargarBorrador, revisar, setNota, setError }
 */
import { useEffect, useState } from 'react';

import { guardarBorrador, leerBorrador } from '../services/baseDatos';
import useFuncionEstable from './useFuncionEstable';
import useMontado from './useMontado';

const aCarrito = (items) => Object.fromEntries(items.map((i) => [i.productoId, i.cantidad]));

const ESPERA = 'Espera a que termine la operación en curso';

export default function useCarrito({ usuarioId, productos, solicitudes, porEnviar = {}, bloqueado = false }) {
  const [carrito, setCarrito] = useState({}); // { productoId: cantidad }
  const [nota, setNota] = useState('');
  const [editandoId, setEditandoId] = useState(null); // null = solicitud nueva
  const [error, setError] = useState('');
  const [borradorLeido, setBorradorLeido] = useState(false);
  const montado = useMontado();

  // Recupera el borrador. Si la persona fue más rápida y ya agregó algo, vale lo suyo.
  useEffect(() => {
    leerBorrador(usuarioId)
      .catch(() => null)
      .then((borrador) => {
        if (!montado.current) return;
        if (borrador) {
          setCarrito((actual) => (Object.keys(actual).length > 0 ? actual : borrador.carrito));
          setNota((actual) => actual || borrador.nota || '');
        }
        setBorradorLeido(true);
      });
  }, [usuarioId, montado]);

  useEffect(() => {
    if (!borradorLeido || editandoId) return; // antes de leerlo, guardar lo borraría
    const vacio = Object.keys(carrito).length === 0 && !nota;
    guardarBorrador(usuarioId, vacio ? null : { carrito, nota }).catch((e) =>
      console.log('No se pudo guardar el borrador:', e)
    );
  }, [usuarioId, borradorLeido, editandoId, carrito, nota]);

  const items = Object.keys(carrito).map((productoId) => ({ productoId, cantidad: carrito[productoId] }));
  const unidades = items.reduce((suma, i) => suma + i.cantidad, 0);

  // Unidades que se pueden pedir. Al editar, las que la solicitud ya tenía
  // apartadas cuentan como disponibles. Las que esperan en la cola se restan: el
  // stock que se ve es el del servidor, pero esas unidades ya están pedidas.
  const original = editandoId ? solicitudes.find((s) => s.id === editandoId) : null;
  const disponibleDe = (producto) => {
    const apartadas = original
      ? original.items.filter((i) => i.productoId === producto.id).reduce((suma, i) => suma + i.cantidad, 0)
      : 0;
    return Math.max(0, producto.stock + apartadas - (porEnviar[producto.id] || 0));
  };

  const sinUnidades = (producto) => {
    const enCola = porEnviar[producto.id];
    if (enCola) return `No alcanza ${producto.nombre}: ya pediste ${enCola} en una solicitud por enviar`;
    const disponible = disponibleDe(producto);
    return disponible > 0
      ? `Solo hay ${disponible} unidades de ${producto.nombre}`
      : `Ya no quedan unidades de ${producto.nombre}`;
  };

  // Suma 1 unidad, sin pasar de lo disponible
  const agregar = useFuncionEstable((producto) => {
    if (bloqueado) {
      setError(ESPERA);
      return;
    }
    const enCarrito = carrito[producto.id] || 0;
    if (enCarrito >= disponibleDe(producto)) {
      setError(`No hay más unidades de ${producto.nombre}`);
      return;
    }
    setError('');
    setCarrito({ ...carrito, [producto.id]: enCarrito + 1 });
  });

  const quitar = (productoId) => {
    if (bloqueado) return;
    setCarrito(aCarrito(items.filter((i) => i.productoId !== productoId)));
    setError('');
  };

  // Con 0 o menos, el producto sale del carrito
  const cambiarCantidad = (productoId, cantidad) => {
    if (bloqueado) return;
    if (cantidad <= 0) {
      quitar(productoId);
      return;
    }
    const producto = productos.find((p) => p.id === productoId);
    if (producto && cantidad > disponibleDe(producto)) {
      setError(sinUnidades(producto));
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

  // Pone en el carrito un borrador ({ carrito, nota }) como solicitud nueva
  const cargarBorrador = (borrador) => {
    setCarrito(borrador.carrito);
    setNota(borrador.nota);
    setEditandoId(null);
    setError('');
  };

  const cambiarNota = (texto) => {
    if (!bloqueado) setNota(texto);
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
      if (i.cantidad > disponibleDe(producto)) return sinUnidades(producto);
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
    cargarBorrador,
    revisar,
    setNota: cambiarNota,
    setError,
  };
}
