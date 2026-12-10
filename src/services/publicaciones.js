/**
 * publicaciones.js — Consulta de la API de práctica.
 *
 * Separa la petición de la pantalla para poder probar el fallo de red
 * sin guardar datos personales ni el cuerpo de la respuesta en el registro.
 */
export const URL_PUBLICACIONES = 'https://jsonplaceholder.typicode.com/posts?_limit=5';
export const URL_FALLA = 'https://servidor-inexistente.manodura.invalid/posts';

export function destinoVisible(url) {
  try {
    return new URL(url).host;
  } catch {
    return 'destino desconocido';
  }
}

/**
 * Pide las publicaciones. Si falla, el error lleva un mensaje para la
 * persona y un registro técnico corto (tipo, código o nombre, destino).
 */
export async function consultarPublicaciones(url) {
  let respuesta;
  try {
    respuesta = await fetch(url);
  } catch (error) {
    const fallo = new Error('No se pudo obtener la información. Revisa la conexión y pulsa Reintentar.');
    fallo.registro = { tipo: 'red', nombre: error?.name || 'Error', destino: destinoVisible(url) };
    throw fallo;
  }

  if (!respuesta.ok) {
    const fallo = new Error('El servidor no pudo completar la consulta. Inténtalo de nuevo.');
    fallo.registro = { tipo: 'http', codigo: respuesta.status, destino: destinoVisible(url) };
    throw fallo;
  }

  return respuesta.json();
}
