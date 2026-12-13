/**
 * useSolicitudesCliente — Enviar, editar y cancelar las solicitudes propias.
 *
 * Recibe el usuario, los productos, el carrito (useCarrito), la cola (useCola),
 * escribir (useEscritura), mostrar (useMensaje) e ir(pantalla) para abrir "Mis
 * solicitudes" o el carrito.
 *
 * Enviar pasa por la cola y funciona sin conexión. Editar y cancelar no: dependen
 * del estado que la solicitud tenga en la tienda en ese momento.
 */
import { notificarSolicitudRegistrada } from '../services/notificaciones';
import * as tienda from '../services/tienda';
import { sigueActiva, textoEnviada } from '../utils/cola';
import { ESTADOS } from '../utils/solicitudes';
import useFuncionEstable from './useFuncionEstable';

// Estados en los que el cliente todavía puede cancelar
const CANCELABLES = [ESTADOS.PENDIENTE, ESTADOS.EN_PREPARACION];

export default function useSolicitudesCliente({ usuario, productos, carrito, cola, escribir, mostrar, ir }) {
  // Guarda el carrito (nuevo o editado). Devuelve lo que respondió el servidor, o null si falló.
  const guardarCarrito = async (accion, opciones) => {
    if (!carrito.revisar()) return null;
    const datos = { items: carrito.items, nota: carrito.nota.trim() };
    const { ok, valor, error, ocupado } = await escribir(() => accion(datos), {
      ...opciones,
      // Juntos y antes de releer: si no, se ve el carrito vacío mientras el botón gira
      alGuardar: () => {
        carrito.vaciar();
        ir('misSolicitudes');
      },
    });
    if (ok) return valor ?? {};
    if (error && !ocupado) carrito.setError(error);
    return null;
  };

  // Nombre y precio son los que la persona está viendo: sirven para mostrar la
  // solicitud mientras espera. El servidor usa los suyos al recibirla.
  const conDatosDelProducto = (item) => {
    const { nombre, precio } = productos.find((p) => p.id === item.productoId);
    return { ...item, nombre, precio };
  };

  // La notificación local va SOLO después de que la tienda la confirmó
  const enviar = async () => {
    const resultado = await guardarCarrito(
      async ({ items, nota }) => {
        const respuesta = await cola.enviar({ items: items.map(conDatosDelProducto), nota });
        if (respuesta.tipo === 'rechazada') throw respuesta.error;
        return respuesta;
      },
      {
        exito: ({ tipo, solicitud, entrada }) =>
          tipo === 'enviada'
            ? textoEnviada(solicitud, entrada)
            : 'Solicitud guardada. Se enviará sola al volver la conexión',
        debeReleer: ({ tipo }) => tipo === 'enviada',
      }
    );
    if (resultado?.tipo === 'enviada' && sigueActiva(resultado.solicitud)) {
      notificarSolicitudRegistrada(resultado.solicitud.codigo);
    }
  };

  const guardarEdicion = () =>
    guardarCarrito((datos) => tienda.editarSolicitud({ id: carrito.editandoId, ...datos }), {
      exito: 'Cambios guardados',
    });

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

  // ---- Solicitudes por enviar ----

  // Para corregir una rechazada. Al enviarla será otra solicitud, con clave nueva.
  const pasarAlCarrito = async (entrada) => {
    const borrador = await cola.pasarABorrador(entrada.id).catch(() => null);
    if (!borrador) {
      mostrar('No se pudo pasar la solicitud al carrito');
      return;
    }
    carrito.cargarBorrador(borrador);
    ir('carrito');
  };

  // La pantalla pide confirmación antes
  const descartar = async (entrada) => {
    const quitada = await cola.descartar(entrada.id).catch(() => false);
    mostrar(
      quitada ? 'Solicitud descartada de este dispositivo' : 'No se pudo descartar: se está enviando o ya se envió'
    );
  };

  return { enviar, guardarEdicion, iniciarEdicion, cancelarEdicion, cancelar, pasarAlCarrito, descartar };
}
