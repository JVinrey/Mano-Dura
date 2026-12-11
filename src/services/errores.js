/**
 * errores.js — Error propio para las reglas de negocio y su texto para la persona.
 *
 * api.js convierte cada respuesta con error del servidor (y las fallas de red)
 * en un ErrorNegocio. App.js usa mensajeDeError para mostrar un texto claro en
 * pantalla, en lugar de un error técnico.
 *
 * Códigos frecuentes (los define el backend, ver su docs/API.md):
 * - STOCK_INSUFICIENTE / PRODUCTO_NO_DISPONIBLE: no alcanza el stock o el producto se dio de baja
 * - TRANSICION_INVALIDA / RESERVA_NO_EDITABLE: la solicitud ya no está en el estado esperado
 * - CODIGO_INCORRECTO: el código de retiro no coincide
 * - NO_ENCONTRADO: la solicitud o el producto no existe (o no es del cliente)
 * - NO_AUTENTICADO: correo o clave incorrectos
 * Códigos propios de la app:
 * - SIN_CONEXION / TIEMPO_AGOTADO: no se pudo hablar con el servidor
 * - SESION_EXPIRADA: el token ya no sirve (hay que iniciar sesión otra vez)
 * - DATOS_INVALIDOS: validación local (perfil)
 */
export class ErrorNegocio extends Error {
  constructor(codigo, mensaje) {
    super(mensaje || codigo);
    this.name = 'ErrorNegocio';
    this.codigo = codigo;
  }
}

// Traduce un error a un texto claro para la persona
export function mensajeDeError(e) {
  if (e instanceof ErrorNegocio) {
    if (e.codigo === 'TRANSICION_INVALIDA' || e.codigo === 'RESERVA_NO_EDITABLE') {
      return 'La solicitud cambió de estado. Actualiza e intenta de nuevo';
    }
    if (e.codigo === 'CODIGO_INCORRECTO') return 'El código no coincide';
    if (e.codigo === 'NO_ENCONTRADO') return 'La solicitud o el producto ya no existe';
    // El resto trae un mensaje en español del servidor (o de api.js)
    return e.message;
  }
  console.log('Error inesperado:', e);
  return 'No se pudo guardar. Intenta de nuevo';
}
