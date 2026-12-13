/**
 * TiendaAbierta — La app con una cuenta adentro: lee sus datos y muestra su navegador.
 *
 * App.js la monta con una key por sesión: al cambiar de cuenta se crea de cero,
 * así ningún dato de la anterior puede aparecer en la siguiente.
 *
 * Props: usuario, mensajeInicial, onSalir.
 */
import PantallaCarga from '../components/PantallaCarga';
import useDatosTienda from '../estado/useDatosTienda';
import useReconexion from '../estado/useReconexion';
import NavegadorAdmin from './NavegadorAdmin';
import NavegadorCliente from './NavegadorCliente';

export default function TiendaAbierta({ usuario, mensajeInicial, onSalir }) {
  const datos = useDatosTienda(usuario);

  // Con un navegador en pantalla, él decide qué releer al volver la red
  useReconexion(() => {
    if (datos.errorCarga) datos.cargar();
  }, () => datos.marcarFalla());

  if (datos.cargando || datos.errorCarga) {
    return <PantallaCarga error={datos.errorCarga} onReintentar={datos.cargar} onSalir={onSalir} />;
  }

  const Navegador = usuario.rol === 'admin' ? NavegadorAdmin : NavegadorCliente;
  return <Navegador usuario={usuario} datos={datos} mensajeInicial={mensajeInicial} onSalir={onSalir} />;
}
