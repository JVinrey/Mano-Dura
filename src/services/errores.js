/**
 * errores.js — Error propio para las reglas de negocio.
 *
 * Los servicios de base de datos (baseDatos.js y baseDatos.web.js) lanzan
 * ErrorNegocio cuando una regla se rompe. App.js revisa "codigo" para mostrar
 * un mensaje claro en pantalla, en lugar de un error técnico.
 *
 * Códigos posibles:
 * - STOCK_INSUFICIENTE: se pidió más de lo que hay disponible
 * - ESTADO_INVALIDO: la solicitud no está en el estado que exige la operación
 * - CODIGO_INCORRECTO: el código de retiro no coincide
 * - NO_ENCONTRADA: la solicitud o el producto no existe (o no es del cliente)
 * - DATOS_INVALIDOS: cantidades o lista de productos inválidas
 */
export class ErrorNegocio extends Error {
  constructor(codigo, mensaje) {
    super(mensaje || codigo);
    this.name = 'ErrorNegocio';
    this.codigo = codigo;
  }
}
