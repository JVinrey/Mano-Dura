/**
 * App.js — Componente raíz de Mano Poderosa.
 *
 * Aquí vive TODO el estado de la aplicación (usuario, pantalla, productos,
 * solicitudes, carrito y mensajes) y toda la lógica de la interfaz (armar el
 * carrito, enviar/editar/cancelar solicitudes, avanzar su estado, entregar con
 * código y ajustar stock). Los datos viven en el servidor de Mano Poderosa.
 *
 * Las pantallas NO modifican los datos directamente: reciben los datos y las
 * funciones por props, y llaman a esas funciones cuando el usuario presiona
 * un botón. Este patrón se conoce como "levantar el estado" (lifting state up).
 *
 * Flujo de cada escritura:
 *   pantalla -> función de App -> validar -> tienda (servidor) -> recargar() -> props
 *
 * Hay dos roles: 'cliente' (catálogo, carrito, mis solicitudes, mi cuenta) y
 * 'admin' (inicio, solicitudes, inventario, clientes, avisos, API). Cada uno ve
 * su propio menú. Los datos de la versión 2 (cuenta, clientes, comprobantes) se
 * cargan solo para el rol que los usa.
 */
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import MenuInferior from './src/components/MenuInferior';
import Boton from './src/components/ui/Boton';
import EstadoVacio from './src/components/ui/EstadoVacio';
import CarritoScreen from './src/screens/CarritoScreen';
import ClientesAdminScreen from './src/screens/ClientesAdminScreen';
import CuentaScreen from './src/screens/CuentaScreen';
import CatalogoScreen from './src/screens/CatalogoScreen';
import InicioScreen from './src/screens/InicioScreen';
import InventarioScreen from './src/screens/InventarioScreen';
import LoginScreen from './src/screens/LoginScreen';
import MiCuentaScreen from './src/screens/MiCuentaScreen';
import NotificacionesPush from './src/screens/NotificacionesPush';
import PublicacionesAPI from './src/screens/PublicacionesAPI';
import SolicitudesAdminScreen from './src/screens/SolicitudesAdminScreen';
import SolicitudesLocales from './src/screens/SolicitudesLocales';
import { alSesionExpirada } from './src/services/api';
import { mensajeDeError } from './src/services/errores';
import { ES_WEB, notificarSolicitudRegistrada } from './src/services/notificaciones';
import * as sesion from './src/services/sesion';
import * as tienda from './src/services/tienda';
import { COLORES, ESPACIO, LINEA } from './src/theme';
import { ESTADOS_PAGO, validarMontoPagado } from './src/utils/cuenta';
import { ESTADOS, ESTADOS_ACTIVOS, SIGUIENTE_ESTADO, totalSolicitud } from './src/utils/solicitudes';

// Tiempo que el banner de confirmación queda visible (en milisegundos)
const DURACION_MENSAJE = 3000;

// Estados en los que el cliente todavía puede cancelar su solicitud
const CANCELABLES_CLIENTE = [ESTADOS.PENDIENTE, ESTADOS.EN_PREPARACION];

