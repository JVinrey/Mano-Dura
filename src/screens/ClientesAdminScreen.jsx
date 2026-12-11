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
 * - vista / onCambiarVista: chip elegido ('clientes' | 'comprobantes'); lo guarda App.js para
 *   que Inicio y los avisos push puedan abrir directamente "Comprobantes"
 * - clienteAbiertoId: id del cliente cuyo detalle se muestra (null = lista)
 * - clienteDetalle / errorDetalle: detalle cargado (o null) y error al leerlo
 * - guardando: true mientras se guarda
 * - mensaje / onCerrarMensaje: aviso de la última acción
 * - onAbrirCliente(id) / onCerrarCliente() / onReintentarDetalle()
 * - onRegistrarCliente({ nombre, telefono }) => Promise<string> ('' = guardado, o el error)
 * - onCambiarLimite(limite), onAnotarCargo(datos), onRegistrarAjuste(datos) => Promise<string>
 * - onAprobarComprobante(c), onRechazarComprobante(c, motivo) => Promise<string>
 */
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import DetalleCliente from '../components/DetalleCliente';
import RevisionComprobantes from '../components/RevisionComprobantes';
import Aviso from '../components/ui/Aviso';
import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Chips from '../components/ui/Chips';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import Tarjeta from '../components/ui/Tarjeta';
import { COLORES, ESPACIO, TIPO, formatearPrecio } from '../theme';
import { ESTADOS_PAGO, filtrarClientes, hayErrores, reservasBloqueadas, validarClienteMostrador } from '../utils/cuenta';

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
  mensaje,
  onCerrarMensaje,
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
          onVolver={onCerrarCliente}
          onReintentar={onReintentarDetalle}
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
        <ScrollView contentContainerStyle={styles.lista} keyboardShouldPersistTaps="handled">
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
  const totalDeuda = clientes.reduce((suma, c) => suma + c.deuda, 0);

  const cabecera = (
    <View>
      <Encabezado
        titulo="Clientes"
        subtitulo={`Deuda total ${formatearPrecio(totalDeuda)}`}
        derecha={
          <Boton
            texto={formularioAbierto ? 'Cerrar' : '+ Registrar'}
            variante={formularioAbierto ? 'secundario' : 'primario'}
            onPress={() => {
              setFormularioAbierto(!formularioAbierto);
              setErrorRegistro('');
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
        renderItem={({ item }) => (
          <Pressable
            onPress={() => onAbrirCliente(item.id)}
            style={({ pressed }) => pressed && styles.presionado}
            accessibilityRole="button"
            accessibilityLabel={`${item.nombre}, deuda ${item.deuda.toFixed(2)} dólares. Abrir detalle`}
          >
            <Tarjeta style={styles.fila}>
              <View style={styles.info}>
                <Text style={styles.nombre} numberOfLines={2}>
                  {item.nombre}
                </Text>
                <Text style={styles.detalle}>{item.telefono || 'Sin teléfono'}</Text>
                <Etiqueta texto={item.tieneCuenta ? 'Usa la app' : 'Mostrador'} tono={item.tieneCuenta ? 'exito' : 'neutro'} />
              </View>
              <View style={styles.lado}>
                <Text style={[styles.deuda, item.deuda <= 0 && styles.sinDeuda]}>{formatearPrecio(item.deuda)}</Text>
                {reservasBloqueadas(item.deuda, item.limiteCredito) ? (
                  <Etiqueta texto="Sobre el límite" tono="peligro" />
                ) : (
                  <Text style={styles.detalle}>de {formatearPrecio(item.limiteCredito)}</Text>
                )}
              </View>
            </Tarjeta>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  lista: {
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
  presionado: {
    opacity: 0.7,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.md,
  },
  info: {
    flex: 1,
    gap: 3,
  },
  nombre: {
    ...TIPO.cuerpoFuerte,
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  lado: {
    alignItems: 'flex-end',
    gap: 6,
  },
  deuda: {
    ...TIPO.precio,
  },
  sinDeuda: {
    color: COLORES.textoSuave,
  },
});
