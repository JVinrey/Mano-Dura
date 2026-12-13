/**
 * DetalleCliente — Vista de un cliente dentro de la pestaña Clientes (administrador).
 *
 * No es una pantalla aparte: ClientesAdminScreen la muestra en lugar de la
 * lista cuando se toca un cliente, y "Volver" regresa a la lista.
 *
 * Props:
 * - cliente: { nombre, telefono, tieneCuenta, deuda, limiteCredito, limitePersonalizado, movimientos }
 *   (null mientras se carga)
 * - errorCarga: texto si no se pudo leer el detalle ('' = sin error)
 * - guardando: true mientras se guarda (bloquea botones)
 * - sinConexion: true si la última comunicación con el servidor falló
 * - onVolver: vuelve a la lista
 * - onReintentar: vuelve a pedir el detalle
 * - refrescando / onRefrescar: deslizar hacia abajo para releer del servidor
 * - onCambiarLimite: (limite | null) => Promise<string> ('' = guardado, o el texto del error)
 * - onAnotarCargo: ({ monto, descripcion }) => Promise<string>
 * - onRegistrarAjuste: ({ monto, descripcion }) => Promise<string>
 *
 * Todo cambio pide confirmación en pantalla antes de guardarse, y salir con algo
 * escrito sin guardar (volver, otra pestaña, Atrás) pregunta antes de perderlo.
 */
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';

import { useCuidarCambios } from '../navegacion/salidaCuidada';
import { CENTRADO, COLORES, ESPACIO, LINEA, TIPO, formatearPrecio } from '../theme';
import {
  formatearEfecto,
  reservasBloqueadas,
  validarAjuste,
  validarLimite,
  validarMonto,
} from '../utils/cuenta';
import HistorialMovimientos from './HistorialMovimientos';
import Boton from './ui/Boton';
import CampoTexto from './ui/CampoTexto';
import Chips from './ui/Chips';
import Confirmacion from './ui/Confirmacion';
import Encabezado from './ui/Encabezado';
import EstadoVacio from './ui/EstadoVacio';
import Etiqueta from './ui/Etiqueta';
import NotaConexion from './ui/NotaConexion';
import Tarjeta from './ui/Tarjeta';

const TIPOS_MOVIMIENTO = [
  { clave: 'cargo', texto: 'Anotar cargo' },
  { clave: 'ajuste', texto: 'Ajuste' },
];

const SIN_ERRORES = { monto: '', descripcion: '' };

