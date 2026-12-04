/**
 * usuarios.js — Cuentas fijas de prueba.
 *
 * No hay servidor ni autenticación real: el login compara contra esta lista.
 * "rol" decide qué pestañas y pantallas ve cada persona ('admin' | 'cliente').
 * El "id" es lo que se guarda en solicitudes.cliente para saber de quién es cada una.
 */
export const USUARIOS = [
  { id: 'admin', nombre: 'Administrador', rol: 'admin', correo: 'admin@mitienda.com', clave: '123456' },
  { id: 'ana', nombre: 'Ana', rol: 'cliente', correo: 'ana@mitienda.com', clave: '123456' },
  { id: 'luis', nombre: 'Luis', rol: 'cliente', correo: 'luis@mitienda.com', clave: '123456' },
];
