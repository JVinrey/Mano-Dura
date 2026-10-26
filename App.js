/**
 * App.js — Componente raíz de Mano Dura.
 *
 * Aquí vive TODO el estado de la aplicación (usuario, pantalla, productos,
 * reservas y mensaje) y toda la lógica de negocio (reservar, entregar,
 * cancelar, agregar productos y ajustar stock).
 *
 * Las pantallas NO modifican los datos directamente: reciben los datos y las
 * funciones por props, y llaman a esas funciones cuando el usuario presiona
 * un botón. Este patrón se conoce como "levantar el estado" (lifting state up).
 */
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import MenuInferior from './src/components/MenuInferior';
import { PRODUCTOS_INICIALES } from './src/data/productos';
import CatalogoScreen from './src/screens/CatalogoScreen';
import InventarioScreen from './src/screens/InventarioScreen';
import LoginScreen from './src/screens/LoginScreen';
import NotificacionesPush from './src/screens/NotificacionesPush';
import ReservasScreen from './src/screens/ReservasScreen';
import SensoresScreen from './src/screens/SensoresScreen';
import Boton from './src/components/ui/Boton';
import { ES_WEB, notificarReservaExitosa } from './src/services/notificaciones';
import { COLORES, ESPACIO, LINEA } from './src/theme';

// Tiempo que el banner de confirmación queda visible (en milisegundos)
const DURACION_MENSAJE = 3000;

