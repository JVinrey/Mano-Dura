/**
 * usuarios.js — Cuentas de prueba para el "Acceso rápido" del login.
 *
 * TODO(remove): solo rellenan el formulario. Quien valida la cuenta es el
 * servidor (POST /auth/login): estas credenciales funcionan únicamente si
 * existen en el backend con la misma clave.
 */
export const USUARIOS = [
  { id: 'admin', nombre: 'Administrador', rol: 'admin', correo: 'admin@mitienda.com', clave: '123456' },
  { id: 'ana', nombre: 'Ana', rol: 'cliente', correo: 'ana@mitienda.com', clave: '123456' },
  { id: 'luis', nombre: 'Luis', rol: 'cliente', correo: 'luis@mitienda.com', clave: '123456' },
];
