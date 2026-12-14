/**
 * NavegadorAdmin — Pantallas del administrador y el estado que comparten.
 *
 * Mismo esquema que NavegadorCliente: une los hooks de src/estado con las
 * pantallas, que solo reciben datos y funciones por props.
 *
 * Props: usuario, datos (useDatosTienda), mensajeInicial, onSalir.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import BandaConexion from '../components/BandaConexion';
import useCuentaClientes from '../estado/useCuentaClientes';
import useDetalleCliente from '../estado/useDetalleCliente';
import useEscritura from '../estado/useEscritura';
import useEstadisticas from '../estado/useEstadisticas';
import useHistorialAvisos from '../estado/useHistorialAvisos';
import useInventario from '../estado/useInventario';
import useMensaje from '../estado/useMensaje';
import useReconexion from '../estado/useReconexion';
import useRefresco from '../estado/useRefresco';
import useSolicitudesAdmin from '../estado/useSolicitudesAdmin';
import AvisosScreen from '../screens/AvisosScreen';
import ClientesAdminScreen from '../screens/ClientesAdminScreen';
import CuentaScreen from '../screens/CuentaScreen';
import InicioScreen from '../screens/InicioScreen';
import InventarioScreen from '../screens/InventarioScreen';
import SolicitudesAdminScreen from '../screens/SolicitudesAdminScreen';
import { registrarTokenPush, tokenPushActual } from '../services/sesion';
import { ESTADOS_PAGO } from '../utils/cuenta';
import { ESTADOS } from '../utils/solicitudes';
import MarcoPrincipal from './MarcoPrincipal';
import { useSalidaCuidada } from './salidaCuidada';
import useAvisoRecibido from './useAvisoRecibido';
import useBotonAtras from './useBotonAtras';
import useConfirmarSalida from './useConfirmarSalida';
import useHistorial from './useHistorial';
import useToqueDeAviso from './useToqueDeAviso';

export default function NavegadorAdmin({ usuario, datos, mensajeInicial, onSalir }) {
  const { productos, solicitudes, comprobantes, clientes, recargar: recargarDatos } = datos;
  const { actual, ir, volver } = useHistorial('inicio');
  const [vistaClientes, setVistaClientes] = useState('clientes'); // 'clientes' | 'comprobantes'
  const [filtroInventario, setFiltroInventario] = useState('todos'); // ver InventarioScreen
  // Cambia cuando se pide abrir Inventario con un filtro: la pantalla vuelve a la lista
  const [aperturaInventario, setAperturaInventario] = useState(0);
  const cliente = useDetalleCliente();
  const releerCliente = cliente.releer;

  // El cliente abierto también cambia con una entrega a crédito o un pago aprobado
  const recargar = useCallback(() => Promise.all([recargarDatos(), releerCliente()]), [recargarDatos, releerCliente]);

  const { mensaje, mostrar, cerrar } = useMensaje(mensajeInicial);
  const { guardando, escribir } = useEscritura({ recargar, mostrar });
  const { refrescando, refrescar } = useRefresco({ recargar, mostrar });
  const estadisticas = useEstadisticas();
  const cargarEstadisticas = estadisticas.cargar;
  // Entregar, avanzar y cancelar cambian el gráfico de Inicio
  const solicitudesAdmin = useSolicitudesAdmin({ escribir, alCambiar: cargarEstadisticas });
  const inventario = useInventario({ recargar, mostrar });
  const cuentas = useCuentaClientes({ escribir, clienteId: cliente.abiertoId });

  // Al volver a Inicio desde otra pestaña se relee el gráfico (al abrir ya se pide solo)
  const pantallaAnterior = useRef(actual);
  useEffect(() => {
    if (actual === 'inicio' && pantallaAnterior.current !== 'inicio') cargarEstadisticas();
    pantallaAnterior.current = actual;
  }, [actual, cargarEstadisticas]);

  // Sin avisar si falla: la banda ya dice que se ve la copia
  useReconexion(() => {
    recargar().catch(() => {});
    cargarEstadisticas();
  });
  const sinConexion = datos.conexion.estado === 'sinConexion' || datos.conexion.estado === 'sinRespuesta';

  // Formularios con cambios sin guardar: preguntan antes de salir. El de productos
  // trae su propia pregunta (cuidador); los demás usan la de useSalidaCuidada.
  const cuidado = useSalidaCuidada();
  const cuidador = useRef(null);
  const cuidarSalida = useCallback((funcion) => {
    cuidador.current = funcion;
  }, []);
  const salirHacia = (accion) => (cuidador.current ? cuidador.current(accion) : cuidado.salirHacia(accion));

  useBotonAtras(() => {
    if (cuidado.cancelar()) return true; // Atrás también responde "no" a la pregunta
    if (actual === 'clientes' && cliente.abiertoId) {
      salirHacia(cliente.cerrar);
      return true;
    }
    if (cuidado.hayCambios()) {
      salirHacia(volver);
      return true;
    }
    return volver();
  });
  // Al salir se borra el perfil guardado en el celular: se pregunta antes
  const salida = useConfirmarSalida({ usuarioId: usuario.id, onSalir });

  // El detalle de un cliente taparía los comprobantes: se cierra antes
  const verComprobantes = () => {
    cliente.cerrar();
    setVistaClientes('comprobantes');
    ir('clientes');
  };

  // Inventario con el filtro "Por vencer" (tarjeta de Inicio y aviso del servidor)
  const verPorVencer = () => {
    setFiltroInventario('porVencer');
    setAperturaInventario((n) => n + 1);
    ir('inventario');
  };

  // Un pedido o una entrega nuevos también cambian el gráfico de Inicio
  useAvisoRecibido(() => {
    cargarEstadisticas();
    return recargar();
  });
  // Lleva a la pantalla de un aviso: al tocarlo en la barra del sistema o en Avisos
  const atenderAviso = ({ tipo } = {}) => {
    if (tipo === 'reserva_nueva') salirHacia(() => ir('solicitudes'));
    else if (tipo === 'pago_nuevo') salirHacia(verComprobantes);
    else if (tipo === 'productos_por_vencer') salirHacia(verPorVencer);
    else return;
    recargar().catch(() => {}); // Sin conexión se ve lo último leído
  };
  // Antes que useToqueDeAviso: el historial lee el aviso tocado con la app cerrada
  const avisos = useHistorialAvisos();
  useToqueDeAviso(atenderAviso);

  const pendientes = solicitudes.filter((s) => s.estado === ESTADOS.PENDIENTE).length;
  const porAprobar = comprobantes.filter((p) => p.estado === ESTADOS_PAGO.POR_APROBAR).length;

  const opciones = [
    { clave: 'inicio', texto: 'Inicio', icono: 'home' },
    { clave: 'solicitudes', texto: 'Solicitudes', icono: 'clipboard', contador: pendientes },
    { clave: 'inventario', texto: 'Inventario', icono: 'cube' },
    { clave: 'clientes', texto: 'Clientes', icono: 'people', contador: porAprobar },
    { clave: 'avisos', texto: 'Avisos', icono: 'notifications' },
  ];

  // Props que repiten las pantallas con aviso y deslizar para actualizar
  const comunes = { mensaje, onCerrarMensaje: cerrar, refrescando, onRefrescar: refrescar };

  const pantallas = {
    inicio: () => (
      <InicioScreen
        {...comunes}
        solicitudes={solicitudes}
        productos={productos}
        comprobantesPorAprobar={porAprobar}
        clientes={clientes}
        onVerComprobantes={verComprobantes}
        onVerPorVencer={() => salirHacia(verPorVencer)}
        estadisticas={estadisticas}
        // Deslizar hacia abajo también relee el gráfico
        onRefrescar={() => {
          cargarEstadisticas();
          return refrescar();
        }}
      />
    ),
    solicitudes: () => (
      <SolicitudesAdminScreen
        {...comunes}
        solicitudes={solicitudes}
        errorAdmin={solicitudesAdmin.error}
        guardando={guardando}
        onAvanzar={solicitudesAdmin.avanzar}
        onCancelar={solicitudesAdmin.cancelar}
        onEntregar={solicitudesAdmin.entregar}
      />
    ),
    inventario: () => (
      <InventarioScreen
        key={aperturaInventario}
        {...comunes}
        filtro={filtroInventario}
        onCambiarFiltro={setFiltroInventario}
        productos={productos}
        sinConexion={sinConexion}
        onAgregar={inventario.agregarProducto}
        onEditar={inventario.editarProducto}
        onEliminar={inventario.eliminarProducto}
        onCuidarSalida={cuidarSalida}
        onSumarStock={inventario.sumarStock}
        onRestarStock={inventario.restarStock}
        onAjustarStock={inventario.ajustarStock}
      />
    ),
    clientes: () => (
      <ClientesAdminScreen
        {...comunes}
        sinConexion={sinConexion}
        vista={vistaClientes}
        onCambiarVista={setVistaClientes}
        clientes={clientes}
        comprobantes={comprobantes}
        clienteAbiertoId={cliente.abiertoId}
        clienteDetalle={cliente.detalle}
        errorDetalle={cliente.error}
        guardando={guardando}
        onAbrirCliente={cliente.abrir}
        onCerrarCliente={cliente.cerrar}
        onReintentarDetalle={() => cliente.abrir(cliente.abiertoId)}
        onRegistrarCliente={cuentas.registrarCliente}
        onCambiarLimite={cuentas.cambiarLimite}
        onAnotarCargo={cuentas.anotarCargo}
        onRegistrarAjuste={cuentas.registrarAjuste}
        onAprobarComprobante={cuentas.aprobarComprobante}
        onRechazarComprobante={cuentas.rechazarComprobante}
      />
    ),
    avisos: () => (
      <AvisosScreen
        tokenInicial={tokenPushActual()}
        onTokenObtenido={registrarTokenPush}
        avisos={avisos}
        onAbrirAviso={atenderAviso}
      />
    ),
    cuenta: () => <CuentaScreen usuarioId={usuario.id} nombreSesion={usuario.nombre} sinConexion={sinConexion} />,
  };

  return (
    <MarcoPrincipal
      opciones={opciones}
      actual={actual}
      onIr={(pantalla) => {
        if (pantalla !== actual) salirHacia(() => ir(pantalla));
      }}
      onSalir={() => salirHacia(salida.pedir)}
      banda={
        <>
          <BandaConexion
            conexion={datos.conexion}
            ayuda="Puedes consultar. Para guardar cambios necesitas conexión."
            onReintentar={refrescar}
            reintentando={refrescando}
          />
          {cuidado.aviso}
          {salida.aviso}
        </>
      }
    >
      <cuidado.Proveedor>{pantallas[actual]()}</cuidado.Proveedor>
    </MarcoPrincipal>
  );
}
