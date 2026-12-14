/**
 * App.test.js — Pruebas de caracterización de la app completa.
 *
 * Dibujan App con los servicios simulados y la usan como una persona: tocan
 * botones y leen lo que aparece. No miran el estado interno, así que valen
 * igual aunque cambie cómo está organizado el código.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AppState, BackHandler, Platform } from 'react-native';

import App from './App';
import {
  ADMIN,
  ANA,
  LUIS,
  crearCliente,
  crearComprobante,
  crearCuenta,
  crearProducto,
  crearSolicitud,
  diferida,
} from './src/pruebas/datos';
import { vaciarBases } from './src/pruebas/sqliteDeNode';
import * as api from './src/services/api';
import { guardarPerfil, obtenerPerfil } from './src/services/baseDatos';
import { ErrorNegocio } from './src/services/errores';
import * as notificaciones from './src/services/notificaciones';
import * as sesion from './src/services/sesion';
import * as tienda from './src/services/tienda';
import { ESTADOS } from './src/utils/solicitudes';

// Permite simular que una pantalla falla al dibujarse
let mockFallaCuenta = false;
jest.mock('./src/screens/CuentaScreen', () => {
  const { Text } = jest.requireActual('react-native');
  return () => {
    if (mockFallaCuenta) throw new Error('Falla simulada');
    return <Text>Perfil de la cuenta</Text>;
  };
});
jest.mock('./src/services/tienda');
jest.mock('./src/services/sesion');
jest.mock('./src/services/notificaciones');
jest.mock('expo-sqlite', () => jest.requireActual('./src/pruebas/sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('./src/pruebas/redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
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

// fireEvent espera la promesa que devuelve la acción. Esta versión no la espera:
// sirve para probar qué pasa mientras el servidor todavía no responde.
const tocarSinEsperar = (nombre) =>
  act(async () => {
    boton(nombre).props.onClick();
  });

// Desliza hacia abajo la lista que está en pantalla
const deslizar = () => {
  const [lista] = screen.container.queryAll((nodo) => nodo.props.refreshControl);
  return act(async () => {
    lista.props.refreshControl.props.onRefresh();
  });
};

async function entrarDespuesDeSalir(usuario, { conPendientes = false } = {}) {
  await tocar('Cerrar sesión');
  if (conPendientes) await tocar('Salir');
  sesion.iniciarSesion.mockResolvedValue(usuario);
  await fireEvent.changeText(screen.getByLabelText('Correo'), usuario.correo);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta');
  await tocar('Ingresar');
}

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
  vaciarBases();
  // resetAllMocks borra también las respuestas del módulo simulado: se reponen aquí
  AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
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

  it('con un perfil guardado, Salir avisa que se borra y lo borra al confirmar', async () => {
    await abrirComo(ADMIN);
    await guardarPerfil({ usuarioId: ADMIN.id, nombre: 'Dueño', correo: 'admin@correo.com', cedula: '1712345678' });
    await guardarPerfil({ usuarioId: ANA.id, nombre: 'Ana', correo: 'ana@correo.com' });
    await tocar('Cerrar sesión');
    expect(screen.getByText(/se borra de este dispositivo tu perfil/)).toBeOnTheScreen();
    expect(sesion.cerrarSesion).not.toHaveBeenCalled();

    await tocar('Volver');
    expect(screen.getByRole('header', { name: 'Inicio' })).toBeOnTheScreen();
    await tocar('Cerrar sesión');
    await tocar('Salir');

    expect(boton('Ingresar')).toBeOnTheScreen();
    expect(sesion.cerrarSesion).toHaveBeenCalledTimes(1);
    await waitFor(async () => expect(await obtenerPerfil(ADMIN.id)).toBeNull());
    expect(await obtenerPerfil(ANA.id)).toMatchObject({ nombre: 'Ana' }); // el de otra cuenta queda
  });

  it('si la sesión expira no borra el perfil', async () => {
    await abrirComo(ANA);
    await guardarPerfil({ usuarioId: ANA.id, nombre: 'Ana', correo: 'ana@correo.com' });
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
    api.fijarToken('vencido');
    await act(async () => {
      await api.pedir('/productos').catch(() => {});
    });
    expect(boton('Ingresar')).toBeOnTheScreen();
    expect(await obtenerPerfil(ANA.id)).toMatchObject({ nombre: 'Ana' });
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
    tienda.crearSolicitud.mockRejectedValue(
      Object.assign(new ErrorNegocio('STOCK_INSUFICIENTE', 'No alcanza el stock de Arroz'), { status: 409 })
    );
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

  it('la búsqueda del catálogo no distingue tildes', async () => {
    await abrirComo(ANA, { productos: [crearProducto({ nombre: 'Café molido' }), crearProducto({ id: '2', nombre: 'Leche' })] });
    await fireEvent.changeText(screen.getByLabelText('Buscar producto'), 'CAFE');
    expect(screen.getByText('Café molido')).toBeOnTheScreen();
    expect(screen.queryByText('Leche')).toBeNull();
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
    await tocar('Preparar la solicitud 7');

    expect(tienda.avanzarEstado).toHaveBeenCalledWith({ id: 7, hacia: ESTADOS.EN_PREPARACION });
    expect(boton('Marcar lista la solicitud 7')).toBeOnTheScreen();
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

    tienda.agregarProducto.mockResolvedValue({ producto: crearProducto({ id: '3', nombre: 'Pan' }), errorFoto: null });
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

  it('con un cargo a medio escribir, volver o cambiar de pestaña pregunta antes de perderlo', async () => {
    await abrirComo(ADMIN, { clientes: [crearCliente()] });
    await pestana('Clientes');
    tienda.obtenerCliente.mockResolvedValue(crearCliente());
    await tocar('Ana, deuda 5.00 dólares. Abrir detalle');
    await fireEvent.changeText(screen.getByLabelText('Monto'), '2');

    await tocar('Volver a la lista de clientes');
    expect(screen.getByText('Hay cambios sin guardar. ¿Salir y perderlos?')).toBeOnTheScreen();
    await tocar('Volver');
    expect(screen.getByLabelText('Monto').props.value).toBe('2');

    await pestana('Inicio');
    expect(screen.getByRole('header', { name: 'Ana' })).toBeOnTheScreen();
    await tocar('Sí, descartar');
    expect(screen.getByRole('header', { name: 'Inicio' })).toBeOnTheScreen();
  });

  it('"Por cobrar" de Clientes usa el mismo criterio que Inicio: un saldo a favor no resta', async () => {
    await abrirComo(ADMIN, { clientes: [crearCliente({ deuda: 5 }), crearCliente({ id: '2', nombre: 'Luis', deuda: -3 })] });
    await pestana('Clientes');
    expect(screen.getByText('Por cobrar $5.00')).toBeOnTheScreen();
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

describe('botón Atrás de Android', () => {
  const sistemaOriginal = Platform.OS;
  let oyentes;

  // Igual que Android: pregunta al último que se suscribió; si nadie responde true, sale de la app
  const atras = async () => {
    let atendido = false;
    await act(async () => {
      atendido = [...oyentes].reverse().some((oyente) => oyente());
    });
    return atendido;
  };

  beforeEach(() => {
    Platform.OS = 'android';
    oyentes = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_evento, oyente) => {
      oyentes.push(oyente);
      return { remove: () => (oyentes = oyentes.filter((o) => o !== oyente)) };
    });
  });

  afterEach(() => {
    Platform.OS = sistemaOriginal;
  });

  it('recorre las pantallas hacia atrás y en la inicial deja salir', async () => {
    await abrirComo(ANA);
    await pestana('Mis solicitudes');
    await pestana('Mi cuenta');

    expect(await atras()).toBe(true);
    expect(screen.getByRole('header', { name: 'Mis solicitudes' })).toBeOnTheScreen();
    expect(await atras()).toBe(true);
    expect(screen.getByRole('header', { name: 'Catálogo' })).toBeOnTheScreen();
    expect(await atras()).toBe(false);
  });

  it('con el detalle de un cliente abierto, primero lo cierra', async () => {
    await abrirComo(ADMIN, { clientes: [crearCliente()] });
    tienda.obtenerCliente.mockResolvedValue(crearCliente());
    await pestana('Clientes');
    await tocar('Ana, deuda 5.00 dólares. Abrir detalle');

    expect(await atras()).toBe(true);
    expect(screen.getByRole('header', { name: 'Clientes' })).toBeOnTheScreen();
    expect(await atras()).toBe(true);
    expect(screen.getByRole('header', { name: 'Inicio' })).toBeOnTheScreen();
    expect(await atras()).toBe(false);
  });

  it('con un comprobante a medio cargar, Atrás pregunta antes de perderlo', async () => {
    await abrirComo(ANA);
    await pestana('Mi cuenta');
    await fireEvent.changeText(screen.getByLabelText('Monto pagado'), '4');
    expect(await atras()).toBe(true);
    expect(screen.getByText('Hay cambios sin guardar. ¿Salir y perderlos?')).toBeOnTheScreen();
    expect(await atras()).toBe(true); // el segundo Atrás responde "no"
    expect(screen.getByRole('header', { name: 'Mi cuenta' })).toBeOnTheScreen();
    expect(screen.queryByText('Hay cambios sin guardar. ¿Salir y perderlos?')).toBeNull();
  });

  it('en el login no queda nadie atendiendo el botón', async () => {
    await abrirComo(ANA);
    await tocar('Cerrar sesión');
    expect(oyentes).toHaveLength(0);
  });
});

describe('deslizar para actualizar', () => {
  it('trae los datos nuevos', async () => {
    await abrirComo(ANA);
    tienda.listarProductos.mockResolvedValue([crearProducto({ nombre: 'Azúcar' })]);
    await deslizar();
    expect(screen.getByText('Azúcar')).toBeOnTheScreen();
  });

  it('si falla conserva lo que se veía y explica el motivo', async () => {
    await abrirComo(ANA);
    tienda.listarProductos.mockRejectedValue(sinConexion());
    await deslizar();
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
    expect(screen.getByText('No se pudo actualizar. No hay conexión con el servidor')).toBeOnTheScreen();
  });

  it('actualiza también el cliente abierto', async () => {
    await abrirComo(ADMIN, { clientes: [crearCliente()] });
    tienda.obtenerCliente.mockResolvedValue(crearCliente());
    await pestana('Clientes');
    await tocar('Ana, deuda 5.00 dólares. Abrir detalle');
    tienda.obtenerCliente.mockResolvedValue(crearCliente({ deuda: 8 }));
    await deslizar();
    expect(screen.getByText('$8.00')).toBeOnTheScreen();
  });
});

describe('respuestas que llegan tarde', () => {
  it('una recarga vieja no pisa a una más nueva', async () => {
    await abrirComo(ADMIN);
    await pestana('Inventario');
    const vieja = diferida();
    tienda.listarProductos.mockReturnValueOnce(vieja.promesa);
    await deslizar(); // queda esperando

    tienda.listarProductos.mockResolvedValue([crearProducto({ stock: 11 })]);
    await tocar('Sumar 1 unidad a Arroz');
    expect(screen.getByLabelText('Cantidad: 11')).toBeOnTheScreen();

    await act(async () => vieja.resolver([crearProducto({ stock: 10 })]));
    expect(screen.getByLabelText('Cantidad: 11')).toBeOnTheScreen();
  });

  it('los datos y avisos de una cuenta no aparecen en la siguiente', async () => {
    await abrirComo(ANA);
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 1');
    const envio = diferida();
    tienda.crearSolicitud.mockReturnValue(envio.promesa);
    await tocarSinEsperar('Enviar solicitud'); // Ana sale antes de que el servidor responda

    tienda.listarProductos.mockResolvedValue([crearProducto({ id: '5', nombre: 'Café' })]);
    await entrarDespuesDeSalir(LUIS, { conPendientes: true });
    const lecturas = tienda.listarProductos.mock.calls.length;
    await act(async () => envio.resolver({ id: 7, codigo: '4821' }));

    expect(screen.getByRole('header', { name: 'Catálogo' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Solicitud' })).toBeOnTheScreen(); // carrito vacío
    expect(screen.queryByText(/4821/)).toBeNull();
    expect(notificaciones.notificarSolicitudRegistrada).not.toHaveBeenCalled();
    expect(tienda.listarProductos).toHaveBeenCalledTimes(lecturas);
  });

  it('una lectura pendiente de la cuenta anterior se descarta', async () => {
    await abrirComo(ANA);
    const deAna = diferida();
    tienda.listarSolicitudes.mockReturnValueOnce(deAna.promesa);
    await deslizar();
    await entrarDespuesDeSalir(LUIS);
    await act(async () => deAna.resolver([crearSolicitud({ cliente: LUIS.clienteId, codigo: '9999' })]));
    await pestana('Mis solicitudes');
    expect(screen.queryByText('Código 9999')).toBeNull();
  });

  it('restar stock dos veces seguidas espera a que termine la primera', async () => {
    await abrirComo(ADMIN);
    await pestana('Inventario');
    const primera = diferida();
    tienda.cambiarStock.mockReturnValueOnce(primera.promesa);
    await tocarSinEsperar('Restar 1 unidad a Arroz');
    await tocarSinEsperar('Restar 1 unidad a Arroz');
    expect(tienda.cambiarStock).toHaveBeenCalledTimes(1);
    await act(async () => primera.resolver());
    expect(tienda.cambiarStock).toHaveBeenCalledTimes(2);
  });
});

describe('fallas parciales', () => {
  it('si la solicitud se guardó pero falla la recarga, no dice que falló', async () => {
    await abrirComo(ANA);
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 1');
    tienda.crearSolicitud.mockResolvedValue({ id: 7, codigo: '4821' });
    tienda.listarProductos.mockRejectedValue(sinConexion());
    await tocar('Enviar solicitud');

    expect(screen.getByRole('header', { name: 'Mis solicitudes' })).toBeOnTheScreen();
    expect(screen.getByText(/^Solicitud registrada. Código 4821. No se pudo actualizar la lista/)).toBeOnTheScreen();
    expect(notificaciones.notificarSolicitudRegistrada).toHaveBeenCalledWith('4821');
  });

  it('quita del carrito un producto que se dio de baja', async () => {
    await abrirComo(ANA);
    await tocar('Agregar Arroz a la solicitud');
    await tocar('Agregar Leche a la solicitud');
    tienda.listarProductos.mockResolvedValue([crearProducto()]);
    await deslizar();
    await pestana('Solicitud, 2');
    await tocar('Enviar solicitud');
    expect(screen.getByText(/^Quitamos un producto/)).toBeOnTheScreen();
    expect(tienda.crearSolicitud).not.toHaveBeenCalled();

    tienda.crearSolicitud.mockResolvedValue({ id: 7, codigo: '4821' });
    await tocar('Enviar solicitud');
    expect(tienda.crearSolicitud).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productoId: '1', cantidad: 1 }], nota: '' })
    );
  });

  it('si una pantalla falla, el menú sigue funcionando y se puede reintentar', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    await abrirComo(ANA);
    mockFallaCuenta = true;
    await tocar('Abrir cuenta y perfil');
    expect(screen.getByText('Algo salió mal')).toBeOnTheScreen();

    await pestana('Catálogo');
    expect(screen.getByText('Arroz')).toBeOnTheScreen();

    await tocar('Abrir cuenta y perfil');
    mockFallaCuenta = false;
    await tocar('Reintentar');
    expect(screen.getByText('Perfil de la cuenta')).toBeOnTheScreen();
    jest.restoreAllMocks();
  });
});

describe('avisos', () => {
  it('si la app se abrió al tocar un aviso, va a su pantalla después de cargar', async () => {
    const Notifications = jest.requireMock('expo-notifications');
    Notifications.getLastNotificationResponse.mockReturnValue({
      notification: { request: { content: { data: { tipo: 'reserva_lista' } } } },
    });
    await abrirComo(ANA, { solicitudes: [crearSolicitud()] });
    expect(screen.getByRole('header', { name: 'Mis solicitudes' })).toBeOnTheScreen();
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('un aviso del servidor con la app abierta trae el pedido nuevo a la pantalla', async () => {
    await abrirComo(ADMIN);
    await pestana('Solicitudes');
    const Notifications = jest.requireMock('expo-notifications');
    const recibir = (tipo) =>
      act(async () => {
        Notifications.addNotificationReceivedListener.mock.calls.forEach(([oyente]) =>
          oyente({ request: { content: { data: { tipo } } } })
        );
      });
    const lecturas = tienda.listarSolicitudes.mock.calls.length;
    await recibir('solicitud_registrada'); // Lo publicó la propia app: no hay nada que releer
    expect(tienda.listarSolicitudes).toHaveBeenCalledTimes(lecturas);

    tienda.listarSolicitudes.mockResolvedValue([crearSolicitud()]);
    await recibir('reserva_nueva');
    expect(await screen.findByRole('button', { name: 'Preparar la solicitud 7' })).toBeOnTheScreen();
  });

  it('avisa que la cuenta nueva quedó vinculada cuando termina de cargar', async () => {
    await abrirComo(null);
    sesion.registrarCuenta.mockResolvedValue({ usuario: ANA, clienteVinculado: true });
    await tocar('¿Eres cliente nuevo? Crear cuenta');
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Ana');
    await fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@correo.com');
    await fireEvent.changeText(screen.getByLabelText('Teléfono'), '0990000001');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'secreta');
    await tocar('Crear cuenta');
    expect(screen.getByText('Tu cuenta quedó vinculada a tu historial en la tienda')).toBeOnTheScreen();
  });
});
