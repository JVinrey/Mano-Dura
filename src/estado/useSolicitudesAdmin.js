/**
 * useSolicitudesAdmin — Avanzar, cancelar y entregar solicitudes.
 *
 * Cada acción devuelve una promesa con true si se guardó; entonces llama a alCambiar
 * (NavegadorAdmin relee el gráfico de Inicio). El error queda en
 * { solicitudId, texto } para mostrarlo en la tarjeta que corresponde.
 */
import { useState } from 'react';

import * as tienda from '../services/tienda';
import { validarMontoPagado } from '../utils/cuenta';
import { ESTADOS, ESTADOS_ACTIVOS, SIGUIENTE_ESTADO, totalSolicitud } from '../utils/solicitudes';
import useFuncionEstable from './useFuncionEstable';

export default function useSolicitudesAdmin({ escribir, alCambiar }) {
  const [error, setError] = useState(null);

  const fallar = (solicitud, texto) => {
    setError({ solicitudId: solicitud.id, texto });
    return false;
  };

  const guardar = async (solicitud, accion, exito) => {
    const resultado = await escribir(
      () => {
        setError(null);
        return accion();
      },
      { exito }
    );
    if (resultado.error && !resultado.ocupado) return fallar(solicitud, resultado.error);
    if (resultado.ok) alCambiar?.();
    return resultado.ok;
  };

  // Pendiente -> En preparación -> Lista para retirar (sin saltos)
  const avanzar = useFuncionEstable(async (solicitud) => {
    const hacia = SIGUIENTE_ESTADO[solicitud.estado];
    // Entregada se hace con el código, no con este botón
    if (!hacia || hacia === ESTADOS.ENTREGADA) return false;
    return guardar(solicitud, () => tienda.avanzarEstado({ id: solicitud.id, hacia }));
  });

  // Devuelve el stock; la solicitud queda como historial
  const cancelar = useFuncionEstable(async (solicitud) => {
    if (!ESTADOS_ACTIVOS.includes(solicitud.estado)) return false;
    return guardar(solicitud, () => tienda.cancelarSolicitud(solicitud.id), 'Solicitud cancelada');
  });

  // El código lo valida el servidor (el admin no lo ve). Con pago "parcial", el
  // monto debe ser mayor que 0 y menor que el total.
  const entregar = useFuncionEstable(async (solicitud, codigo, formaPago, montoPagadoTexto = '') => {
    if (solicitud.estado !== ESTADOS.LISTA) return false;
    if (!/^\d{4}$/.test(codigo)) return fallar(solicitud, 'Escribe el código de 4 dígitos');
    let montoPagado = null;
    if (formaPago === 'parcial') {
      const total = solicitud.total || totalSolicitud(solicitud);
      const { valor, error: problema } = validarMontoPagado(montoPagadoTexto, total);
      if (problema) return fallar(solicitud, problema);
      montoPagado = valor;
    }
    return guardar(
      solicitud,
      () => tienda.entregarSolicitud({ id: solicitud.id, codigo, formaPago, montoPagado }),
      'Solicitud entregada'
    );
  });

  return { error, avanzar, cancelar, entregar };
}