export default function App() {
  // useState devuelve [valor, funciónParaCambiarlo].
  // Cada vez que se llama a la función "set...", React vuelve a dibujar la pantalla.
  const [usuarioAutenticado, setUsuarioAutenticado] = useState(false); // ¿Inició sesión?
  const [pantallaActual, setPantallaActual] = useState('catalogo'); // 'catalogo' | 'reservas' | 'inventario' | 'sensores' | 'notificaciones'
  const [productos, setProductos] = useState(PRODUCTOS_INICIALES); // Lista de productos
  const [reservas, setReservas] = useState([]); // Lista de reservas (empieza vacía)
  const [mensaje, setMensaje] = useState(''); // Confirmación de la última reserva

  // El banner se oculta solo después de unos segundos.
  // useEffect se ejecuta cada vez que cambia "mensaje"; la función que devuelve
  // cancela el temporizador anterior si llega un mensaje nuevo antes de tiempo.
  useEffect(() => {
    if (!mensaje) return;
    const temporizador = setTimeout(() => setMensaje(''), DURACION_MENSAJE);
    return () => clearTimeout(temporizador);
  }, [mensaje]);

  // Si el usuario toca una notificación de reserva, lo llevamos a la pestaña Reservas.
  // El dato "pantalla" viaja dentro de la notificación (content.data).
  useEffect(() => {
    if (ES_WEB) return;
    const suscripcion = Notifications.addNotificationResponseReceivedListener((respuesta) => {
      const datos = respuesta.notification.request.content.data || {};
      if (datos.pantalla === 'reservas') setPantallaActual('reservas');
    });
    return () => suscripcion.remove();
  }, []);

  // Cantidad de reservas que todavía hay que entregar (se muestra en el menú)
  const pendientes = reservas.filter((r) => r.estado === 'Pendiente').length;

  /**
   * Reserva una unidad del producto y descuenta el stock.
   * - Si ya existe una reserva Pendiente del mismo producto, suma 1 a esa reserva.
   * - Si no existe, crea una reserva nueva.
   */
  const reservar = (producto) => {
    // Sin stock no se puede reservar
    if (producto.stock === 0) return;

    // Buscamos si ya hay una reserva pendiente de este producto
    const existente = reservas.find(
      (r) => r.productoId === producto.id && r.estado === 'Pendiente'
    );

    if (existente) {
      // Actualizamos solo la reserva encontrada; las demás quedan igual.
      // Nunca modificamos el array original: map crea uno nuevo (inmutabilidad).
      setReservas(
        reservas.map((r) =>
          r.id === existente.id
            ? { ...r, cantidad: r.cantidad + 1, total: (r.cantidad + 1) * producto.precio }
            : r
        )
      );
    } else {
      // Creamos una reserva nueva y la agregamos al final con el operador spread (...)
      setReservas([
        ...reservas,
        {
          id: Date.now().toString(), // Id único basado en la fecha/hora actual
          productoId: producto.id, // Para saber a qué producto devolver el stock si se cancela
          nombre: producto.nombre,
          cantidad: 1,
          total: producto.precio,
          estado: 'Pendiente',
          fecha: Date.now(), // Momento de la reserva (para ordenar y mostrar la hora)
        },
      ]);
    }

    // Descontamos 1 unidad del stock del producto reservado
    setProductos(
      productos.map((p) => (p.id === producto.id ? { ...p, stock: p.stock - 1 } : p))
    );
    const cantidad = existente ? existente.cantidad + 1 : 1;
    setMensaje(`Reservaste: ${producto.nombre} (${cantidad} en total)`);

    // Regla del taller: la notificación local va SOLO después de confirmar el éxito
    // (ya pasamos la validación de stock y guardamos la reserva); nunca si falla.
    notificarReservaExitosa(producto);
  };

  /**
   * Marca la reserva como entregada.
   * El stock NO vuelve porque el producto ya salió del local.
   */
  const entregar = (reserva) => {
    setReservas(
      reservas.map((r) => (r.id === reserva.id ? { ...r, estado: 'Entregada' } : r))
    );
  };

  /**
   * Cancela la reserva y devuelve al stock la cantidad que estaba reservada.
   */
  const cancelar = (reserva) => {
    setReservas(
      reservas.map((r) => (r.id === reserva.id ? { ...r, estado: 'Cancelada' } : r))
    );
    setProductos(
      productos.map((p) =>
        p.id === reserva.productoId ? { ...p, stock: p.stock + reserva.cantidad } : p
      )
    );
  };

  /**
   * Agrega un producto nuevo desde la pantalla de Inventario.
   * "imagen" es la URI de la foto tomada con la cámara (o null si no se tomó foto).
   * "ubicacion" son las coordenadas del depósito (o null si no se registró).
   */
  const agregarProducto = (nombre, precio, stock, imagen, ubicacion) => {
    setProductos([...productos, { id: Date.now().toString(), nombre, precio, stock, imagen, ubicacion }]);
  };

  /**
   * Repone stock: suma 1 unidad al producto seleccionado.
   */
  const sumarStock = (producto) => {
    setProductos(
      productos.map((p) => (p.id === producto.id ? { ...p, stock: p.stock + 1 } : p))
    );
  };

  /**
   * Resta 1 unidad (por ejemplo, un producto roto o vencido). Nunca baja de 0.
   */
  const restarStock = (producto) => {
    setProductos(
      productos.map((p) => (p.id === producto.id ? { ...p, stock: Math.max(0, p.stock - 1) } : p))
    );
  };

  /**
   * Reemplaza el stock por un valor exacto (resultado de un conteo físico).
   */
  const ajustarStock = (productoId, nuevoStock) => {
    setProductos(
      productos.map((p) => (p.id === productoId ? { ...p, stock: Math.max(0, nuevoStock) } : p))
    );
  };

  /**
   * Vuelve al login. Los datos quedan en memoria mientras la app siga abierta.
   */
  const cerrarSesion = () => {
    setUsuarioAutenticado(false);
    setPantallaActual('catalogo');
    setMensaje('');
  };

  // Si no ha iniciado sesión, solo se muestra el login.
  // onLogin es la función que LoginScreen llama cuando las credenciales son correctas.
  if (!usuarioAutenticado) {
    return (
      <View style={styles.pantallas}>
        <LoginScreen onLogin={() => setUsuarioAutenticado(true)} />
        <StatusBar style="auto" />
      </View>
    );
  }

  // Navegación simple: según pantallaActual decidimos qué pantalla mostrar
  // y le pasamos por props los datos y funciones que necesita.
  let pantalla;
  if (pantallaActual === 'reservas') {
    pantalla = (
      <ReservasScreen reservas={reservas} onEntregar={entregar} onCancelar={cancelar} />
    );
  } else if (pantallaActual === 'inventario') {
    pantalla = (
      <InventarioScreen
        productos={productos}
        onAgregar={agregarProducto}
        onSumarStock={sumarStock}
        onRestarStock={restarStock}
      />
    );
  } else if (pantallaActual === 'sensores') {
    pantalla = <SensoresScreen productos={productos} onAjustarStock={ajustarStock} />;
  } else if (pantallaActual === 'notificaciones') {
    pantalla = <NotificacionesPush />;
  } else {
    pantalla = (
      <CatalogoScreen
        productos={productos}
        reservas={reservas}
        onReservar={reservar}
        mensaje={mensaje}
        onCerrarMensaje={() => setMensaje('')}
      />
    );
  }

  return (
    <View style={styles.pantallas}>
      {/* Barra superior: nombre de la tienda + cerrar sesión */}
      <View style={styles.barraSuperior}>
        <Text style={styles.marca} accessibilityRole="header">
          MANO DURA
        </Text>
        <Boton texto="Salir" variante="fantasma" compacto onPress={cerrarSesion} accessibilityLabel="Cerrar sesión" />
      </View>

      {/* Contenido de la pantalla elegida */}
      <View style={styles.contenido}>{pantalla}</View>

      {/* Barra inferior: al presionar una opción cambia pantallaActual */}
      <MenuInferior
        pantallaActual={pantallaActual}
        cambiarPantalla={setPantallaActual}
        pendientes={pendientes}
      />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  pantallas: {
    flex: 1, // Ocupa toda la pantalla
    backgroundColor: COLORES.fondo,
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
