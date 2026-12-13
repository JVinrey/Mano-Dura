/**
 * App.test.js — Pruebas de caracterización de la app completa.
 *
 * Dibujan App con los servicios simulados y la usan como una persona: tocan
 * botones y leen lo que aparece. No miran el estado interno, así que valen
 * igual aunque cambie cómo está organizado el código.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import App from './App';
import { ADMIN, ANA, crearCliente, crearComprobante, crearCuenta, crearProducto, crearSolicitud } from './src/pruebas/datos';
import * as api from './src/services/api';
import { ErrorNegocio } from './src/services/errores';
import * as notificaciones from './src/services/notificaciones';
import * as sesion from './src/services/sesion';
import * as tienda from './src/services/tienda';
import { ESTADOS } from './src/utils/solicitudes';

jest.mock('./src/services/tienda');
jest.mock('./src/services/sesion');
jest.mock('./src/services/notificaciones');
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
}));

const sinConexion = () => new ErrorNegocio('SIN_CONEXION', 'No hay conexión con el servidor');
const boton = (nombre) => screen.getByRole('button', { name: nombre });
const tocar = (nombre) => fireEvent.press(boton(nombre));
const pestana = (nombre) => fireEvent.press(screen.getByRole('tab', { name: nombre }));

// Deja el "servidor" con estos datos. Cada prueba cambia solo lo que necesita.
function prepararServidor({ productos, solicitudes = [], pagos = [], clientes = [], cuenta = crearCuenta() } = {}) {
  tienda.listarProductos.mockResolvedValue(productos || [crearProducto(), crearProducto({ id: '2', nombre: 'Leche', stock: 1 })]);
  tienda.listarSolicitudes.mockResolvedValue(solicitudes);
  tienda.listarPagos.mockResolvedValue(pagos);
  tienda.listarClientes.mockResolvedValue(clientes);
  tienda.obtenerMiCuenta.mockResolvedValue(cuenta);
}

async function abrirComo(usuario, datos) {
  prepararServidor(datos);
  sesion.restaurarSesion.mockResolvedValue(usuario);
  await render(<App />);
}

beforeEach(() => {
  jest.resetAllMocks();
  // resetAllMocks borra también las respuestas del módulo simulado: se reponen aquí
  const Notifications = jest.requireMock('expo-notifications');
  Notifications.addNotificationResponseReceivedListener.mockReturnValue({ remove: jest.fn() });
  Notifications.addNotificationReceivedListener.mockReturnValue({ remove: jest.fn() });
  Notifications.getLastNotificationResponse.mockReturnValue(null);
  sesion.cerrarSesion.mockResolvedValue(undefined);
  sesion.borrarSesionGuardada.mockResolvedValue(undefined);
});

describe('sesión', () => {
  it('sin sesión guardada muestra el login y, al entrar, el catálogo', async () => {
    await abrirComo(null);
    sesion.iniciarSesion.mockResolvedValue(ANA);

    await fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@correo.com');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta');
    await tocar('Ingresar');

    expect(sesion.iniciarSesion).toHaveBeenCalledWith('ana@correo.com', 'secreta');
    expect(await screen.findByRole('header', { name: 'Catálogo' })).toBeOnTheScreen();
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
    expect(tienda.listarClientes).not.toHaveBeenCalled();
  });

  it('con la sesión guardada del administrador abre Inicio con sus pestañas', async () => {
    await abrirComo(ADMIN, { solicitudes: [crearSolicitud()], pagos: [crearComprobante()] });

    expect(screen.getByRole('header', { name: 'Inicio' })).toBeOnTheScreen();
    expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual([
      'Inicio',
      'Solicitudes, 1',
      'Inventario',
      'Clientes, 1',
      'Avisos',
    ]);
    expect(tienda.obtenerMiCuenta).not.toHaveBeenCalled();
  });

  it('si falla la primera lectura ofrece Reintentar', async () => {
    prepararServidor();
    tienda.listarProductos.mockRejectedValueOnce(sinConexion());
    sesion.restaurarSesion.mockResolvedValue(ANA);
    await render(<App />);

    expect(screen.getByText('No hay conexión con el servidor')).toBeOnTheScreen();
    await tocar('Reintentar');
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
  });

  it('Salir vuelve al login y cierra la sesión en el servidor', async () => {
    await abrirComo(ANA);
    await tocar('Cerrar sesión');

    expect(boton('Ingresar')).toBeOnTheScreen();
    expect(screen.queryByText('Arroz')).toBeNull();
    expect(sesion.cerrarSesion).toHaveBeenCalledTimes(1);
  });

  it('si el servidor rechaza el token vuelve al login con un aviso', async () => {
    const respuesta401 = { ok: false, status: 401, json: async () => ({}) };
    await abrirComo(ANA);
    global.fetch = jest.fn().mockResolvedValue(respuesta401);
    api.fijarToken('vencido');

    await act(async () => {
      await api.pedir('/productos').catch(() => {});
    });

    expect(screen.getByText('Tu sesión expiró. Inicia sesión de nuevo')).toBeOnTheScreen();
    expect(sesion.borrarSesionGuardada).toHaveBeenCalled();
  });
});

describe('cliente', () => {
  it('arma el carrito y envía la solicitud: queda en Mis solicitudes y avisa', async () => {
    await abrirComo(ANA);
    await tocar('Agregar Arroz a la solicitud');
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 2');
    await fireEvent.changeText(screen.getByLabelText('Nota · opcional'), '  a las 5 ');
    expect(screen.getByText('$3.00')).toBeOnTheScreen();

    tienda.crearSolicitud.mockResolvedValue({ id: 7, codigo: '4821' });
    tienda.listarSolicitudes.mockResolvedValue([crearSolicitud()]);
    await tocar('Enviar solicitud');

    expect(tienda.crearSolicitud).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productoId: '1', cantidad: 2 }], nota: 'a las 5' })
    );
    expect(screen.getByRole('header', { name: 'Mis solicitudes' })).toBeOnTheScreen();
    expect(screen.getByText('Código 4821')).toBeOnTheScreen();
    expect(screen.getByText('Solicitud registrada. Código 4821')).toBeOnTheScreen();
    expect(notificaciones.notificarSolicitudRegistrada).toHaveBeenCalledWith('4821');
    expect(screen.getByRole('tab', { name: 'Solicitud' })).toBeOnTheScreen(); // carrito vacío
  });

  it('si el servidor rechaza la solicitud conserva el carrito y no avisa', async () => {
    await abrirComo(ANA);
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 1');
    tienda.crearSolicitud.mockRejectedValue(new ErrorNegocio('STOCK_INSUFICIENTE', 'No alcanza el stock de Arroz'));
    await tocar('Enviar solicitud');

    expect(screen.getByText('No alcanza el stock de Arroz')).toBeOnTheScreen();
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
    expect(notificaciones.notificarSolicitudRegistrada).not.toHaveBeenCalled();
  });

  it('con el carrito vacío no llama al servidor', async () => {
    await abrirComo(ANA);
    await pestana('Solicitud');
    await tocar('Enviar solicitud');
    expect(screen.getByText('Agrega al menos un producto')).toBeOnTheScreen();
    expect(tienda.crearSolicitud).not.toHaveBeenCalled();
  });

  it('no deja pedir más que el stock', async () => {
    await abrirComo(ANA);
    await tocar('Agregar Leche a la solicitud');
    expect(screen.getByRole('button', { name: 'Leche: ya agregaste todas las unidades' })).toBeDisabled();
  });

  it('edita una solicitud Pendiente contando las unidades que ya tenía apartadas', async () => {
    await abrirComo(ANA, { productos: [crearProducto({ stock: 1 })], solicitudes: [crearSolicitud()] });
    await pestana('Mis solicitudes');
    await tocar('Editar solicitud 4821');
    expect(screen.getByRole('header', { name: 'Editar solicitud' })).toBeOnTheScreen();

    await tocar('Sumar 1 unidad a Arroz'); // 2 apartadas + 1 en stock = 3
    expect(boton('Sumar 1 unidad a Arroz')).toBeDisabled();
    tienda.editarSolicitud.mockResolvedValue(undefined);
    await tocar('Guardar cambios');

    expect(tienda.editarSolicitud).toHaveBeenCalledWith({ id: 7, items: [{ productoId: '1', cantidad: 3 }], nota: '' });
    expect(screen.getByText('Cambios guardados')).toBeOnTheScreen();
  });

  it('cancela una solicitud después de confirmar', async () => {
    await abrirComo(ANA, { solicitudes: [crearSolicitud()] });
    await pestana('Mis solicitudes');
    await tocar('Cancelar solicitud 4821');
    expect(tienda.cancelarSolicitud).not.toHaveBeenCalled();
    tienda.listarSolicitudes.mockResolvedValue([crearSolicitud({ estado: ESTADOS.CANCELADA })]);
    await tocar('Sí, cancelar');

    expect(tienda.cancelarSolicitud).toHaveBeenCalledWith(7);
    expect(screen.getByText('Solicitud cancelada')).toBeOnTheScreen();
    expect(screen.getByText('Cancelada')).toBeOnTheScreen();
  });

  it('muestra solo las solicitudes propias', async () => {
    await abrirComo(ANA, { solicitudes: [crearSolicitud(), crearSolicitud({ id: 8, cliente: '2', codigo: '1111' })] });
    await pestana('Mis solicitudes');
    expect(screen.getByText('Código 4821')).toBeOnTheScreen();
    expect(screen.queryByText('Código 1111')).toBeNull();
  });
});

describe('administrador', () => {
  it('avanza una solicitud y vuelve a leer los datos', async () => {
    await abrirComo(ADMIN, { solicitudes: [crearSolicitud()] });
    await pestana('Solicitudes, 1');
    tienda.listarSolicitudes.mockResolvedValue([crearSolicitud({ estado: ESTADOS.EN_PREPARACION })]);
    await tocar('Pasar a En preparación');

    expect(tienda.avanzarEstado).toHaveBeenCalledWith({ id: 7, hacia: ESTADOS.EN_PREPARACION });
    expect(boton('Pasar a Lista para retirar')).toBeOnTheScreen();
  });

  it('entrega con código y pago parcial, y muestra los errores en la tarjeta', async () => {
    await abrirComo(ADMIN, { solicitudes: [crearSolicitud({ estado: ESTADOS.LISTA })] });
    await pestana('Solicitudes');
    await tocar('Entregar solicitud 7');
    expect(screen.getByText('Escribe el código de 4 dígitos')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Código de retiro'), '4821');
    await fireEvent.press(screen.getByRole('radio', { name: 'Parcial' }));
    await fireEvent.changeText(screen.getByPlaceholderText('0.00'), '3');
    await tocar('Entregar solicitud 7');
    expect(screen.getByText('En un pago parcial el monto debe ser menor que el total')).toBeOnTheScreen();
    expect(tienda.entregarSolicitud).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByPlaceholderText('0.00'), '1,50');
    tienda.entregarSolicitud.mockRejectedValueOnce(new ErrorNegocio('CODIGO_INCORRECTO', 'x'));
    await tocar('Entregar solicitud 7');
    expect(screen.getByText('El código no coincide')).toBeOnTheScreen();

    tienda.entregarSolicitud.mockResolvedValue(undefined);
    await tocar('Entregar solicitud 7');
    expect(tienda.entregarSolicitud).toHaveBeenLastCalledWith({
      id: 7,
      codigo: '4821',
      formaPago: 'parcial',
      montoPagado: 1.5,
    });
    expect(screen.getByText('Solicitud entregada')).toBeOnTheScreen();
  });

  it('suma y resta stock', async () => {
    await abrirComo(ADMIN);
    await pestana('Inventario');
    await tocar('Sumar 1 unidad a Arroz');
    await tocar('Restar 1 unidad a Arroz');
    expect(tienda.cambiarStock.mock.calls).toEqual([
      ['1', 1],
      ['1', -1],
    ]);
  });

  it('agrega un producto y, si el servidor lo rechaza, conserva el formulario', async () => {
    await abrirComo(ADMIN);
    await pestana('Inventario');
    await tocar('Agregar producto nuevo');
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Pan');
    await fireEvent.changeText(screen.getByLabelText('Precio'), '0,25');
    await fireEvent.changeText(screen.getByLabelText('Stock inicial'), '12');

    tienda.agregarProducto.mockRejectedValueOnce(new ErrorNegocio('VALIDACION', 'Datos inválidos'));
    await tocar('Agregar producto');
    expect(screen.getByText('Datos inválidos')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nombre').props.value).toBe('Pan');

    tienda.agregarProducto.mockResolvedValue({ id: '3', imagenSubida: false });
    await tocar('Agregar producto');
    expect(tienda.agregarProducto).toHaveBeenLastCalledWith(
      expect.objectContaining({ nombre: 'Pan', precio: 0.25, stock: 12, imagen: null, ubicacion: null })
    );
    expect(screen.getByText('Producto agregado: Pan')).toBeOnTheScreen();
  });

  it('abre un cliente, le anota un cargo y vuelve a la lista', async () => {
    await abrirComo(ADMIN, { clientes: [crearCliente()] });
    await pestana('Clientes');
    tienda.obtenerCliente.mockResolvedValue(crearCliente());
    await tocar('Ana, deuda 5.00 dólares. Abrir detalle');
    expect(screen.getByRole('header', { name: 'Ana' })).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Monto'), '2');
    await tocar('Anotar cargo');
    tienda.obtenerCliente.mockResolvedValue(crearCliente({ deuda: 7 }));
    await tocar('Sí, guardar');

    expect(tienda.anotarCargo).toHaveBeenCalledWith('1', { monto: 2, descripcion: '' });
    expect(screen.getByText('$7.00')).toBeOnTheScreen();
    expect(screen.getByText('Cargo anotado')).toBeOnTheScreen();

    await tocar('Volver a la lista de clientes');
    expect(screen.getByRole('header', { name: 'Clientes' })).toBeOnTheScreen();
  });

  it('desde Inicio revisa los comprobantes y aprueba uno', async () => {
    await abrirComo(ADMIN, { pagos: [crearComprobante()] });
    await tocar('Revisar comprobantes por aprobar');
    await tocar('Aprobar comprobante 9');
    tienda.listarPagos.mockResolvedValue([crearComprobante({ estado: 'aprobado' })]);
    await tocar('Sí, aprobar');

    expect(tienda.aprobarPago).toHaveBeenCalledWith('9');
    expect(screen.getByText('Comprobante aprobado')).toBeOnTheScreen();
    expect(screen.getByText('No hay comprobantes por aprobar')).toBeOnTheScreen();
  });

  it('tocar el aviso de un pago nuevo abre los comprobantes', async () => {
    await abrirComo(ADMIN, { pagos: [crearComprobante()] });
    const Notifications = jest.requireMock('expo-notifications');
    const alTocar = Notifications.addNotificationResponseReceivedListener.mock.lastCall[0];
    await act(async () => {
      alTocar({ notification: { request: { content: { data: { tipo: 'pago_nuevo' } } } } });
    });
    await waitFor(() => expect(boton('Aprobar comprobante 9')).toBeOnTheScreen());
    expect(within(screen.getByLabelText('Vista de clientes')).getAllByRole('radio')).toHaveLength(2);
  });
});
