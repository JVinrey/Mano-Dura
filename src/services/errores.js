/**
 * errores.js — Error propio para las reglas de negocio y su texto para la persona.
 *
 * api.js convierte cada respuesta con error del servidor (y las fallas de red)
 * en un ErrorNegocio. Los hooks usan mensajeDeError para mostrar un texto claro en
 * pantalla, en lugar de un error técnico.
 *
 * Códigos frecuentes (los define el backend, ver su docs/API.md):
 * - STOCK_INSUFICIENTE / PRODUCTO_NO_DISPONIBLE: no alcanza el stock o el producto se dio de baja
 * - TRANSICION_INVALIDA / RESERVA_NO_EDITABLE: la solicitud ya no está en el estado esperado
 * - CODIGO_INCORRECTO: el código de retiro no coincide
 * - NO_ENCONTRADO: la solicitud o el producto no existe (o no es del cliente)
 * - NO_AUTENTICADO: correo o clave incorrectos
 * - LIMITE_CREDITO_SUPERADO: la deuda del cliente supera su límite (no puede reservar)
 * - VALIDACION: datos inválidos; detalles = [{ campo, mensaje }]
 * - PAGO_YA_REVISADO, MONTO_PAGADO_INVALIDO, CORREO_EN_USO, TELEFONO_EN_USO, CODIGO_BARRAS_EN_USO:
 *   mensaje del servidor
 * Códigos propios de la app:
 * - SIN_CONEXION / TIEMPO_AGOTADO: no se pudo hablar con el servidor
 * - RESPUESTA_INVALIDA: respondió algo que no es de la tienda, o la respuesta llegó cortada
 * - SESION_EXPIRADA: el token ya no sirve (hay que iniciar sesión otra vez)
 * - DATOS_INVALIDOS: validación local (perfil)
 * - SIN_ALMACENAMIENTO: no se pudo guardar en el celular
 * - ARCHIVO_ILEGIBLE: la foto elegida ya no está en el celular o no se puede leer
 */
export class ErrorNegocio extends Error {
  constructor(codigo, mensaje) {
    super(mensaje || codigo);
    this.name = 'ErrorNegocio';
    this.codigo = codigo;
  }
}

/**
 * Igual que mensajeDeError, para una escritura que no se puede repetir sin riesgo
 * (un cargo, un producto): si se agotó el tiempo, quizá sí se guardó.
 */
export function mensajeDeEscritura(e) {
  if (e instanceof ErrorNegocio && e.codigo === 'TIEMPO_AGOTADO') {
    return 'La tienda tardó en responder y no sabemos si se guardó. Actualiza y revisa antes de repetirlo';
  }
  return mensajeDeError(e);
}

// Traduce un error a un texto claro para la persona
export function mensajeDeError(e) {
  if (e instanceof ErrorNegocio) {
    if (e.codigo === 'TRANSICION_INVALIDA' || e.codigo === 'RESERVA_NO_EDITABLE') {
      return 'La solicitud cambió de estado. Actualiza e intenta de nuevo';
    }
    if (e.codigo === 'CODIGO_INCORRECTO') return 'El código no coincide';
    if (e.codigo === 'NO_ENCONTRADO') return e.message || 'Lo que buscas ya no existe';
    if (e.codigo === 'LIMITE_CREDITO_SUPERADO') {
      const { deuda, limiteCredito } = e.detalles || {};
      const cifras =
        deuda != null && limiteCredito != null
          ? ` (deuda $${Number(deuda).toFixed(2)}, límite $${Number(limiteCredito).toFixed(2)})`
          : '';
      return `Tu deuda supera tu límite de crédito${cifras}. Sube un comprobante en Mi cuenta para volver a reservar`;
    }
    // Datos inválidos: el primer detalle dice qué campo corregir
    if (e.codigo === 'VALIDACION' && Array.isArray(e.detalles) && e.detalles[0]?.mensaje) {
      return e.detalles[0].mensaje;
    }
    // El resto trae un mensaje en español del servidor (o de api.js)
    return e.message;
  }
  console.log('Error inesperado:', e);
  return 'No se pudo guardar. Intenta de nuevo';
}
