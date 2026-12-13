/**
 * useSolicitudesCliente — Enviar, editar y cancelar las solicitudes propias.
 *
 * Recibe el usuario, el carrito (useCarrito), escribir (useEscritura), mostrar
 * (useMensaje) e ir(pantalla) para abrir "Mis solicitudes" o el carrito.
 */
import { notificarSolicitudRegistrada } from '../services/notificaciones';
import * as tienda from '../services/tienda';
import { ESTADOS } from '../utils/solicitudes';
import useFuncionEstable from './useFuncionEstable';

// Estados en los que el cliente todavía puede cancelar
const CANCELABLES = [ESTADOS.PENDIENTE, ESTADOS.EN_PREPARACION];

export default function useSolicitudesCliente({ usuario, carrito, escribir, mostrar, ir }) {
  // Guarda el carrito (nuevo o editado). Devuelve lo que respondió el servidor, o null si falló.
  const guardarCarrito = async (accion, exito) => {
    if (!carrito.revisar()) return null;
    const datos = { items: carrito.items, nota: carrito.nota.trim() };
    const { ok, valor, error, ocupado } = await escribir(() => accion(datos), { exito, alGuardar: carrito.vaciar });
    if (ok) {
      ir('misSolicitudes');
      return valor ?? {};
    }
    if (error && !ocupado) carrito.setError(error);
    return null;
  };

  // La notificación local va SOLO después de guardar con éxito
  const enviar = async () => {
    const creada = await guardarCarrito(
      (datos) => tienda.crearSolicitud(datos),
      ({ codigo }) => `Solicitud registrada. Código ${codigo}`
    );
    if (creada) notificarSolicitudRegistrada(creada.codigo);
  };

  const guardarEdicion = () =>
    guardarCarrito((datos) => tienda.editarSolicitud({ id: carrito.editandoId, ...datos }), 'Cambios guardados');

  const iniciarEdicion = useFuncionEstable((solicitud) => {
    if (solicitud.cliente !== usuario.clienteId || solicitud.estado !== ESTADOS.PENDIENTE) return;
    carrito.cargarSolicitud(solicitud);
    ir('carrito');
  });

  const cancelarEdicion = () => {
    carrito.vaciar();
    ir('misSolicitudes');
  };

  // La pantalla pide confirmación antes. El servidor devuelve el stock.
  const cancelar = useFuncionEstable(async (solicitud) => {
    if (solicitud.cliente !== usuario.clienteId || !CANCELABLES.includes(solicitud.estado)) return;
    const { error, ocupado } = await escribir(() => tienda.cancelarSolicitud(solicitud.id), {
      exito: 'Solicitud cancelada',
      alGuardar: () => {
        if (carrito.editandoId === solicitud.id) carrito.vaciar();
      },
    });
    if (error && !ocupado) mostrar(error);
  });

  return { enviar, guardarEdicion, iniciarEdicion, cancelarEdicion, cancelar };
}
