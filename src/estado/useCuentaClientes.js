/**
 * useCuentaClientes — Escrituras de clientes, deuda y comprobantes.
 *
 * Cada función devuelve una promesa con '' si se guardó, o el texto del error
 * (el formulario lo muestra junto a sus campos).
 *
 * clienteId: cliente abierto por el administrador (el cliente no lo necesita).
 */
import * as tienda from '../services/tienda';

export default function useCuentaClientes({ escribir, clienteId = null }) {
  const guardar = async (accion, exito) => (await escribir(accion, { exito })).error;

  return {
    // ---- Cliente ----
    // Queda Por aprobar: la deuda no cambia todavía
    subirComprobante: ({ imagen, monto, nota }) =>
      guardar(() => tienda.subirComprobante({ imagen, monto, nota }), 'Comprobante enviado. Queda por aprobar'),

    // ---- Administrador ----
    registrarCliente: ({ nombre, telefono }) =>
      guardar(() => tienda.registrarCliente({ nombre, telefono }), `Cliente registrado: ${nombre}`),
    // null = volver al límite por defecto de la tienda
    cambiarLimite: (limite) =>
      guardar(() => tienda.cambiarLimiteCredito(clienteId, limite), 'Límite de crédito actualizado'),
    // Venta fiada en mostrador
    anotarCargo: ({ monto, descripcion }) =>
      guardar(() => tienda.anotarCargo(clienteId, { monto, descripcion }), 'Cargo anotado'),
    // Corrección con signo
    registrarAjuste: ({ monto, descripcion }) =>
      guardar(() => tienda.registrarAjuste(clienteId, { monto, descripcion }), 'Ajuste registrado'),
    aprobarComprobante: (comprobante) => guardar(() => tienda.aprobarPago(comprobante.id), 'Comprobante aprobado'),
    rechazarComprobante: (comprobante, motivo) =>
      guardar(() => tienda.rechazarPago(comprobante.id, motivo), 'Comprobante rechazado'),
  };
}
