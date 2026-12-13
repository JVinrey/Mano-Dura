/**
 * ClientesAdminScreen — Clientes, deudas y comprobantes (pestaña "Clientes" del administrador).
 *
 * Chips arriba: "Clientes" | "Comprobantes".
 * - Clientes: lista con teléfono, deuda y si usa la app; búsqueda por nombre o
 *   teléfono; "Registrar cliente" (cliente de mostrador). Al tocar un cliente se
 *   abre su detalle EN ESTA MISMA PESTAÑA (DetalleCliente) con botón para volver.
 * - Comprobantes: revisión de comprobantes (RevisionComprobantes).
 *
 * Props:
 * - clientes: lista de clientes con su deuda
 * - comprobantes: todos los comprobantes
 * - vista / onCambiarVista: chip elegido ('clientes' | 'comprobantes'); lo guarda NavegadorAdmin para
 *   que Inicio y los avisos push puedan abrir directamente "Comprobantes"
 * - clienteAbiertoId: id del cliente cuyo detalle se muestra (null = lista)
 * - clienteDetalle / errorDetalle: detalle cargado (o null) y error al leerlo
 * - guardando: true mientras se guarda
 * - sinConexion: true si la última comunicación con el servidor falló
 * - mensaje / onCerrarMensaje: aviso de la última acción
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 * - onAbrirCliente(id) / onCerrarCliente() / onReintentarDetalle()
 * - onRegistrarCliente({ nombre, telefono }) => Promise<string> ('' = guardado, o el error)
 * - onCambiarLimite(limite), onAnotarCargo(datos), onRegistrarAjuste(datos) => Promise<string>
 * - onAprobarComprobante(c), onRechazarComprobante(c, motivo) => Promise<string>
 */
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import DetalleCliente from '../components/DetalleCliente';
import FilaCliente from '../components/FilaCliente';
import RevisionComprobantes from '../components/RevisionComprobantes';
import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import NotaConexion from '../components/ui/NotaConexion';
import Tarjeta from '../components/ui/Tarjeta';
import { useCuidarCambios } from '../navegacion/salidaCuidada';
import { CENTRADO, COLORES, ESPACIO, TIPO, formatearPrecio } from '../theme';
import { ESTADOS_PAGO, filtrarClientes, hayErrores, validarClienteMostrador } from '../utils/cuenta';
import { totalPorCobrar } from '../utils/productos';

const SIN_ERRORES = { nombre: '', telefono: '' };