export default function DetalleCliente({
  cliente,
  errorCarga = '',
  guardando = false,
  sinConexion = false,
  onVolver,
  onReintentar,
  refrescando = false,
  onRefrescar,
  onCambiarLimite,
  onAnotarCargo,
  onRegistrarAjuste,
}) {
  // Límite de crédito escrito (null = sin editar: se muestra el límite personal guardado;
  // texto vacío = valor por defecto de la tienda)
  const [limiteEditado, setLimiteEditado] = useState(null);
  const [errorLimite, setErrorLimite] = useState('');
  // Movimiento manual (cargo o ajuste)
  const [tipo, setTipo] = useState('cargo');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [errores, setErrores] = useState(SIN_ERRORES);
  const [errorMovimiento, setErrorMovimiento] = useState('');
  // Qué espera confirmación: null | { que: 'limite', valor } | { que: 'movimiento', valor, descripcion }
  const [confirmando, setConfirmando] = useState(null);

  const limitePersonal = cliente?.limitePersonalizado;
  const limiteGuardado = limitePersonal == null ? '' : String(limitePersonal);
  const limite = limiteEditado ?? limiteGuardado;

  const salir = useCuidarCambios(
    () => (limiteEditado !== null && limiteEditado.trim() !== limiteGuardado) || monto.trim() || descripcion.trim()
  );

  const volver = (
    <Boton texto="‹ Clientes" variante="fantasma" compacto onPress={() => salir(onVolver)} style={styles.volver} accessibilityLabel="Volver a la lista de clientes" />
  );

  if (!cliente) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        {volver}
        <EstadoVacio
          titulo={errorCarga || 'Cargando cliente…'}
          detalle={errorCarga ? 'Revisa tu conexión e intenta de nuevo.' : undefined}
        >
          {errorCarga ? <Boton texto="Reintentar" onPress={onReintentar} /> : null}
        </EstadoVacio>
      </ScrollView>
    );
  }

  const bloqueado = reservasBloqueadas(cliente.deuda, cliente.limiteCredito);

  const revisarLimite = () => {
    const { valor, error } = validarLimite(limite);
    setErrorLimite(error);
    if (error) return;
    setConfirmando({ que: 'limite', valor });
  };

  const revisarMovimiento = () => {
    setErrorMovimiento('');
    if (tipo === 'cargo') {
      const { valor, error } = validarMonto(monto);
      setErrores({ monto: error, descripcion: '' });
      if (error) return;
      setConfirmando({ que: 'movimiento', valor, descripcion: descripcion.trim() });
      return;
    }
    const { valor, errores: nuevos } = validarAjuste(monto, descripcion);
    setErrores(nuevos);
    if (valor == null) return;
    setConfirmando({ que: 'movimiento', valor, descripcion: descripcion.trim() });
  };

  const confirmar = async () => {
    const pendiente = confirmando;
    if (pendiente.que === 'limite') {
      const problema = await onCambiarLimite(pendiente.valor);
      setConfirmando(null);
      setErrorLimite(problema);
      if (!problema) setLimiteEditado(null); // vuelve a mostrar el valor guardado
      return;
    }
    const datos = { monto: pendiente.valor, descripcion: pendiente.descripcion };
    const problema = tipo === 'cargo' ? await onAnotarCargo(datos) : await onRegistrarAjuste(datos);
    setConfirmando(null);
    if (problema) {
      setErrorMovimiento(problema);
      return;
    }
    setMonto('');
    setDescripcion('');
  };

  const textoConfirmacion = () => {
    if (!confirmando) return '';
    if (confirmando.que === 'limite') {
      return confirmando.valor == null
        ? `¿Usar el límite por defecto de la tienda para ${cliente.nombre}?`
        : `¿Cambiar el límite de ${cliente.nombre} a ${formatearPrecio(confirmando.valor)}?`;
    }
    return tipo === 'cargo'
      ? `¿Anotar un cargo de ${formatearPrecio(confirmando.valor)} a ${cliente.nombre}? Su deuda subirá.`
      : `¿Registrar un ajuste de ${formatearEfecto(confirmando.valor)} a ${cliente.nombre}?`;
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={onRefrescar} />}
    >
      {volver}
      <Encabezado
        titulo={cliente.nombre}
        subtitulo={`${cliente.telefono || 'Sin teléfono'} · ${cliente.tieneCuenta ? 'Usa la app' : 'Cliente de mostrador'}`}
      />

      {/* ---------- Resumen ---------- */}
      <Tarjeta style={styles.resumen}>
        <Text style={styles.caption}>Deuda</Text>
        <Text style={styles.deuda}>{formatearPrecio(cliente.deuda)}</Text>
        <Text style={styles.detalle}>
          Límite de crédito {formatearPrecio(cliente.limiteCredito)}
          {cliente.limitePersonalizado == null ? ' (por defecto)' : ' (personal)'}
        </Text>
        {bloqueado ? <Etiqueta texto="No puede hacer solicitudes" tono="peligro" /> : null}
      </Tarjeta>

      {/* ---------- Límite de crédito ---------- */}
      <NotaConexion visible={sinConexion} />
      <Text style={styles.tituloSeccion}>Límite de crédito</Text>
      <Tarjeta style={styles.formulario}>
        <CampoTexto
          etiqueta="Límite personal"
          placeholder="Vacío = límite por defecto"
          value={limite}
          onChangeText={(texto) => {
            setLimiteEditado(texto);
            if (errorLimite) setErrorLimite('');
          }}
          keyboardType="decimal-pad"
          error={errorLimite}
          editable={!confirmando}
        />
        {confirmando?.que === 'limite' ? (
          <Confirmacion texto={textoConfirmacion()} onConfirmar={confirmar} onVolver={() => setConfirmando(null)} cargando={guardando} />
        ) : (
          <Boton texto="Guardar límite" variante="secundario" onPress={revisarLimite} disabled={guardando || Boolean(confirmando)} compacto />
        )}
      </Tarjeta>

      {/* ---------- Cargo o ajuste ---------- */}
      <Text style={styles.tituloSeccion}>Anotar en la cuenta</Text>
      <Tarjeta style={styles.formulario}>
        <Chips
          etiqueta="Tipo de movimiento"
          opciones={TIPOS_MOVIMIENTO}
          seleccionada={tipo}
          onCambiar={(clave) => {
            if (confirmando) return;
            setTipo(clave);
            setErrores(SIN_ERRORES);
            setErrorMovimiento('');
          }}
        />
        <Text style={styles.ayuda}>
          {tipo === 'cargo'
            ? 'Venta fiada en mostrador: la deuda sube por el monto.'
            : 'Corrección: monto positivo sube la deuda; con signo menos (−) la baja.'}
        </Text>
        <CampoTexto
          etiqueta={tipo === 'cargo' ? 'Monto' : 'Monto con signo'}
          placeholder={tipo === 'cargo' ? '0.00' : 'Ej.: -1.50'}
          value={monto}
          onChangeText={(texto) => {
            setMonto(texto);
            if (errores.monto) setErrores({ ...errores, monto: '' });
          }}
          keyboardType="numbers-and-punctuation"
          error={errores.monto}
          editable={!confirmando}
        />
        <CampoTexto
          etiqueta={tipo === 'cargo' ? 'Descripción · opcional' : 'Descripción'}
          placeholder={tipo === 'cargo' ? 'Ej.: pan y leche' : 'Ej.: error de cobro del 20/10'}
          value={descripcion}
          onChangeText={(texto) => {
            setDescripcion(texto);
            if (errores.descripcion) setErrores({ ...errores, descripcion: '' });
          }}
          maxLength={300}
          error={errores.descripcion}
          editable={!confirmando}
        />
        {errorMovimiento ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {errorMovimiento}
          </Text>
        ) : null}
        {confirmando?.que === 'movimiento' ? (
          <Confirmacion texto={textoConfirmacion()} onConfirmar={confirmar} onVolver={() => setConfirmando(null)} cargando={guardando} />
        ) : (
          <Boton
            texto={tipo === 'cargo' ? 'Anotar cargo' : 'Registrar ajuste'}
            onPress={revisarMovimiento}
            disabled={guardando || Boolean(confirmando)}
          />
        )}
      </Tarjeta>

      {/* ---------- Historial ---------- */}
      <Text style={styles.tituloSeccion}>Movimientos · {cliente.movimientos.length}</Text>
      <HistorialMovimientos movimientos={cliente.movimientos} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    ...CENTRADO,
    padding: ESPACIO.xl,
    paddingTop: ESPACIO.lg,
  },
  volver: {
    alignSelf: 'flex-start',
    marginBottom: ESPACIO.sm,
    marginLeft: -ESPACIO.sm,
  },
  resumen: {
    gap: ESPACIO.sm,
    padding: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  caption: {
    ...TIPO.caption,
  },
  deuda: {
    ...TIPO.numeroGrande,
  },
  detalle: {
    ...TIPO.detalle,
    fontVariant: ['tabular-nums'],
  },
  tituloSeccion: {
    ...TIPO.caption,
    marginBottom: ESPACIO.md,
  },
  formulario: {
    padding: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  ayuda: {
    ...TIPO.detalle,
    marginBottom: ESPACIO.lg,
    paddingBottom: ESPACIO.md,
    borderBottomWidth: LINEA,
    borderBottomColor: COLORES.borde,
  },
  error: {
    color: COLORES.peligro,
    marginBottom: ESPACIO.lg,
  },
});
