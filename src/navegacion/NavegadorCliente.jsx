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
import { StyleSheet, View } from 'react-native';
import { useState } from 'react';

import BandaConexion from '../components/BandaConexion';
import Confirmacion from '../components/ui/Confirmacion';
import useCarrito from '../estado/useCarrito';
import useCola from '../estado/useCola';
import useCuentaClientes from '../estado/useCuentaClientes';
import useEscritura from '../estado/useEscritura';
import useMensaje from '../estado/useMensaje';
import useReconexion from '../estado/useReconexion';
import useRefresco from '../estado/useRefresco';
import useSolicitudesCliente from '../estado/useSolicitudesCliente';
import CarritoScreen from '../screens/CarritoScreen';
import CatalogoScreen from '../screens/CatalogoScreen';
import CuentaScreen from '../screens/CuentaScreen';
import MiCuentaScreen from '../screens/MiCuentaScreen';
import SolicitudesLocales from '../screens/SolicitudesLocales';
import { notificarSolicitudRegistrada } from '../services/notificaciones';
import { COLORES, ESPACIO } from '../theme';
import { sigueActiva, textoResumen } from '../utils/cola';
import MarcoPrincipal from './MarcoPrincipal';
import useBotonAtras from './useBotonAtras';
import useHistorial from './useHistorial';
import useToqueDeAviso from './useToqueDeAviso';

export default function NavegadorCliente({ usuario, datos, mensajeInicial, onSalir }) {
  const { productos, solicitudes, recargar } = datos;
  const { actual, ir, volver } = useHistorial('catalogo');
  const { mensaje, mostrar, cerrar } = useMensaje(mensajeInicial);
  const { guardando, escribir } = useEscritura({ recargar, mostrar });
  const [confirmandoSalida, setConfirmandoSalida] = useState(false);

  const cola = useCola({
    usuarioId: usuario.id,
    // Envíos que se hicieron solos: se avisa igual que los del carrito
    alSincronizar: (resumen, { recargar: hayQueReleer }) => {
      mostrar(textoResumen(resumen));
      resumen.enviadas.filter(sigueActiva).forEach((s) => notificarSolicitudRegistrada(s.codigo));
      if (hayQueReleer) recargar().catch(() => {});
    },
  });

  // Primero se envía y después se lee: así la lista ya trae lo que se acaba de enviar
  const sincronizarYLeer = async () => {
    const { error } = await cola.sincronizar({ recargar: false });
    // Si no hubo forma de hablar con la tienda, leer solo alargaría la espera
    if (error && error.codigo !== 'ERROR_INTERNO') {
      if (error.codigo === 'SIN_CONEXION') datos.marcarSinRed();
      throw error;
    }
    await recargar();
  };
  const { refrescando, refrescar } = useRefresco({ recargar: sincronizarYLeer, mostrar });

  useReconexion(async () => {
    await cola.sincronizar({ automatica: true, recargar: false });
    recargar().catch(() => {}); // la banda ya dice que se ve la copia
  });

  const carrito = useCarrito({
    usuarioId: usuario.id,
    productos,
    solicitudes,
    porEnviar: cola.unidades,
    bloqueado: guardando,
  });
  const acciones = useSolicitudesCliente({ usuario, productos, carrito, cola, escribir, mostrar, ir });
  const { subirComprobante } = useCuentaClientes({ escribir });

  useBotonAtras(volver);

  useToqueDeAviso(({ pantalla, tipo }) => {
    if (pantalla === 'misSolicitudes' || tipo === 'reserva_lista') ir('misSolicitudes');
    else if (tipo === 'pago_aprobado' || tipo === 'pago_rechazado') ir('miCuenta');
    else return;
    recargar().catch(() => {}); // Sin conexión se ve lo último leído
  });

  const sinConexion = datos.conexion.estado === 'sinConexion' || datos.conexion.estado === 'sinRespuesta';

  // Salir no pierde la cola, pero nadie la envía hasta volver a entrar: se avisa antes
  const salir = () => (cola.entradas.length > 0 ? setConfirmandoSalida(true) : onSalir());

  const opciones = [
    { clave: 'catalogo', texto: 'Catálogo', icono: 'storefront' },
    { clave: 'carrito', texto: 'Solicitud', icono: 'cart', contador: carrito.unidades },
    { clave: 'misSolicitudes', texto: 'Mis solicitudes', icono: 'receipt', contador: cola.entradas.length },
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
        porEnviar={cola.unidades}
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
        sinConexion={sinConexion}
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
        cola={cola.entradas}
        enviandoId={cola.enviandoId}
        sincronizando={cola.sincronizando}
        carritoOcupado={carrito.unidades > 0}
        onSincronizar={refrescar}
        onPasarAlCarrito={acciones.pasarAlCarrito}
        onDescartar={acciones.descartar}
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
        sinConexion={sinConexion}
        onSubirComprobante={subirComprobante}
        guardando={guardando}
      />
    ),
    cuenta: () => <CuentaScreen usuarioId={usuario.id} nombreSesion={usuario.nombre} />,
  };

  return (
    <MarcoPrincipal
      opciones={opciones}
      actual={actual}
      onIr={ir}
      onSalir={salir}
      banda={
        <>
          <BandaConexion
            conexion={datos.conexion}
            ayuda="Puedes armar solicitudes: se enviarán al volver la conexión."
            onReintentar={refrescar}
            reintentando={refrescando}
          />
          {confirmandoSalida ? (
            <View style={styles.salida}>
              <Confirmacion
                texto={`Tienes ${
                  cola.entradas.length === 1 ? '1 solicitud' : `${cola.entradas.length} solicitudes`
                } por enviar. Si sales, quedan guardadas en este dispositivo y se enviarán cuando vuelvas a entrar con esta cuenta.`}
                textoConfirmar="Salir"
                onConfirmar={onSalir}
                onVolver={() => setConfirmandoSalida(false)}
              />
            </View>
          ) : null}
        </>
      }
    >
      {pantallas[actual]()}
    </MarcoPrincipal>
  );
}

const styles = StyleSheet.create({
  salida: {
    paddingHorizontal: ESPACIO.xl,
    paddingBottom: ESPACIO.md,
    backgroundColor: COLORES.superficie,
  },
});
