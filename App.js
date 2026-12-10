/**
 * App.js — Componente raíz de Mano Dura.
 *
 * Aquí vive TODO el estado de la aplicación (usuario, pantalla, productos,
 * solicitudes, carrito y mensajes) y toda la lógica de negocio (armar el
 * carrito, enviar/editar/eliminar solicitudes, avanzar su estado, entregar con
 * código y ajustar stock).
 *
 * Las pantallas NO modifican los datos directamente: reciben los datos y las
 * funciones por props, y llaman a esas funciones cuando el usuario presiona
 * un botón. Este patrón se conoce como "levantar el estado" (lifting state up).
 *
 * Flujo de cada escritura:
 *   pantalla -> función de App -> validar -> baseDatos (transacción) -> recargar() -> props
 *
 * Hay dos roles: 'cliente' (catálogo, carrito, mis solicitudes) y 'admin'
 * (inicio, solicitudes, inventario, avisos). Cada uno ve su propio menú.
 */
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import MenuInferior from './src/components/MenuInferior';
import Boton from './src/components/ui/Boton';
import EstadoVacio from './src/components/ui/EstadoVacio';
import Etiqueta from './src/components/ui/Etiqueta';
import CarritoScreen from './src/screens/CarritoScreen';
import CuentaScreen from './src/screens/CuentaScreen';
import CatalogoScreen from './src/screens/CatalogoScreen';
import InicioScreen from './src/screens/InicioScreen';
import InventarioScreen from './src/screens/InventarioScreen';
import LoginScreen from './src/screens/LoginScreen';
import NotificacionesPush from './src/screens/NotificacionesPush';
import PublicacionesAPI from './src/screens/PublicacionesAPI';
import SolicitudesAdminScreen from './src/screens/SolicitudesAdminScreen';
import SolicitudesLocales from './src/screens/SolicitudesLocales';
import * as baseDatos from './src/services/baseDatos';
import { ErrorNegocio } from './src/services/errores';
import { ES_WEB, notificarSolicitudRegistrada } from './src/services/notificaciones';
import { COLORES, ESPACIO, LINEA } from './src/theme';
import { ESTADOS, ESTADOS_ACTIVOS, SIGUIENTE_ESTADO } from './src/utils/solicitudes';

// Tiempo que el banner de confirmación queda visible (en milisegundos)
const DURACION_MENSAJE = 3000;

// Traduce un error del servicio a un texto claro para la persona
const mensajeDeError = (e) => {
  if (e instanceof ErrorNegocio) {
    if (e.codigo === 'STOCK_INSUFICIENTE') return 'No hay stock suficiente para alguno de los productos';
    if (e.codigo === 'ESTADO_INVALIDO') return 'La solicitud cambió de estado. Actualiza e intenta de nuevo';
    if (e.codigo === 'CODIGO_INCORRECTO') return 'El código no coincide';
    if (e.codigo === 'NO_ENCONTRADA') return 'La solicitud o el producto ya no existe';
    return e.message;
  }
  console.log('Error inesperado:', e);
  return 'No se pudo guardar. Intenta de nuevo';
};