export default function App() {
  // useState devuelve [valor, funciónParaCambiarlo].
  // Cada vez que se llama a la función "set...", React vuelve a dibujar la pantalla.
  const [usuario, setUsuario] = useState(null); // null = sin sesión | { id, nombre, rol, correo, clienteId }
  // cliente: 'catalogo' | 'carrito' | 'misSolicitudes' | 'miCuenta'
  // admin: 'inicio' | 'solicitudes' | 'inventario' | 'clientes' | 'avisos' | 'publicaciones'
  // ambos: 'cuenta' (barra superior; no es una pestaña del menú)
  const [pantallaActual, setPantallaActual] = useState('catalogo');
  const [productos, setProductos] = useState([]); // Productos del servidor
  const [solicitudes, setSolicitudes] = useState([]); // Todas las solicitudes (con sus productos)
  const [carrito, setCarrito] = useState({}); // { productoId: cantidad }
  const [nota, setNota] = useState(''); // Nota opcional de la solicitud en curso
  const [editandoId, setEditandoId] = useState(null); // Id de la solicitud que se edita (null = nueva)
  const [guardando, setGuardando] = useState(false); // Evita doble toque mientras se guarda
  const [mensaje, setMensaje] = useState(''); // Confirmación de la última acción
  const [errorSolicitud, setErrorSolicitud] = useState(''); // Error visible en el carrito
  const [errorAdmin, setErrorAdmin] = useState(null); // { solicitudId, texto } del último error del admin
  const [cargando, setCargando] = useState(true); // Restaurando la sesión o leyendo datos del servidor
  const [errorCarga, setErrorCarga] = useState(''); // Texto si no se pudo hablar con el servidor
  const [avisoLogin, setAvisoLogin] = useState(''); // Aviso en el login (por ejemplo, sesión expirada)
  // ---- Versión 2: deuda, comprobantes y clientes ----
  const [cuenta, setCuenta] = useState(null); // Cliente: { deuda, limiteCredito, movimientos }
  const [comprobantes, setComprobantes] = useState([]); // Cliente: los suyos. Admin: todos
  const [clientes, setClientes] = useState([]); // Admin: clientes con su deuda
  const [vistaClientes, setVistaClientes] = useState('clientes'); // Admin: chip 'clientes' | 'comprobantes'
  const [clienteAbiertoId, setClienteAbiertoId] = useState(null); // Admin: detalle abierto (null = lista)
  const [clienteDetalle, setClienteDetalle] = useState(null); // Admin: detalle con movimientos
  const [errorDetalle, setErrorDetalle] = useState(''); // Admin: error al leer el detalle

  // recargar() necesita saber el rol y el cliente abierto sin volver a crearse en cada
  // render: se guardan también en referencias (useRef no provoca nuevos renders).
  const usuarioRef = useRef(null);
  const clienteAbiertoRef = useRef(null);

  // El banner se oculta solo después de unos segundos.
  // useEffect se ejecuta cada vez que cambia "mensaje"; la función que devuelve
  // cancela el temporizador anterior si llega un mensaje nuevo antes de tiempo.
  useEffect(() => {
    if (!mensaje) return;
    const temporizador = setTimeout(() => setMensaje(''), DURACION_MENSAJE);
    return () => clearTimeout(temporizador);
  }, [mensaje]);

  /**
   * Vuelve a leer productos y solicitudes del servidor.
   * Se llama después de CADA escritura: el servidor es la única fuente de verdad.
   */
  const recargar = useCallback(async () => {
    const cuentaActual = usuarioRef.current;
    const esAdmin = cuentaActual?.rol === 'admin';
    // El cliente lee su cuenta solo si su usuario tiene un cliente asociado
    const conCuenta = cuentaActual?.rol === 'cliente' && cuentaActual.clienteId;
    const abierto = esAdmin ? clienteAbiertoRef.current : null;
    const [listaProductos, listaSolicitudes, listaPagos, extra, detalle] = await Promise.all([
      tienda.listarProductos(),
      tienda.listarSolicitudes(),
      esAdmin || conCuenta ? tienda.listarPagos() : Promise.resolve([]),
      esAdmin ? tienda.listarClientes() : conCuenta ? tienda.obtenerMiCuenta() : Promise.resolve(null),
      abierto ? tienda.obtenerCliente(abierto) : Promise.resolve(null),
    ]);
    setProductos(listaProductos);
    setSolicitudes(listaSolicitudes);
    setComprobantes(listaPagos);
    if (esAdmin) {
      setClientes(extra);
      if (abierto && clienteAbiertoRef.current === abierto) setClienteDetalle(detalle);
    } else {
      setCuenta(extra);
    }
  }, []);

  // Guarda el usuario en estado y en la referencia que usa recargar()
  const fijarUsuario = (cuentaUsuario) => {
    usuarioRef.current = cuentaUsuario;
    setUsuario(cuentaUsuario);
  };

  // Deja la app sin sesión y sin datos (logout o token vencido)
  const limpiarEstado = useCallback(() => {
    usuarioRef.current = null;
    clienteAbiertoRef.current = null;
    setUsuario(null);
    setCuenta(null);
    setComprobantes([]);
    setClientes([]);
    setVistaClientes('clientes');
    setClienteAbiertoId(null);
    setClienteDetalle(null);
    setErrorDetalle('');
    setProductos([]);
    setSolicitudes([]);
    setCarrito({});
    setNota('');
    setEditandoId(null);
    setMensaje('');
    setErrorSolicitud('');
    setErrorAdmin(null);
    setErrorCarga('');
    setPantallaActual('catalogo');
  }, []);

  // Pasa a la pantalla inicial del rol
  const entrar = (cuentaUsuario) => {
    fijarUsuario(cuentaUsuario);
    setAvisoLogin('');
    setPantallaActual(cuentaUsuario.rol === 'admin' ? 'inicio' : 'catalogo');
  };

  // Lee los datos del servidor mostrando "Cargando…" (o el error con Reintentar)
  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setErrorCarga('');
    try {
      await recargar();
    } catch (e) {
      // Si la sesión expiró, el login ya se muestra con su aviso
      if (e.codigo !== 'SESION_EXPIRADA') setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [recargar]);

  // Al abrir la app: recupera la sesión guardada (si hay) y carga los datos
  const iniciarApp = useCallback(async () => {
    setCargando(true);
    setErrorCarga('');
    try {
      const cuentaGuardada = await sesion.restaurarSesion();
      if (cuentaGuardada) {
        usuarioRef.current = cuentaGuardada;
        setUsuario(cuentaGuardada);
        setPantallaActual(cuentaGuardada.rol === 'admin' ? 'inicio' : 'catalogo');
        await recargar();
      }
    } catch (e) {
      if (e.codigo !== 'SESION_EXPIRADA') setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [recargar]);

  useEffect(() => {
    iniciarApp();
  }, [iniciarApp]);

  // Si el servidor rechaza el token (401), se cierra la sesión y se vuelve al login
  useEffect(
    () =>
      alSesionExpirada(() => {
        sesion.borrarSesionGuardada();
        limpiarEstado();
        setAvisoLogin('Tu sesión expiró. Inicia sesión de nuevo');
      }),
    [limpiarEstado]
  );

  // Si el usuario toca una notificación, lo llevamos a la pantalla que corresponde.
  // - Aviso local "Solicitud registrada": data.pantalla = 'misSolicitudes' (cliente).
  // - Avisos del servidor: data.tipo = 'reserva_lista' (cliente) o 'reserva_nueva' (admin).
  useEffect(() => {
    if (ES_WEB) return;
    const suscripcion = Notifications.addNotificationResponseReceivedListener((respuesta) => {
      const datos = respuesta.notification.request.content.data || {};
      const paraCliente = datos.pantalla === 'misSolicitudes' || datos.tipo === 'reserva_lista';
      if (paraCliente && usuario?.rol === 'cliente') {
        setPantallaActual('misSolicitudes');
        recargar().catch(() => {});
      } else if (datos.tipo === 'reserva_nueva' && usuario?.rol === 'admin') {
        setPantallaActual('solicitudes');
        recargar().catch(() => {});
      } else if (datos.tipo === 'pago_nuevo' && usuario?.rol === 'admin') {
        setVistaClientes('comprobantes');
        setPantallaActual('clientes');
        recargar().catch(() => {});
      } else if ((datos.tipo === 'pago_aprobado' || datos.tipo === 'pago_rechazado') && usuario?.rol === 'cliente') {
        setPantallaActual('miCuenta');
        recargar().catch(() => {});
      }
    });
    return () => suscripcion.remove();
  }, [usuario, recargar]);

  // ---------------------------------------------------------------------
  // Datos derivados
  // ---------------------------------------------------------------------

  // Cada cliente ve solo lo suyo; el admin trabaja con la lista completa
  // (el servidor ya devuelve al cliente solo las suyas; el filtro es una protección extra)
  const misSolicitudes = usuario ? solicitudes.filter((s) => s.cliente === usuario.clienteId) : [];
  const pendientes = solicitudes.filter((s) => s.estado === ESTADOS.PENDIENTE).length;
  const comprobantesPorAprobar = comprobantes.filter((p) => p.estado === ESTADOS_PAGO.POR_APROBAR).length;
  const totalEnCarrito = Object.values(carrito).reduce((suma, cantidad) => suma + cantidad, 0);
  const itemsCarrito = Object.keys(carrito).map((productoId) => ({
    productoId,
    cantidad: carrito[productoId],
  }));

  // Unidades que el cliente puede pedir de un producto. Al editar, las unidades
  // que ya tenía apartadas la solicitud cuentan como disponibles.
  const disponibleParaCarrito = (producto) => {
    const original = editandoId ? solicitudes.find((s) => s.id === editandoId) : null;
    const yaApartadas = original
      ? original.items.filter((i) => i.productoId === producto.id).reduce((suma, i) => suma + i.cantidad, 0)
      : 0;
    return producto.stock + yaApartadas;
  };

  // ---------------------------------------------------------------------
  // Sesión
  // ---------------------------------------------------------------------

  // LoginScreen ya validó la cuenta con el servidor y envía el usuario.
  // La sesión queda guardada (sesion.js): al volver a abrir la app se recupera.
  // Si la cuenta se acaba de crear y quedó vinculada a un cliente de mostrador, se avisa.
  const iniciarSesion = (cuentaUsuario, { clienteVinculado = false } = {}) => {
    entrar(cuentaUsuario);
    if (clienteVinculado) setMensaje('Tu cuenta quedó vinculada a tu historial en la tienda');
    cargarDatos();
  };

  // Borra el token (y da de baja el aviso push) y vuelve al login
  const cerrarSesion = async () => {
    limpiarEstado();
    await sesion.cerrarSesion();
  };

  // ---------------------------------------------------------------------
  // Carrito (cliente)
  // ---------------------------------------------------------------------

  // Suma 1 unidad al carrito, sin pasar del stock disponible
  const agregarAlCarrito = (producto) => {
    const enCarrito = carrito[producto.id] || 0;
    if (enCarrito >= disponibleParaCarrito(producto)) {
      setErrorSolicitud(`No hay más unidades de ${producto.nombre}`);
      return;
    }
    setErrorSolicitud('');
    setCarrito({ ...carrito, [producto.id]: enCarrito + 1 });
  };

  const quitarDelCarrito = (productoId) => {
    // Copiamos el objeto y quitamos la clave (nunca se modifica el estado directo)
    const copia = { ...carrito };
    delete copia[productoId];
    setCarrito(copia);
    setErrorSolicitud('');
  };

  // Cambia la cantidad de un producto del carrito (0 o menos lo quita)
  const cambiarCantidad = (productoId, cantidad) => {
    if (cantidad <= 0) {
      quitarDelCarrito(productoId);
      return;
    }
    const producto = productos.find((p) => p.id === productoId);
    if (producto && cantidad > disponibleParaCarrito(producto)) {
      setErrorSolicitud(`Solo hay ${disponibleParaCarrito(producto)} unidades de ${producto.nombre}`);
      return;
    }
    setErrorSolicitud('');
    setCarrito({ ...carrito, [productoId]: cantidad });
  };

  const vaciarCarrito = () => {
    setCarrito({});
    setNota('');
    setEditandoId(null);
    setErrorSolicitud('');
  };

  // Revisa cantidades contra el stock. Devuelve el texto del problema o '' si todo está bien.
  const validarCarrito = () => {
    if (itemsCarrito.length === 0) return 'Agrega al menos un producto';
    for (const i of itemsCarrito) {
      const producto = productos.find((p) => p.id === i.productoId);
      if (!producto) return 'Uno de los productos ya no existe';
      if (i.cantidad > disponibleParaCarrito(producto)) {
        return `Solo hay ${disponibleParaCarrito(producto)} unidades de ${producto.nombre}`;
      }
    }
    return '';
  };

  // ---------------------------------------------------------------------
  // Solicitudes (cliente)
  // ---------------------------------------------------------------------

  /**
   * Envía el carrito como solicitud nueva.
   * Regla del taller: la notificación local va SOLO después de guardar con
   * éxito; con carrito vacío o con error no se guarda nada ni se avisa.
   */
  const enviarSolicitud = async () => {
    if (!usuario || guardando) return;
    const problema = validarCarrito();
    if (problema) {
      setErrorSolicitud(problema);
      return;
    }

    setGuardando(true);
    try {
      const { codigo } = await tienda.crearSolicitud({ items: itemsCarrito, nota: nota.trim() });
      setCarrito({});
      setNota('');
      setErrorSolicitud('');
      setMensaje(`Solicitud registrada. Código ${codigo}`);
      await recargar();
      setPantallaActual('misSolicitudes');
      notificarSolicitudRegistrada(codigo);
    } catch (e) {
      setErrorSolicitud(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  // Carga una solicitud Pendiente en el carrito para modificarla
  const iniciarEdicion = (solicitud) => {
    if (!usuario || solicitud.cliente !== usuario.clienteId || solicitud.estado !== ESTADOS.PENDIENTE) return;
    const nuevoCarrito = {};
    solicitud.items.forEach((i) => {
      nuevoCarrito[i.productoId] = i.cantidad;
    });
    setCarrito(nuevoCarrito);
    setNota(solicitud.nota || '');
    setEditandoId(solicitud.id);
    setErrorSolicitud('');
    setPantallaActual('carrito');
  };

  const guardarEdicion = async () => {
    if (!usuario || guardando || !editandoId) return;
    const problema = validarCarrito();
    if (problema) {
      setErrorSolicitud(problema);
      return;
    }

    setGuardando(true);
    try {
      await tienda.editarSolicitud({ id: editandoId, items: itemsCarrito, nota: nota.trim() });
      vaciarCarrito();
      setMensaje('Cambios guardados');
      await recargar();
      setPantallaActual('misSolicitudes');
    } catch (e) {
      setErrorSolicitud(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  // Descarta la edición y deja el carrito vacío
  const cancelarEdicion = () => {
    vaciarCarrito();
    setPantallaActual('misSolicitudes');
  };

  // El cliente cancela una solicitud suya mientras está Pendiente o En preparación
  // (la pantalla pide confirmación antes). El servidor devuelve el stock.
  const cancelarMiSolicitud = async (solicitud) => {
    if (!usuario || guardando) return;
    if (solicitud.cliente !== usuario.clienteId || !CANCELABLES_CLIENTE.includes(solicitud.estado)) return;

    setGuardando(true);
    try {
      await tienda.cancelarSolicitud(solicitud.id);
      // Si justo la estaba editando, limpiamos el carrito
      if (editandoId === solicitud.id) vaciarCarrito();
      setMensaje('Solicitud cancelada');
      await recargar();
    } catch (e) {
      setMensaje(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  // ---------------------------------------------------------------------
  // Solicitudes (admin)
  // ---------------------------------------------------------------------

  // Ejecuta una acción del admin: valida el rol, guarda, recarga y muestra el error si falla
  const accionAdmin = async (solicitud, accion, exito) => {
    if (usuario?.rol !== 'admin' || guardando) return false;
    setGuardando(true);
    setErrorAdmin(null);
    try {
      await accion();
      if (exito) setMensaje(exito);
      await recargar();
      return true;
    } catch (e) {
      setErrorAdmin({ solicitudId: solicitud.id, texto: mensajeDeError(e) });
      return false;
    } finally {
      setGuardando(false);
    }
  };

  // Pendiente -> En preparación -> Lista para retirar (sin saltos)
  const avanzarSolicitud = (solicitud) => {
    const hacia = SIGUIENTE_ESTADO[solicitud.estado];
    // Entregada se hace con el código, no con este botón
    if (!hacia || hacia === ESTADOS.ENTREGADA) return Promise.resolve(false);
    return accionAdmin(solicitud, () =>
      tienda.avanzarEstado({ id: solicitud.id, hacia })
    );
  };

  // Cancela una solicitud activa y devuelve su stock (la fila queda como historial)
  const cancelarSolicitudAdmin = (solicitud) => {
    if (!ESTADOS_ACTIVOS.includes(solicitud.estado)) return Promise.resolve(false);
    return accionAdmin(solicitud, () => tienda.cancelarSolicitud(solicitud.id), 'Solicitud cancelada');
  };

  // Entrega solo si está Lista para retirar y el código escrito tiene 4 dígitos.
  // El servidor valida el código (el admin no lo ve) y registra la forma de pago.
  // Con pago "parcial", montoPagadoTexto debe ser mayor que 0 y menor que el total.
  const entregarSolicitud = (solicitud, codigo, formaPago, montoPagadoTexto = '') => {
    if (solicitud.estado !== ESTADOS.LISTA) return Promise.resolve(false);
    if (!/^\d{4}$/.test(codigo)) {
      setErrorAdmin({ solicitudId: solicitud.id, texto: 'Escribe el código de 4 dígitos' });
      return Promise.resolve(false);
    }
    let montoPagado = null;
    if (formaPago === 'parcial') {
      const total = solicitud.total || totalSolicitud(solicitud);
      const { valor, error } = validarMontoPagado(montoPagadoTexto, total);
      if (error) {
        setErrorAdmin({ solicitudId: solicitud.id, texto: error });
        return Promise.resolve(false);
      }
      montoPagado = valor;
    }
    return accionAdmin(
      solicitud,
      () => tienda.entregarSolicitud({ id: solicitud.id, codigo, formaPago, montoPagado }),
      'Solicitud entregada'
    );
  };

  // ---------------------------------------------------------------------
  // Versión 2: cuenta, comprobantes y clientes
  // ---------------------------------------------------------------------

  /**
   * Ejecuta una escritura de la versión 2: valida el rol, guarda, recarga y
   * devuelve '' si salió bien o el texto del error (la pantalla lo muestra).
   */
  const accionCuenta = async (rol, accion, exito) => {
    if (usuario?.rol !== rol) return 'No tienes permiso para esta acción';
    if (guardando) return 'Espera a que termine la operación anterior';
    setGuardando(true);
    try {
      await accion();
      if (exito) setMensaje(exito);
    } catch (e) {
      setGuardando(false);
      return mensajeDeError(e);
    }
    try {
      await recargar();
    } catch (e) {
      // Ya se guardó: solo falló la lectura posterior
      setMensaje(`${exito || 'Guardado'}. No se pudo actualizar la lista: ${mensajeDeError(e)}`);
    } finally {
      setGuardando(false);
    }
    return '';
  };

  // Cliente: sube un comprobante (queda Por aprobar; la deuda no cambia todavía)
  const subirComprobante = ({ imagen, monto, nota }) =>
    accionCuenta('cliente', () => tienda.subirComprobante({ imagen, monto, nota }), 'Comprobante enviado. Queda por aprobar');

  // Admin: registra un cliente de mostrador
  const registrarCliente = ({ nombre, telefono }) =>
    accionCuenta('admin', () => tienda.registrarCliente({ nombre, telefono }), `Cliente registrado: ${nombre}`);

  // Admin: abre el detalle de un cliente dentro de la pestaña Clientes
  const abrirCliente = async (id) => {
    clienteAbiertoRef.current = id;
    setClienteAbiertoId(id);
    setClienteDetalle(null);
    setErrorDetalle('');
    try {
      const detalle = await tienda.obtenerCliente(id);
      if (clienteAbiertoRef.current === id) setClienteDetalle(detalle);
    } catch (e) {
      if (clienteAbiertoRef.current === id) setErrorDetalle(mensajeDeError(e));
    }
  };

  const cerrarCliente = () => {
    clienteAbiertoRef.current = null;
    setClienteAbiertoId(null);
    setClienteDetalle(null);
    setErrorDetalle('');
  };

  // Admin: límite de crédito del cliente abierto (null = valor por defecto)
  const cambiarLimite = (limite) =>
    accionCuenta('admin', () => tienda.cambiarLimiteCredito(clienteAbiertoId, limite), 'Límite de crédito actualizado');

  // Admin: cargo directo (venta fiada en mostrador)
  const anotarCargo = ({ monto, descripcion }) =>
    accionCuenta('admin', () => tienda.anotarCargo(clienteAbiertoId, { monto, descripcion }), 'Cargo anotado');

  // Admin: ajuste con signo (corrección)
  const registrarAjuste = ({ monto, descripcion }) =>
    accionCuenta('admin', () => tienda.registrarAjuste(clienteAbiertoId, { monto, descripcion }), 'Ajuste registrado');

  // Admin: aprueba o rechaza un comprobante
  const aprobarComprobante = (comprobante) =>
    accionCuenta('admin', () => tienda.aprobarPago(comprobante.id), 'Comprobante aprobado');

  const rechazarComprobante = (comprobante, motivo) =>
    accionCuenta('admin', () => tienda.rechazarPago(comprobante.id, motivo), 'Comprobante rechazado');

  // Inicio -> Clientes, chip Comprobantes
  const verComprobantes = () => {
    setVistaClientes('comprobantes');
    setPantallaActual('clientes');
  };

  // ---------------------------------------------------------------------
  // Inventario (admin)
  // ---------------------------------------------------------------------

  // Guarda un cambio de inventario y recarga; si falla, avisa con el banner.
  // Devuelve true si se guardó.
  const escribirInventario = async (accion) => {
    try {
      await accion();
      await recargar();
      return true;
    } catch (e) {
      setMensaje(mensajeDeError(e));
      recargar().catch(() => {}); // Muestra el stock real aunque la acción falló
      return false;
    }
  };

  /**
   * Agrega un producto nuevo desde la pantalla de Inventario.
   * "imagen" es la URI de la foto tomada con la cámara (o null si no se tomó foto).
   * "ubicacion" son las coordenadas del depósito (o null si no se registró).
   */
  const agregarProducto = (nombre, precio, stock, imagen, ubicacion) =>
    escribirInventario(async () => {
      const { imagenSubida } = await tienda.agregarProducto({ nombre, precio, stock, imagen, ubicacion });
      if (imagen && !imagenSubida) setMensaje('Producto creado, pero no se pudo subir la foto');
    });

  // Repone stock: suma 1 unidad al producto seleccionado
  const sumarStock = (producto) => escribirInventario(() => tienda.cambiarStock(producto.id, 1));

  // Resta 1 unidad (por ejemplo, un producto roto o vencido). Nunca baja de 0.
  const restarStock = (producto) => escribirInventario(() => tienda.cambiarStock(producto.id, -1));

  // Reemplaza el stock por un valor exacto (resultado de un conteo físico)
  const ajustarStock = (productoId, nuevoStock) =>
    escribirInventario(() => tienda.fijarStock(productoId, nuevoStock));

  // ---------------------------------------------------------------------
  // Pantallas
  // ---------------------------------------------------------------------

  // Mientras se conecta con el servidor (o si falla) no se muestra nada más
  if (cargando || errorCarga) {
    return (
      <View style={styles.pantallas}>
        <View style={styles.centrado}>
          <EstadoVacio
            titulo={cargando ? 'Cargando…' : errorCarga}
            detalle={
              cargando
                ? 'Conectando con la tienda. La primera vez puede tardar hasta un minuto.'
                : 'Revisa tu conexión e intenta de nuevo.'
            }
          >
            {errorCarga ? (
              <View style={styles.accionesError}>
                <Boton texto="Reintentar" onPress={usuario ? cargarDatos : iniciarApp} />
                {usuario ? <Boton texto="Salir" variante="secundario" onPress={cerrarSesion} /> : null}
              </View>
            ) : null}
          </EstadoVacio>
        </View>
        <StatusBar style="auto" />
      </View>
    );
  }

  // Si no ha iniciado sesión, solo se muestra el login.
  // onLogin recibe el usuario que devolvió el servidor.
  if (!usuario) {
    return (
      <View style={styles.pantallas}>
        <LoginScreen onLogin={iniciarSesion} aviso={avisoLogin} />
        <StatusBar style="auto" />
      </View>
    );
  }

  // Opciones del menú según el rol. "icono" es el nombre base de Ionicons
  // (el menú usa la variante "-outline" cuando la opción no está activa).
  const opciones =
    usuario.rol === 'admin'
      ? [
          { clave: 'inicio', texto: 'Inicio', icono: 'home' },
          { clave: 'solicitudes', texto: 'Solicitudes', icono: 'clipboard', contador: pendientes },
          { clave: 'inventario', texto: 'Inventario', icono: 'cube' },
          { clave: 'clientes', texto: 'Clientes', icono: 'people', contador: comprobantesPorAprobar },
          { clave: 'avisos', texto: 'Avisos', icono: 'notifications' },
          { clave: 'publicaciones', texto: 'API', icono: 'cloud-download' },
        ]
      : [
          { clave: 'catalogo', texto: 'Catálogo', icono: 'storefront' },
          { clave: 'carrito', texto: 'Solicitud', icono: 'cart', contador: totalEnCarrito },
          { clave: 'misSolicitudes', texto: 'Mis solicitudes', icono: 'receipt' },
          { clave: 'miCuenta', texto: 'Mi cuenta', icono: 'wallet' },
        ];

  // Navegación simple: según pantallaActual decidimos qué pantalla mostrar
  // y le pasamos por props los datos y funciones que necesita.
  // Cuenta se abre desde la barra superior y vale para los dos roles.
  let pantalla;
  if (pantallaActual === 'cuenta') {
    pantalla = <CuentaScreen usuarioId={usuario.id} nombreSesion={usuario.nombre} />;
  } else if (usuario.rol === 'admin') {
    if (pantallaActual === 'solicitudes') {
      pantalla = (
        <SolicitudesAdminScreen
          solicitudes={solicitudes}
          errorAdmin={errorAdmin}
          guardando={guardando}
          mensaje={mensaje}
          onCerrarMensaje={() => setMensaje('')}
          onAvanzar={avanzarSolicitud}
          onCancelar={cancelarSolicitudAdmin}
          onEntregar={entregarSolicitud}
        />
      );
    } else if (pantallaActual === 'inventario') {
      pantalla = (
        <InventarioScreen
          productos={productos}
          onAgregar={agregarProducto}
          onSumarStock={sumarStock}
          onRestarStock={restarStock}
          onAjustarStock={ajustarStock}
          mensaje={mensaje}
          onCerrarMensaje={() => setMensaje('')}
        />
      );
    } else if (pantallaActual === 'clientes') {
      pantalla = (
        <ClientesAdminScreen
          vista={vistaClientes}
          onCambiarVista={setVistaClientes}
          clientes={clientes}
          comprobantes={comprobantes}
          clienteAbiertoId={clienteAbiertoId}
          clienteDetalle={clienteDetalle}
          errorDetalle={errorDetalle}
          guardando={guardando}
          mensaje={mensaje}
          onCerrarMensaje={() => setMensaje('')}
          onAbrirCliente={abrirCliente}
          onCerrarCliente={cerrarCliente}
          onReintentarDetalle={() => abrirCliente(clienteAbiertoId)}
          onRegistrarCliente={registrarCliente}
          onCambiarLimite={cambiarLimite}
          onAnotarCargo={anotarCargo}
          onRegistrarAjuste={registrarAjuste}
          onAprobarComprobante={aprobarComprobante}
          onRechazarComprobante={rechazarComprobante}
        />
      );
    } else if (pantallaActual === 'avisos') {
      pantalla = <NotificacionesPush onTokenObtenido={sesion.registrarTokenPush} />;
    } else if (pantallaActual === 'publicaciones') {
      pantalla = <PublicacionesAPI />;
    } else {
      pantalla = (
        <InicioScreen
          solicitudes={solicitudes}
          productos={productos}
          comprobantesPorAprobar={comprobantesPorAprobar}
          onVerComprobantes={verComprobantes}
        />
      );
    }
  } else if (pantallaActual === 'carrito') {
    pantalla = (
      <CarritoScreen
        productos={productos}
        carrito={carrito}
        nota={nota}
        onCambiarNota={setNota}
        editandoId={editandoId}
        errorSolicitud={errorSolicitud}
        guardando={guardando}
        disponibleDe={disponibleParaCarrito}
        onCambiarCantidad={cambiarCantidad}
        onQuitar={quitarDelCarrito}
        onEnviar={enviarSolicitud}
        onGuardarEdicion={guardarEdicion}
        onCancelarEdicion={cancelarEdicion}
        onVerCatalogo={() => setPantallaActual('catalogo')}
      />
    );
  } else if (pantallaActual === 'miCuenta') {
    pantalla = (
      <MiCuentaScreen
        cuenta={cuenta}
        comprobantes={comprobantes}
        onSubirComprobante={subirComprobante}
        guardando={guardando}
        mensaje={mensaje}
        onCerrarMensaje={() => setMensaje('')}
      />
    );
  } else if (pantallaActual === 'misSolicitudes') {
    pantalla = (
      <SolicitudesLocales
        solicitudes={misSolicitudes}
        onEditar={iniciarEdicion}
        onCancelar={cancelarMiSolicitud}
        mensaje={mensaje}
        onCerrarMensaje={() => setMensaje('')}
        guardando={guardando}
      />
    );
  } else {
    pantalla = (
      <CatalogoScreen
        productos={productos}
        carrito={carrito}
        disponibleDe={disponibleParaCarrito}
        onAgregar={agregarAlCarrito}
        mensaje={mensaje}
        onCerrarMensaje={() => setMensaje('')}
      />
    );
  }

  return (
    <View style={styles.pantallas}>
      {/* Barra superior: nombre de la tienda + cuenta + cerrar sesión */}
      <View style={styles.barraSuperior}>
        <Text style={styles.marca} accessibilityRole="header">
          MANO PODEROSA
        </Text>
        <View style={styles.accionesBarra}>
          <Boton
            texto="Cuenta"
            variante="fantasma"
            compacto
            onPress={() => setPantallaActual('cuenta')}
            accessibilityLabel="Abrir cuenta, perfil y token"
          />
          <Boton texto="Salir" variante="fantasma" compacto onPress={cerrarSesion} accessibilityLabel="Cerrar sesión" />
        </View>
      </View>

      {/* Contenido de la pantalla elegida */}
      <View style={styles.contenido}>{pantalla}</View>

      {/* Barra inferior: al presionar una opción cambia pantallaActual */}
      <MenuInferior opciones={opciones} actual={pantallaActual} onCambiar={setPantallaActual} />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  pantallas: {
    flex: 1, // Ocupa toda la pantalla
    backgroundColor: COLORES.fondo,
  },
  centrado: {
    flex: 1,
    justifyContent: 'center',
  },
  accionesError: {
    gap: ESPACIO.sm,
  },
  barraSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 40, // Espacio para que el contenido no quede debajo de la barra de estado
    paddingBottom: ESPACIO.xs,
    paddingLeft: ESPACIO.xl,
    paddingRight: ESPACIO.md,
    borderBottomWidth: LINEA,
    borderBottomColor: COLORES.borde,
  },
  accionesBarra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.sm,
  },
  marca: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3, // Letras separadas: se lee como un logotipo
    color: COLORES.texto,
  },
  contenido: {
    flex: 1, // Ocupa todo el espacio que deja libre el menú inferior
  },
});
