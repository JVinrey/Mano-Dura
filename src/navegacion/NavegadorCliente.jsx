/**
 * NavegadorCliente — Pantallas del cliente y el estado que comparten.
 *
 * Une los hooks de src/estado con las pantallas, que solo reciben datos y
 * funciones por props. El carrito vive aquí para no perderse al cambiar de pestaña.
 *
 * Props:
 * - usuario: { id, nombre, clienteId, ... }
 * - datos: resultado de useDatosTienda
 * - mensajeInicial: aviso para mostrar al entrar
 * - onSalir: cierra la sesión
 */
import useCarrito from '../estado/useCarrito';
import useCuentaClientes from '../estado/useCuentaClientes';
import useEscritura from '../estado/useEscritura';
import useMensaje from '../estado/useMensaje';
import useRefresco from '../estado/useRefresco';
import useSolicitudesCliente from '../estado/useSolicitudesCliente';
import CarritoScreen from '../screens/CarritoScreen';
import CatalogoScreen from '../screens/CatalogoScreen';
import CuentaScreen from '../screens/CuentaScreen';
import MiCuentaScreen from '../screens/MiCuentaScreen';
import SolicitudesLocales from '../screens/SolicitudesLocales';
import MarcoPrincipal from './MarcoPrincipal';
import useBotonAtras from './useBotonAtras';
import useHistorial from './useHistorial';
import useToqueDeAviso from './useToqueDeAviso';

export default function NavegadorCliente({ usuario, datos, mensajeInicial, onSalir }) {
  const { productos, solicitudes, recargar } = datos;
  const { actual, ir, volver } = useHistorial('catalogo');
  const { mensaje, mostrar, cerrar } = useMensaje(mensajeInicial);
  const { guardando, escribir } = useEscritura({ recargar, mostrar });
  const { refrescando, refrescar } = useRefresco({ recargar, mostrar });
  const carrito = useCarrito({ productos, solicitudes });
  const acciones = useSolicitudesCliente({ usuario, carrito, escribir, mostrar, ir });
  const { subirComprobante } = useCuentaClientes({ escribir });

  useBotonAtras(volver);

  useToqueDeAviso(({ pantalla, tipo }) => {
    if (pantalla === 'misSolicitudes' || tipo === 'reserva_lista') ir('misSolicitudes');
    else if (tipo === 'pago_aprobado' || tipo === 'pago_rechazado') ir('miCuenta');
    else return;
    recargar().catch(() => {}); // Sin conexión se ve lo último leído
  });

  const opciones = [
    { clave: 'catalogo', texto: 'Catálogo', icono: 'storefront' },
    { clave: 'carrito', texto: 'Solicitud', icono: 'cart', contador: carrito.unidades },
    { clave: 'misSolicitudes', texto: 'Mis solicitudes', icono: 'receipt' },
    { clave: 'miCuenta', texto: 'Mi cuenta', icono: 'wallet' },
  ];

  // Props que repiten las pantallas con aviso y deslizar para actualizar
  const comunes = { mensaje, onCerrarMensaje: cerrar, refrescando, onRefrescar: refrescar };

  const pantallas = {
    catalogo: () => (
      <CatalogoScreen
        {...comunes}
        productos={productos}
        carrito={carrito.carrito}
        disponibleDe={carrito.disponibleDe}
        onAgregar={carrito.agregar}
      />
    ),
    carrito: () => (
      <CarritoScreen
        productos={productos}
        carrito={carrito.carrito}
        nota={carrito.nota}
        onCambiarNota={carrito.setNota}
        editandoId={carrito.editandoId}
        errorSolicitud={carrito.error}
        guardando={guardando}
        disponibleDe={carrito.disponibleDe}
        onCambiarCantidad={carrito.cambiarCantidad}
        onQuitar={carrito.quitar}
        onEnviar={acciones.enviar}
        onGuardarEdicion={acciones.guardarEdicion}
        onCancelarEdicion={acciones.cancelarEdicion}
        onVerCatalogo={() => ir('catalogo')}
      />
    ),
    misSolicitudes: () => (
      <SolicitudesLocales
        {...comunes}
        // El servidor ya devuelve solo las propias; el filtro es una protección extra
        solicitudes={solicitudes.filter((s) => s.cliente === usuario.clienteId)}
        onEditar={acciones.iniciarEdicion}
        onCancelar={acciones.cancelar}
        guardando={guardando}
      />
    ),
    miCuenta: () => (
      <MiCuentaScreen
        {...comunes}
        cuenta={datos.cuenta}
        comprobantes={datos.comprobantes}
        onSubirComprobante={subirComprobante}
        guardando={guardando}
      />
    ),
    cuenta: () => <CuentaScreen usuarioId={usuario.id} nombreSesion={usuario.nombre} />,
  };

  return (
    <MarcoPrincipal opciones={opciones} actual={actual} onIr={ir} onSalir={onSalir}>
      {pantallas[actual]()}
    </MarcoPrincipal>
  );
}