export default function App() {
  // useState devuelve [valor, funciónParaCambiarlo].
  // Cada vez que se llama a la función "set...", React vuelve a dibujar la pantalla.
  const [usuario, setUsuario] = useState(null); // null = sin sesión | { id, nombre, rol }
  // cliente: 'catalogo' | 'carrito' | 'misSolicitudes'
  // admin: 'inicio' | 'solicitudes' | 'inventario' | 'avisos' | 'publicaciones'
  // ambos: 'cuenta' (barra superior; no es una pestaña del menú)
  const [pantallaActual, setPantallaActual] = useState('catalogo');
  const [productos, setProductos] = useState([]); // Productos guardados en SQLite
  const [solicitudes, setSolicitudes] = useState([]); // Todas las solicitudes (con sus productos)
  const [carrito, setCarrito] = useState({}); // { productoId: cantidad }
  const [nota, setNota] = useState(''); // Nota opcional de la solicitud en curso
  const [editandoId, setEditandoId] = useState(null); // Id de la solicitud que se edita (null = nueva)
  const [guardando, setGuardando] = useState(false); // Evita doble toque mientras se guarda
  const [mensaje, setMensaje] = useState(''); // Confirmación de la última acción
  const [errorSolicitud, setErrorSolicitud] = useState(''); // Error visible en el carrito
  const [errorAdmin, setErrorAdmin] = useState(null); // { solicitudId, texto } del último error del admin
  const [cargando, setCargando] = useState(true); // Abriendo la base de datos
  const [errorBaseDatos, setErrorBaseDatos] = useState(''); // Texto si la base no pudo abrirse

  // El banner se oculta solo después de unos segundos.
  // useEffect se ejecuta cada vez que cambia "mensaje"; la función que devuelve
  // cancela el temporizador anterior si llega un mensaje nuevo antes de tiempo.
  useEffect(() => {
    if (!mensaje) return;
    const temporizador = setTimeout(() => setMensaje(''), DURACION_MENSAJE);
    return () => clearTimeout(temporizador);
  }, [mensaje]);

  /**
   * Vuelve a leer productos y solicitudes de la base de datos.
   * Se llama después de CADA escritura: la base es la única fuente de verdad.
   */
  const recargar = useCallback(async () => {
    const [listaProductos, listaSolicitudes] = await Promise.all([
      baseDatos.listarProductos(),
      baseDatos.listarSolicitudes(),
    ]);
    setProductos(listaProductos);
    setSolicitudes(listaSolicitudes);
  }, []);

  // Abre la base (crea tablas y productos la primera vez) y carga los datos
  const iniciarBaseDatos = useCallback(async () => {
    setCargando(true);
    setErrorBaseDatos('');
    try {
      await baseDatos.abrirBaseDatos();
      await recargar();
    } catch (e) {
      console.log('Error al abrir la base de datos:', e);
      setErrorBaseDatos('No se pudo abrir la base de datos');
    } finally {
      setCargando(false);
    }
  }, [recargar]);

  useEffect(() => {
    iniciarBaseDatos();
  }, [iniciarBaseDatos]);

  // Si el usuario toca la notificación de una solicitud, lo llevamos a Mis solicitudes.
  // Solo aplica a clientes: esa pestaña no existe para el admin.
  // El dato "pantalla" viaja dentro de la notificación (content.data).
  useEffect(() => {
    if (ES_WEB) return;
    const suscripcion = Notifications.addNotificationResponseReceivedListener((respuesta) => {
      const datos = respuesta.notification.request.content.data || {};
      if (datos.pantalla === 'misSolicitudes' && usuario?.rol === 'cliente') {
        setPantallaActual('misSolicitudes');
      }
    });
    return () => suscripcion.remove();
  }, [usuario]);

  // ---------------------------------------------------------------------
  // Datos derivados
  // ---------------------------------------------------------------------

  // Cada cliente ve solo lo suyo; el admin trabaja con la lista completa
  const misSolicitudes = usuario ? solicitudes.filter((s) => s.cliente === usuario.id) : [];
  const pendientes = solicitudes.filter((s) => s.estado === ESTADOS.PENDIENTE).length;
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

  // No se guarda la sesión: al cerrar la app hay que iniciar de nuevo
  // LoginScreen envía la cuenta que coincidió con el correo y la clave escritos
  const iniciarSesion = (cuenta) => {
    setUsuario({ id: cuenta.id, nombre: cuenta.nombre, rol: cuenta.rol });
    setPantallaActual(cuenta.rol === 'admin' ? 'inicio' : 'catalogo');
  };

  const cerrarSesion = () => {
    setUsuario(null);
    setCarrito({});
    setNota('');
    setEditandoId(null);
    setMensaje('');
    setErrorSolicitud('');
    setErrorAdmin(null);
    setPantallaActual('catalogo');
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
      const { codigo } = await baseDatos.crearSolicitud({ cliente: usuario.id, items: itemsCarrito, nota: nota.trim() });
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
    if (!usuario || solicitud.cliente !== usuario.id || solicitud.estado !== ESTADOS.PENDIENTE) return;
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
      await baseDatos.editarSolicitud({ id: editandoId, cliente: usuario.id, items: itemsCarrito, nota: nota.trim() });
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

  // El cliente elimina una solicitud Pendiente suya (la pantalla pide confirmación antes)
  const eliminarMiSolicitud = async (solicitud) => {
    if (!usuario || guardando) return;
    if (solicitud.cliente !== usuario.id || solicitud.estado !== ESTADOS.PENDIENTE) return;

    setGuardando(true);
    try {
      await baseDatos.eliminarSolicitud({ id: solicitud.id, cliente: usuario.id });
      // Si justo la estaba editando, limpiamos el carrito
      if (editandoId === solicitud.id) vaciarCarrito();
      setMensaje('Solicitud eliminada');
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
      baseDatos.avanzarEstado({ id: solicitud.id, desde: solicitud.estado, hacia })
    );
  };

  // Cancela una solicitud activa y devuelve su stock (la fila queda como historial)
  const cancelarSolicitudAdmin = (solicitud) => {
    if (!ESTADOS_ACTIVOS.includes(solicitud.estado)) return Promise.resolve(false);
    return accionAdmin(solicitud, () => baseDatos.cancelarSolicitud(solicitud.id), 'Solicitud cancelada');
  };

  // Entrega solo si está Lista para retirar y el código escrito tiene 4 dígitos
  const entregarSolicitud = (solicitud, codigo) => {
    if (solicitud.estado !== ESTADOS.LISTA) return Promise.resolve(false);
    if (!/^\d{4}$/.test(codigo)) {
      setErrorAdmin({ solicitudId: solicitud.id, texto: 'Escribe el código de 4 dígitos' });
      return Promise.resolve(false);
    }
    return accionAdmin(solicitud, () => baseDatos.entregarSolicitud({ id: solicitud.id, codigo }), 'Solicitud entregada');
  };

  // ---------------------------------------------------------------------
  // Inventario (admin)
  // ---------------------------------------------------------------------

  // Guarda un cambio de inventario y recarga; si falla, avisa con el banner
  const escribirInventario = async (accion) => {
    try {
      await accion();
      await recargar();
    } catch (e) {
      setMensaje(mensajeDeError(e));
    }
  };

  /**
   * Agrega un producto nuevo desde la pantalla de Inventario.
   * "imagen" es la URI de la foto tomada con la cámara (o null si no se tomó foto).
   * "ubicacion" son las coordenadas del depósito (o null si no se registró).
   */
  const agregarProducto = (nombre, precio, stock, imagen, ubicacion) =>
    escribirInventario(() => baseDatos.agregarProducto({ nombre, precio, stock, imagen, ubicacion }));

  // Repone stock: suma 1 unidad al producto seleccionado
  const sumarStock = (producto) => escribirInventario(() => baseDatos.cambiarStock(producto.id, 1));

  // Resta 1 unidad (por ejemplo, un producto roto o vencido). Nunca baja de 0.
  const restarStock = (producto) => escribirInventario(() => baseDatos.cambiarStock(producto.id, -1));

  // Reemplaza el stock por un valor exacto (resultado de un conteo físico)
  const ajustarStock = (productoId, nuevoStock) =>
    escribirInventario(() => baseDatos.fijarStock(productoId, nuevoStock));

  // ---------------------------------------------------------------------
  // Pantallas
  // ---------------------------------------------------------------------

  // Mientras se abre la base de datos (o si falla) no se muestra nada más
  if (cargando || errorBaseDatos) {
    return (
      <View style={styles.pantallas}>
        <View style={styles.centrado}>
          <EstadoVacio
            titulo={cargando ? 'Cargando…' : errorBaseDatos}
            detalle={cargando ? 'Preparando la tienda' : 'Cierra y abre la app, o intenta de nuevo.'}
          >
            {errorBaseDatos ? <Boton texto="Reintentar" onPress={iniciarBaseDatos} /> : null}
          </EstadoVacio>
        </View>
        <StatusBar style="auto" />
      </View>
    );
  }

  // Si no ha iniciado sesión, solo se muestra el login.
  // onLogin recibe la cuenta que coincidió con el correo y la clave escritos.
  if (!usuario) {
    return (
      <View style={styles.pantallas}>
        <LoginScreen onLogin={iniciarSesion} />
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
          { clave: 'avisos', texto: 'Avisos', icono: 'notifications' },
          { clave: 'publicaciones', texto: 'API', icono: 'cloud-download' },
        ]
      : [
          { clave: 'catalogo', texto: 'Catálogo', icono: 'storefront' },
          { clave: 'carrito', texto: 'Solicitud', icono: 'cart', contador: totalEnCarrito },
          { clave: 'misSolicitudes', texto: 'Mis solicitudes', icono: 'receipt' },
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
        />
      );
    } else if (pantallaActual === 'avisos') {
      pantalla = <NotificacionesPush />;
    } else if (pantallaActual === 'publicaciones') {
      pantalla = <PublicacionesAPI />;
    } else {
      pantalla = <InicioScreen solicitudes={solicitudes} productos={productos} />;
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
  } else if (pantallaActual === 'misSolicitudes') {
    pantalla = (
      <SolicitudesLocales
        solicitudes={misSolicitudes}
        onEditar={iniciarEdicion}
        onEliminar={eliminarMiSolicitud}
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
      {/* Barra superior: nombre de la tienda + aviso de web + cerrar sesión */}
      <View style={styles.barraSuperior}>
        <Text style={styles.marca} accessibilityRole="header">
          MANO DURA
        </Text>
        <View style={styles.accionesBarra}>
          {/* En web los datos viven en memoria: avisamos que no se guardan */}
          {Platform.OS === 'web' ? <Etiqueta tono="aviso" texto="Web: no se guarda" /> : null}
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
