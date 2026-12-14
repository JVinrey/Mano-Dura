/**
 * clave.test.js — Cambiar la contraseña desde Cuenta, con la app completa (los dos roles).
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import App from '../../App';
import { ErrorNegocio } from '../services/errores';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import { ADMIN, ANA, crearCuenta, diferida } from './datos';
import { vaciarBases } from './sqliteDeNode';

jest.mock('../services/tienda');
jest.mock('../services/sesion');
jest.mock('../services/notificaciones');
jest.mock('expo-sqlite', () => jest.requireActual('./sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('./redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => {},
}));

const boton = (nombre) => screen.getByRole('button', { name: nombre });
const tocar = (nombre) => fireEvent.press(boton(nombre));
const escribir = (nombre, valor) => fireEvent.changeText(screen.getByLabelText(nombre), valor);
const validacion = (campo, mensaje) =>
  Object.assign(new ErrorNegocio('VALIDACION', 'Datos inválidos'), { status: 400, detalles: [{ campo, mensaje }] });

async function abrirFormulario(usuario = ANA) {
  sesion.restaurarSesion.mockResolvedValue(usuario);
  await render(<App />);
  await tocar('Abrir cuenta y perfil');
  await tocar('Cambiar contraseña');
}

async function llenar({ actual = 'vieja1', nueva = 'nueva12', confirmacion = nueva } = {}) {
  await escribir('Contraseña actual', actual);
  await escribir('Contraseña nueva', nueva);
  await escribir('Confirmar contraseña nueva', confirmacion);
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  vaciarBases();
  AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
  sesion.cerrarSesion.mockResolvedValue(undefined);
  tienda.listarProductos.mockResolvedValue([]);
  tienda.listarSolicitudes.mockResolvedValue([]);
  tienda.listarPagos.mockResolvedValue([]);
  tienda.listarClientes.mockResolvedValue([]);
  tienda.obtenerMiCuenta.mockResolvedValue(crearCuenta());
});

it.each([
  ['cliente', ANA],
  ['administrador', ADMIN],
])('el %s la cambia; se avisa que se cierran las otras sesiones', async (_rol, usuario) => {
  sesion.cambiarClave.mockResolvedValue(undefined);
  await abrirFormulario(usuario);
  expect(screen.getByText(/se cerrará la sesión en tus otros dispositivos/)).toBeOnTheScreen();
  await llenar();
  await tocar('Guardar contraseña');
  expect(sesion.cambiarClave).toHaveBeenCalledWith({ claveActual: 'vieja1', claveNueva: 'nueva12' });
  expect(screen.getByText('Contraseña cambiada. Se cerró la sesión en tus otros dispositivos.')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Contraseña actual')).toBeNull(); // el formulario se cierra
});

it('valida cada campo antes de llamar al servidor', async () => {
  await abrirFormulario();
  await tocar('Guardar contraseña');
  expect(screen.getByText('Escribe tu contraseña actual')).toBeOnTheScreen();
  expect(screen.getByText('Mínimo 6 caracteres')).toBeOnTheScreen();

  await llenar({ nueva: 'vieja1' });
  await tocar('Guardar contraseña');
  expect(screen.getByText('Debe ser distinta de la actual')).toBeOnTheScreen();

  await llenar({ confirmacion: 'otra123' });
  await tocar('Guardar contraseña');
  expect(screen.getByText('Las contraseñas no coinciden')).toBeOnTheScreen();
  expect(sesion.cambiarClave).not.toHaveBeenCalled();

  // Al corregir el campo se borra su error
  await escribir('Confirmar contraseña nueva', 'nueva12');
  expect(screen.queryByText('Las contraseñas no coinciden')).toBeNull();
});

it('la contraseña actual incorrecta sale junto a su campo y conserva lo escrito', async () => {
  sesion.cambiarClave.mockRejectedValue(validacion('claveActual', 'La contraseña actual no es correcta.'));
  await abrirFormulario();
  await llenar({ actual: 'equivocada' });
  await tocar('Guardar contraseña');
  expect(screen.getByText('La contraseña actual no es correcta.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Contraseña nueva').props.value).toBe('nueva12');
});

it('un error sin campo (demasiados intentos, sin red) se muestra debajo', async () => {
  sesion.cambiarClave.mockRejectedValue(
    Object.assign(new ErrorNegocio('DEMASIADOS_INTENTOS', 'Demasiados intentos. Espera un minuto.'), { status: 429 })
  );
  await abrirFormulario();
  await llenar();
  await tocar('Guardar contraseña');
  expect(screen.getByText('Demasiados intentos. Espera un minuto.')).toBeOnTheScreen();
  expect(boton('Guardar contraseña')).toBeEnabled();
});

it('mientras guarda no se envía dos veces', async () => {
  const espera = diferida();
  sesion.cambiarClave.mockReturnValue(espera.promesa);
  await abrirFormulario();
  await llenar();
  const guardar = boton('Guardar contraseña');
  await act(async () => {
    guardar.props.onClick();
    guardar.props.onClick();
  });
  expect(sesion.cambiarClave).toHaveBeenCalledTimes(1);
  await act(async () => espera.resolver());
});

it('mostrar deja ver las tres contraseñas', async () => {
  await abrirFormulario();
  expect(screen.getByLabelText('Contraseña nueva').props.secureTextEntry).toBe(true);
  await tocar('Mostrar contraseñas');
  expect(screen.getByLabelText('Contraseña actual').props.secureTextEntry).toBe(false);
  expect(screen.getByLabelText('Confirmar contraseña nueva').props.secureTextEntry).toBe(false);
  await tocar('Ocultar contraseñas');
  expect(screen.getByLabelText('Contraseña nueva').props.secureTextEntry).toBe(true);
});

it('con algo escrito, salir de la pantalla pregunta antes', async () => {
  await abrirFormulario();
  await escribir('Contraseña actual', 'vieja1');
  await fireEvent.press(screen.getByRole('tab', { name: /Catálogo/ }));
  expect(screen.getByText('Hay cambios sin guardar. ¿Salir y perderlos?')).toBeOnTheScreen();
});

it('Cancelar cierra el formulario y borra lo escrito', async () => {
  await abrirFormulario();
  await escribir('Contraseña actual', 'vieja1');
  await tocar('Cancelar');
  await tocar('Cambiar contraseña');
  expect(screen.getByLabelText('Contraseña actual').props.value).toBe('');
});