export default function ClientesAdminScreen({
  vista = 'clientes',
  onCambiarVista,
  clientes,
  comprobantes,
  clienteAbiertoId,
  clienteDetalle,
  errorDetalle,
  guardando = false,
  sinConexion = false,
  mensaje,
  onCerrarMensaje,
  refrescando = false,
  onRefrescar,
  onAbrirCliente,
  onCerrarCliente,
  onReintentarDetalle,
  onRegistrarCliente,
  onCambiarLimite,
  onAnotarCargo,
  onRegistrarAjuste,
  onAprobarComprobante,
  onRechazarComprobante,
}) {
  const [busqueda, setBusqueda] = useState('');
  // Formulario "Registrar cliente"
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [errores, setErrores] = useState(SIN_ERRORES);
  const [errorRegistro, setErrorRegistro] = useState('');
  // El formulario de registro abierto con algo escrito pregunta antes de perderlo
  const salir = useCuidarCambios(() => !clienteAbiertoId && formularioAbierto && (nombre.trim() || telefono.trim()));

  const porAprobar = comprobantes.filter((p) => p.estado === ESTADOS_PAGO.POR_APROBAR).length;

  // ---------- Detalle del cliente (en la misma pestaña) ----------
  if (clienteAbiertoId) {
    return (
      <View style={styles.container}>
        <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
        <DetalleCliente
          cliente={clienteDetalle && clienteDetalle.id === clienteAbiertoId ? clienteDetalle : null}
          errorCarga={errorDetalle}
          guardando={guardando}
          sinConexion={sinConexion}
          onVolver={onCerrarCliente}
          onReintentar={onReintentarDetalle}
          refrescando={refrescando}
          onRefrescar={onRefrescar}
          onCambiarLimite={onCambiarLimite}
          onAnotarCargo={onAnotarCargo}
          onRegistrarAjuste={onRegistrarAjuste}
        />
      </View>
    );
  }

  const chipsVista = (
    <Chips
      etiqueta="Vista de clientes"
      opciones={[
        { clave: 'clientes', texto: 'Clientes', cantidad: clientes.length },
        { clave: 'comprobantes', texto: 'Comprobantes', cantidad: porAprobar },
      ]}
      seleccionada={vista}
      onCambiar={onCambiarVista}
    />
  );

  // ---------- Comprobantes ----------
  if (vista === 'comprobantes') {
    return (
      <View style={styles.container}>
        <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
        <ScrollView
          contentContainerStyle={styles.lista}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={onRefrescar} />}
        >
          <Encabezado
            titulo="Clientes"
            subtitulo={porAprobar === 1 ? '1 comprobante por aprobar' : `${porAprobar} comprobantes por aprobar`}
          />
          {chipsVista}
          <RevisionComprobantes
            comprobantes={comprobantes}
            guardando={guardando}
            onAprobar={onAprobarComprobante}
            onRechazar={onRechazarComprobante}
          />
        </ScrollView>
      </View>
    );
  }

  // ---------- Lista de clientes ----------
  const registrar = async () => {
    if (guardando) return;
    const nuevos = validarClienteMostrador({ nombre, telefono });
    setErrores(nuevos);
    setErrorRegistro('');
    if (hayErrores(nuevos)) return;
    const problema = await onRegistrarCliente({ nombre: nombre.trim(), telefono: telefono.trim() });
    if (problema) {
      setErrorRegistro(problema);
      return;
    }
    setNombre('');
    setTelefono('');
    setFormularioAbierto(false);
  };

  const visibles = filtrarClientes(clientes, busqueda);
  // Mismo criterio que Inicio: un saldo a favor no descuenta lo que deben los demás
  const porCobrar = totalPorCobrar(clientes);

  const cabecera = (
    <View>
      <Encabezado
        titulo="Clientes"
        subtitulo={`Por cobrar ${formatearPrecio(porCobrar)}`}
        derecha={
          <Boton
            texto={formularioAbierto ? 'Cerrar' : '+ Registrar'}
            variante={formularioAbierto ? 'secundario' : 'primario'}
            onPress={() => {
              if (!formularioAbierto) {
                setFormularioAbierto(true);
                setErrorRegistro('');
                return;
              }
              salir(() => {
                setFormularioAbierto(false);
                setNombre('');
                setTelefono('');
                setErrores(SIN_ERRORES);
                setErrorRegistro('');
              });
            }}
            compacto
            accessibilityLabel={formularioAbierto ? 'Cerrar formulario' : 'Registrar cliente de mostrador'}
          />
        }
      />
      {chipsVista}

      {formularioAbierto ? (
        <Tarjeta style={styles.formulario}>
          <Text style={styles.tituloFormulario}>Registrar cliente</Text>
          <Text style={styles.ayuda}>
            Cliente de mostrador: no necesita la app. Si luego crea su cuenta con este teléfono, verá su historial.
          </Text>
          <CampoTexto
            etiqueta="Nombre"
            placeholder="Ej.: Don Pepe"
            value={nombre}
            onChangeText={(texto) => {
              setNombre(texto);
              if (errores.nombre) setErrores({ ...errores, nombre: '' });
            }}
            error={errores.nombre}
            maxLength={120}
          />
          <CampoTexto
            etiqueta="Teléfono"
            placeholder="Ej.: 099 555 1234"
            value={telefono}
            onChangeText={(texto) => {
              setTelefono(texto);
              if (errores.telefono) setErrores({ ...errores, telefono: '' });
            }}
            keyboardType="phone-pad"
            error={errores.telefono}
          />
          {errorRegistro ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {errorRegistro}
            </Text>
          ) : null}
          <NotaConexion visible={sinConexion} />
          <Boton texto="Registrar cliente" onPress={registrar} cargando={guardando} />
        </Tarjeta>
      ) : null}

      <CampoTexto
        etiqueta="Buscar"
        ocultarEtiqueta
        placeholder="Buscar por nombre o teléfono"
        value={busqueda}
        onChangeText={setBusqueda}
        autoCorrect={false}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      <Aviso texto={mensaje} onCerrar={onCerrarMensaje} />
      <FlatList
        refreshing={refrescando}
        onRefresh={onRefrescar}
        data={visibles}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={cabecera}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          clientes.length === 0 ? (
            <EstadoVacio titulo="Todavía no hay clientes" detalle="Registra uno con el botón de arriba." />
          ) : (
            <EstadoVacio titulo="Ningún cliente coincide con la búsqueda" />
          )
        }
        renderItem={({ item }) => <FilaCliente cliente={item} onAbrir={onAbrirCliente} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  lista: {
    ...CENTRADO,
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.xxl,
  },
  formulario: {
    padding: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  tituloFormulario: {
    ...TIPO.cuerpoFuerte,
    fontSize: 17,
    marginBottom: ESPACIO.sm,
  },
  ayuda: {
    ...TIPO.detalle,
    marginBottom: ESPACIO.lg,
  },
  error: {
    color: COLORES.peligro,
    marginBottom: ESPACIO.lg,
  },
});
