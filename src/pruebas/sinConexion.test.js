/**
 * sinConexion.test.js — La app completa cuando la red o el servidor fallan.
 *
 * La base local es un SQLite de verdad (sqliteDeNode), así que "cerrar y abrir la
 * app" es desmontarla y volver a montarla sobre la misma base. El servidor es
 * simulado, pero respeta la clave de idempotencia: permite contar cuántas
 * reservas quedaron creadas de verdad.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import App from '../../App';
import * as api from '../services/api';
import { ErrorNegocio } from '../services/errores';
import * as notificaciones from '../services/notificaciones';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import { ESTADOS } from '../utils/solicitudes';
import { ADMIN, ANA, LUIS, crearCuenta, crearProducto, crearSolicitud, diferida } from './datos';
import { cambiarRed, cuantosOyentes } from './redSimulada';
import { baseReal, vaciarBases } from './sqliteDeNode';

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

const falla = (codigo, mensaje, status) => Object.assign(new ErrorNegocio(codigo, mensaje), { status });
const sinConexion = () => falla('SIN_CONEXION', 'No hay conexión con el servidor');
const demora = () => falla('TIEMPO_AGOTADO', 'El servidor tardó demasiado');

// ---------------------------------------------------------------------------
// Servidor simulado
// ---------------------------------------------------------------------------

let servidor;

function prepararServidor() {
  servidor = {
    caido: false,
    productos: [crearProducto(), crearProducto({ id: '2', nombre: 'Leche', precio: 1, stock: 1 })],
    reservas: new Map(), // clave de idempotencia -> reserva
    claves: [], // clave de cada intento que llegó
    alRecibir: null, // función (reserva) para fallar después de guardar
    rechazo: null,
  };
  const leer = (valor) => async () => {
    if (servidor.caido) throw sinConexion();
    return valor();
  };
  tienda.listarProductos.mockImplementation(leer(() => servidor.productos.map((p) => ({ ...p }))));
  tienda.listarSolicitudes.mockImplementation(leer(() => [...servidor.reservas.values()]));
  tienda.listarPagos.mockImplementation(leer(() => []));
  tienda.listarClientes.mockImplementation(leer(() => []));
  tienda.obtenerMiCuenta.mockImplementation(leer(() => crearCuenta()));
  tienda.crearSolicitud.mockImplementation(async ({ items, nota, claveIdempotencia }) => {
    if (servidor.caido) throw sinConexion();
    servidor.claves.push(claveIdempotencia);
    if (servidor.rechazo) throw servidor.rechazo;
    if (!servidor.reservas.has(claveIdempotencia)) {
      const numero = servidor.reservas.size + 1;
      const detalle = items.map((i) => ({ ...servidor.productos.find((p) => p.id === i.productoId), ...i }));
      servidor.reservas.set(
        claveIdempotencia,
        crearSolicitud({
          id: numero,
          codigo: `100${numero}`,
          nota,
          items: detalle,
          total: detalle.reduce((suma, i) => suma + i.precio * i.cantidad, 0),
        })
      );
    }
    const reserva = servidor.reservas.get(claveIdempotencia);
    if (servidor.alRecibir) await servidor.alRecibir(reserva);
    return { id: reserva.id, codigo: reserva.codigo, estado: reserva.estado, total: reserva.total };
  });
}

// ---------------------------------------------------------------------------
// Acciones de la persona y del celular
// ---------------------------------------------------------------------------

const boton = (nombre) => screen.getByRole('button', { name: nombre });
const tocar = (nombre) => fireEvent.press(boton(nombre));
const pestana = (nombre) => fireEvent.press(screen.getByRole('tab', { name: nombre }));
const tocarSinEsperar = (nombre) =>
  act(async () => {
    boton(nombre).props.onClick();
  });
// Deja terminar lo que la app hace sola (base local, cola y relecturas)
const asentar = () => act(() => new Promise((listo) => setTimeout(listo, 30)));

async function abrirApp(usuario = ANA) {
  sesion.restaurarSesion.mockResolvedValue(usuario);
  const app = await render(<App />);
  await asentar();
  return app;
}

async function cortar() {
  servidor.caido = true;
  await act(async () => cambiarRed(false));
  await asentar();
}

async function reconectar() {
  servidor.caido = false;
  await act(async () => cambiarRed(true));
  await asentar();
}

async function volverAPrimerPlano() {
  const oyentes = AppState.addEventListener.mock.calls.map(([, oyente]) => oyente);
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  await act(async () => oyentes.forEach((oyente) => oyente('active')));
  await asentar();
}

async function iniciarSesion(usuario) {
  sesion.iniciarSesion.mockResolvedValue(usuario);
  await fireEvent.changeText(screen.getByLabelText('Correo'), usuario.correo);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'de-prueba');
  await tocar('Ingresar');
  await asentar();
}

// Pide 1 Arroz desde el catálogo
async function pedirArroz() {
  await pestana('Catálogo');
  await tocar('Agregar Arroz a la solicitud');
  await pestana('Solicitud, 1');
  await tocar('Enviar solicitud');
  await asentar();
}

const filas = (tabla) => baseReal().prepare(`SELECT * FROM ${tabla}`).all();

// Las esperas entre fallas duran minutos: cada prueba empieza "una hora después"
const ahoraReal = Date.now;
let adelanto = 0;

beforeEach(() => {
  jest.resetAllMocks();
  vaciarBases();
  adelanto += 3600000;
  jest.spyOn(Date, 'now').mockImplementation(() => ahoraReal() + adelanto);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  AppState.addEventListener.mockReturnValue({ remove: () => {} });
  sesion.cerrarSesion.mockResolvedValue(undefined);
  sesion.borrarSesionGuardada.mockResolvedValue(undefined);
  prepararServidor();
  cambiarRed(true);
});

afterEach(() => {
  Date.now = ahoraReal;
});

describe('copia local', () => {
  it('al volver a abrir muestra la copia en el acto y después lo nuevo', async () => {
    await (await abrirApp()).unmount();

    const lenta = diferida();
    tienda.listarProductos.mockReturnValueOnce(lenta.promesa);
    await abrirApp();
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
    expect(screen.getByText(/^Actualizando… · datos del \d\d\/\d\d \d\d:\d\d$/)).toBeOnTheScreen();

    await act(async () => lenta.resolver([crearProducto({ nombre: 'Arroz integral' })]));
    expect(screen.getByText('Arroz integral')).toBeOnTheScreen();
    expect(screen.queryByText(/datos del/)).toBeNull();
  });

  it('sin conexión se queda con la copia, dice de cuándo es y se pone al día al reconectar', async () => {
    await (await abrirApp()).unmount();
    await cortar();
    await abrirApp();
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
    expect(screen.getByText(/^Sin conexión · datos del/)).toBeOnTheScreen();

    servidor.productos[0].nombre = 'Arroz integral';
    await reconectar();
    expect(screen.getByText('Arroz integral')).toBeOnTheScreen();
    expect(screen.queryByText(/Sin conexión/)).toBeNull();
  });

  it('una copia dañada es como no tener copia', async () => {
    await (await abrirApp()).unmount();
    baseReal().exec("UPDATE cache SET datos = '{roto'");
    await cortar();
    await abrirApp();
    expect(screen.getByText('No hay conexión con el servidor')).toBeOnTheScreen();
    await reconectar(); // no hace falta tocar Reintentar
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
  });

  it('si no se puede guardar la copia, la lectura del servidor igual se muestra', async () => {
    await (await abrirApp(null)).unmount();
    await (await abrirApp()).unmount();
    baseReal().exec('ALTER TABLE cache RENAME TO cache_guardada');
    try {
      await abrirApp();
      expect(screen.getByText('Arroz')).toBeOnTheScreen();
      expect(screen.queryByText(/datos del/)).toBeNull();
    } finally {
      baseReal().exec('ALTER TABLE cache_guardada RENAME TO cache');
    }
  });

  it('al cerrar la sesión se borra la copia de esa cuenta, aunque hubiera una lectura en camino', async () => {
    await abrirApp();
    expect(filas('cache').length).toBeGreaterThan(0);
    const enCamino = diferida();
    tienda.listarProductos.mockReturnValueOnce(enCamino.promesa);
    await act(async () => cambiarRed(true)); // vuelve a leer
    await asentar();
    await tocar('Cerrar sesión');
    await act(async () => enCamino.resolver([crearProducto()]));
    await asentar();
    expect(filas('cache')).toEqual([]);
  });

  it('el token no se guarda en la base', async () => {
    api.fijarToken('token-de-prueba');
    await abrirApp();
    await cortar();
    await pedirArroz();
    const todo = ['cache', 'cola', 'borradores', 'perfiles'].map((t) => JSON.stringify(filas(t))).join('');
    expect(todo).not.toContain('token-de-prueba');
    api.fijarToken(null);
  });
});

describe('solicitudes sin conexión', () => {
  it('al enviar vacía el carrito y abre Mis solicitudes sin esperar la relectura', async () => {
    await abrirApp();
    await pestana('Catálogo');
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 1');
    tienda.listarSolicitudes.mockImplementation(() => new Promise(() => {})); // la relectura no termina
    await tocarSinEsperar('Enviar solicitud');
    await asentar();

    expect(servidor.reservas.size).toBe(1);
    expect(screen.getByRole('header', { name: 'Mis solicitudes' })).toBeOnTheScreen();
    expect(screen.queryByText('Tu solicitud está vacía')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Solicitud' })).toBeOnTheScreen();
  });

  it('queda por enviar y se envía una sola vez al reconectar', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();

    expect(screen.getByRole('header', { name: 'Mis solicitudes' })).toBeOnTheScreen();
    expect(screen.getByText('Solicitud guardada. Se enviará sola al volver la conexión')).toBeOnTheScreen();
    expect(screen.getByText('Por enviar · 1')).toBeOnTheScreen();
    expect(screen.getByText('Los precios y el stock se confirman al enviar.')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mis solicitudes, 1' })).toBeOnTheScreen();
    expect(notificaciones.notificarSolicitudRegistrada).not.toHaveBeenCalled();

    await reconectar();
    expect(servidor.reservas.size).toBe(1);
    expect(servidor.claves[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(screen.queryByText(/^Por enviar/)).toBeNull();
    expect(screen.getByText('Código 1001')).toBeOnTheScreen();
    expect(screen.getByText('Solicitud registrada. Código 1001')).toBeOnTheScreen();
    expect(notificaciones.notificarSolicitudRegistrada).toHaveBeenCalledTimes(1);
  });

  it('si falla el envío aparece la banda, aunque el celular crea que tiene red', async () => {
    await abrirApp();
    servidor.caido = true;
    await pedirArroz();
    expect(screen.getByText(/^Sin conexión · datos del/)).toBeOnTheScreen();
    servidor.caido = false;
    await tocar('Reintentar la conexión');
    await asentar();
    expect(servidor.reservas.size).toBe(1);
    expect(screen.queryByText(/^Sin conexión/)).toBeNull();
  });

  it('también se envía al volver a primer plano y con "Sincronizar ahora"', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    servidor.caido = false; // volvió, pero el celular no avisó
    await volverAPrimerPlano();
    expect(servidor.reservas.size).toBe(1);

    servidor.caido = true;
    await pedirArroz();
    servidor.caido = false;
    await tocar('Sincronizar ahora');
    await asentar();
    expect(servidor.reservas.size).toBe(2);
    expect(screen.queryByText(/^Por enviar/)).toBeNull();
  });

  it('si se pierde la respuesta, repite con la misma clave y no duplica', async () => {
    await abrirApp();
    servidor.alRecibir = () => Promise.reject(demora()); // la guardó, pero no pudo contestar
    await pedirArroz();
    expect(screen.getByText('Sin confirmar')).toBeOnTheScreen();

    // No se puede decir que no se envió
    await tocar('Descartar la solicitud 1 × Arroz');
    expect(screen.getByText(/pudo haber recibido esta solicitud.*no la cancela/)).toBeOnTheScreen();
    await tocar('Volver');

    servidor.alRecibir = null;
    await tocar('Sincronizar ahora');
    await asentar();
    expect(servidor.claves).toHaveLength(2);
    expect(new Set(servidor.claves).size).toBe(1);
    expect(servidor.reservas.size).toBe(1);
  });

  it('si la app se cierra a mitad del envío, al abrirla confirma la misma', async () => {
    const app = await abrirApp();
    const respuesta = diferida();
    servidor.alRecibir = () => respuesta.promesa;
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 1');
    await tocarSinEsperar('Enviar solicitud');
    await asentar();
    await app.unmount();
    respuesta.rechazar(demora());
    servidor.alRecibir = null;

    expect(filas('cola')).toHaveLength(1);
    await abrirApp();
    expect(servidor.reservas.size).toBe(1);
    expect(new Set(servidor.claves).size).toBe(1);
    expect(filas('cola')).toEqual([]);
    expect(screen.getByRole('tab', { name: 'Solicitud' })).toBeOnTheScreen(); // el carrito no la repite
  });

  it('avisa si la tienda ya la tenía y está vencida', async () => {
    await abrirApp();
    servidor.alRecibir = () => Promise.reject(demora());
    await pedirArroz();
    servidor.alRecibir = null;
    servidor.reservas.forEach((r) => (r.estado = ESTADOS.VENCIDA));
    await tocar('Sincronizar ahora');
    await asentar();
    expect(screen.getByText('La tienda ya tenía tu solicitud 1001, pero está Vencida')).toBeOnTheScreen();
    expect(notificaciones.notificarSolicitudRegistrada).not.toHaveBeenCalled();
  });

  it('avisa si el precio cambió mientras esperaba', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    servidor.productos[0].precio = 2;
    await reconectar();
    expect(screen.getByText('Solicitud registrada. Código 1001. El total cambió a $2.00')).toBeOnTheScreen();
  });

  it('una rechazada muestra el motivo, pasa al carrito y sale con otra clave', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    servidor.rechazo = falla('STOCK_INSUFICIENTE', 'No alcanza el stock de Arroz', 409);
    await reconectar();
    expect(screen.getByText('Motivo: No alcanza el stock de Arroz')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Sincronizar ahora' })).toBeNull();

    servidor.rechazo = null;
    await tocar('Pasar al carrito la solicitud 1 × Arroz');
    await asentar();
    expect(filas('cola')).toEqual([]);
    await tocar('Enviar solicitud');
    await asentar();
    expect(servidor.reservas.size).toBe(1);
    expect(new Set(servidor.claves).size).toBe(2);
  });

  it('antes de reemplazar un carrito con productos, pregunta', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    servidor.rechazo = falla('STOCK_INSUFICIENTE', 'No alcanza', 409);
    await reconectar();
    await pestana('Catálogo');
    await tocar('Agregar Leche a la solicitud');
    await pestana('Mis solicitudes, 1');
    await tocar('Pasar al carrito la solicitud 1 × Arroz');
    expect(screen.getByText(/Tu carrito tiene productos/)).toBeOnTheScreen();
    expect(filas('cola')).toHaveLength(1);
  });

  it('descartar pide confirmación y no la envía después', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    await tocar('Descartar la solicitud 1 × Arroz');
    expect(screen.getByText('¿Descartar esta solicitud? Todavía no se envió a la tienda.')).toBeOnTheScreen();
    await tocar('Sí, descartar');
    await asentar();
    await reconectar();
    expect(servidor.claves).toEqual([]);
  });

  it('un rechazo con conexión se explica en el carrito y no queda en la cola', async () => {
    await abrirApp();
    servidor.rechazo = falla('STOCK_INSUFICIENTE', 'No alcanza el stock de Arroz', 409);
    await pedirArroz();
    expect(screen.getByRole('header', { name: 'Tu solicitud' })).toBeOnTheScreen();
    expect(screen.getByText('No alcanza el stock de Arroz')).toBeOnTheScreen();
    expect(filas('cola')).toEqual([]);
    expect(filas('borradores')).toHaveLength(1);
  });

  it('tocar dos veces Enviar crea una sola', async () => {
    await abrirApp();
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 1');
    await act(async () => {
      const { onClick } = boton('Enviar solicitud').props;
      onClick();
      onClick();
    });
    await asentar();
    expect(servidor.reservas.size).toBe(1);
  });

  it('no deja pedir otra vez las unidades que ya esperan, sin cambiar el stock que se ve', async () => {
    await abrirApp();
    await cortar();
    await tocar('Agregar Leche a la solicitud');
    await pestana('Solicitud, 1');
    await tocar('Enviar solicitud');
    await asentar();
    await pestana('Catálogo');
    expect(screen.getByText('1 por enviar')).toBeOnTheScreen();
    expect(boton('Leche: ya agregaste todas las unidades')).toBeDisabled();
  });

  it('si no se puede guardar en el celular lo dice y no la envía', async () => {
    await abrirApp();
    baseReal().exec('ALTER TABLE cola RENAME TO cola_guardada');
    try {
      await pedirArroz();
      expect(screen.getByText(/No se pudo guardar la solicitud en este dispositivo/)).toBeOnTheScreen();
      expect(servidor.claves).toEqual([]);
    } finally {
      baseReal().exec('ALTER TABLE cola_guardada RENAME TO cola');
    }
  });

  it('el carrito sin enviar sigue ahí al volver a abrir la app', async () => {
    const app = await abrirApp();
    await tocar('Agregar Arroz a la solicitud');
    await pestana('Solicitud, 1');
    await fireEvent.changeText(screen.getByLabelText('Nota · opcional'), 'a las 5');
    await asentar();
    await app.unmount();
    await abrirApp();
    await pestana('Solicitud, 1');
    expect(screen.getByLabelText('Nota · opcional').props.value).toBe('a las 5');
  });
});

describe('sesión y cola', () => {
  it('un 401 durante la sincronización cierra la sesión y conserva la cola', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    const { id } = filas('cola')[0];

    const normal = tienda.crearSolicitud.getMockImplementation();
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 401, text: async () => '{}', json: async () => ({}) });
    api.fijarToken('vencido');
    tienda.crearSolicitud.mockImplementation(() => api.pedir('/reservas', { metodo: 'POST' }));
    await reconectar();
    expect(
      screen.getByText(
        'Tu sesión expiró. Inicia sesión de nuevo. Tus solicitudes por enviar siguen guardadas en este dispositivo'
      )
    ).toBeOnTheScreen();
    expect(filas('cola')).toHaveLength(1);
    expect(filas('cache')).toEqual([]);

    tienda.crearSolicitud.mockImplementation(normal);
    await iniciarSesion(ANA);
    expect(servidor.claves).toEqual([id]);
    expect(filas('cola')).toEqual([]);
  });

  it('cerrar sesión durante la sincronización anota el envío y no envía el resto', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    await pedirArroz();
    const respuesta = diferida();
    servidor.alRecibir = () => respuesta.promesa;
    await reconectar();
    expect(screen.getByText('Enviando…')).toBeOnTheScreen();

    await tocar('Cerrar sesión');
    expect(screen.getByText(/Tienes 2 solicitudes por enviar/)).toBeOnTheScreen();
    await tocar('Salir');
    servidor.alRecibir = null;
    await act(async () => respuesta.resolver());
    await asentar();
    expect(servidor.reservas.size).toBe(1);
    expect(filas('cola')).toHaveLength(1);
    expect(notificaciones.notificarSolicitudRegistrada).not.toHaveBeenCalled();
  });

  it('dos cuentas en el mismo celular no se mezclan', async () => {
    await abrirApp();
    await cortar();
    await pedirArroz();
    await pestana('Catálogo');
    await tocar('Agregar Leche a la solicitud'); // y Ana deja algo en su carrito
    await tocar('Cerrar sesión');
    await tocar('Salir');
    await asentar();
    servidor.caido = false;
    await iniciarSesion(LUIS);
    await act(async () => cambiarRed(true));
    await asentar();
    expect(servidor.claves).toEqual([]); // la de Ana no sale con la sesión de Luis
    expect(screen.getByRole('tab', { name: 'Solicitud' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mis solicitudes' })).toBeOnTheScreen();

    await tocar('Cerrar sesión');
    await iniciarSesion(ANA);
    expect(servidor.reservas.size).toBe(1);
    expect(screen.getByRole('tab', { name: 'Solicitud, 1' })).toBeOnTheScreen();
  });

  it('entra con la sesión guardada y la confirma cuando vuelve la red', async () => {
    sesion.confirmarSesion.mockRejectedValue(sinConexion());
    await cortar();
    await abrirApp();
    sesion.confirmarSesion.mockResolvedValue({ ...ANA, nombre: 'Ana María' });
    await reconectar();
    const llamadas = sesion.confirmarSesion.mock.calls.length;
    expect(llamadas).toBeGreaterThanOrEqual(2);
    await act(async () => cambiarRed(true)); // ya confirmada: no pregunta más
    expect(sesion.confirmarSesion).toHaveBeenCalledTimes(llamadas);
  });

  it('al volver la red reintenta avisar los cierres de sesión pendientes, también en el login', async () => {
    await abrirApp(null);
    expect(screen.getByLabelText('Correo')).toBeOnTheScreen();
    const antes = sesion.reintentarCierresPendientes.mock.calls.length;
    await cortar();
    await reconectar();
    expect(sesion.reintentarCierresPendientes).toHaveBeenCalledTimes(antes + 1);
    await volverAPrimerPlano();
    expect(sesion.reintentarCierresPendientes).toHaveBeenCalledTimes(antes + 2);
  });

  it('al desmontar no quedan oyentes de la red', async () => {
    await (await abrirApp()).unmount();
    expect(cuantosOyentes()).toBe(0);
  });
});

describe('escrituras que exigen conexión', () => {
  it('el formulario lo avisa antes de guardar y conserva lo escrito si falla', async () => {
    await abrirApp(ADMIN);
    await cortar();
    await pestana('Clientes');
    await tocar('Registrar cliente de mostrador');
    expect(screen.getByText(/Para guardar esto necesitas conexión/)).toBeOnTheScreen();
    tienda.registrarCliente.mockRejectedValue(sinConexion());
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Marta');
    await fireEvent.changeText(screen.getByLabelText('Teléfono'), '0991234567');
    await tocar('Registrar cliente');
    expect(screen.getByLabelText('Nombre').props.value).toBe('Marta');
  });
});
