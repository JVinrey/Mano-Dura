/**
 * FormularioProducto — Alta y edición de un producto (el mismo formulario para las dos).
 *
 * Ocupa la pantalla de Inventario en lugar de la lista. Al editar envía solo lo que
 * cambió; si el guardado falla, todo lo escrito sigue aquí.
 *
 * Ayuda del alta: con un código de barras propone nombre y foto de Open Food Facts.
 * Solo llena lo que está vacío y nada se guarda hasta que la persona lo confirma.
 *
 * Props:
 * - producto: el que se edita (null = alta)
 * - codigoInicial: código recién escaneado, para un alta
 * - productos: inventario, para no repetir un código
 * - sinConexion: true si la última comunicación con el servidor falló
 * - onAgregar(datos) / onEditar(id, cambios) / onEliminar(id): promesas con
 *   { ok, error, codigo, producto, errorFoto } (ver useInventario)
 * - onTerminar(texto): se guardó o se eliminó; "texto" lo cuenta
 * - onCerrar: vuelve a la lista sin guardar
 * - onAbrirProducto(producto): abre otro producto (el que ya tiene ese código)
 * - onCuidarSalida(funcion | null): registra quién decide si se puede ir a otra pestaña
 */
import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import useFoto from '../estado/useFoto';
import useFuncionEstable from '../estado/useFuncionEstable';
import useMontado from '../estado/useMontado';
import useSugerencia from '../estado/useSugerencia';
import useUbicacion from '../estado/useUbicacion';
import useBotonAtras from '../navegacion/useBotonAtras';
import { ANCHO_MAXIMO, CENTRADO, COLORES, ESPACIO, LINEA, RADIO, STOCK_BAJO, TIPO } from '../theme';
import { buscarPorCodigo, normalizarCodigo } from '../utils/codigoBarras';
import { hayErrores } from '../utils/cuenta';
import { abrirMapa } from '../utils/mapa';
import { NOMBRE_MAXIMO, cambiosDeProducto, textosDeProducto, validarProducto } from '../utils/productos';
import AtribucionOpenFoodFacts from './AtribucionOpenFoodFacts';
import EscanerCodigo from './EscanerCodigo';
import Boton from './ui/Boton';
import BotonAjustes from './ui/BotonAjustes';
import CampoFecha from './ui/CampoFecha';
import CampoTexto from './ui/CampoTexto';
import Confirmacion from './ui/Confirmacion';
import Encabezado from './ui/Encabezado';
import NotaConexion from './ui/NotaConexion';
import Tarjeta from './ui/Tarjeta';

const SIN_ERRORES = { nombre: '', precio: '', stock: '', codigo: '', vencimiento: '', stockMinimo: '' };
// Campo del servidor (detalles de VALIDACION) -> campo del formulario
const CAMPOS_SERVIDOR = {
  nombre: 'nombre',
  precio: 'precio',
  stock: 'stock',
  codigoBarras: 'codigo',
  fechaVencimiento: 'vencimiento',
  stockMinimo: 'stockMinimo',
};
const SIN_PROPUESTA = { nombre: null, foto: null };

export default function FormularioProducto({
  producto = null,
  codigoInicial = '',
  productos,
  sinConexion = false,
  onAgregar,
  onEditar,
  onEliminar,
  onTerminar,
  onCerrar,
  onAbrirProducto,
  onCuidarSalida,
}) {
  // Contra qué se compara. Cambia si se guardaron los datos, pero no la foto.
  const [guardado, setGuardado] = useState(producto);
  const [textos, setTextos] = useState(() => ({
    ...textosDeProducto(producto),
    ...(codigoInicial ? { codigo: codigoInicial } : {}),
  }));
  // El destino permite recuperar la foto si Android cierra la app con la cámara abierta
  const destinoFoto = `producto:${producto?.id ?? 'alta'}`;
  const { foto, fijar: fijarFoto, ...camara } = useFoto(producto?.imagen ?? null, destinoFoto);
  const gps = useUbicacion(producto?.ubicacion ?? null);
  const ayuda = useSugerencia();
  // Lo que puso la sugerencia: se puede reemplazar por otra y no cuenta como escrito
  const [propuesto, setPropuesto] = useState(SIN_PROPUESTA);

  const [errores, setErrores] = useState(SIN_ERRORES);
  const [error, setError] = useState(''); // Error al guardar
  const [nota, setNota] = useState('');
  const [enCurso, setEnCurso] = useState(''); // '' | 'guardar' | 'eliminar'
  const [escaneando, setEscaneando] = useState(false);
  const [confirmandoBaja, setConfirmandoBaja] = useState(false);
  // Acción que espera el permiso para perder los cambios (null = ninguna)
  const [alDescartar, setAlDescartar] = useState(null);
  const desplazable = useRef(null);
  const enviando = useRef(false); // Corta un segundo toque antes de que el botón se apague
  const montado = useMontado();

  const esAlta = !guardado;
  const ocupado = Boolean(enCurso);

  const hayCambios = () => {
    const base = textosDeProducto(guardado);
    if (!guardado) base.codigo = codigoInicial;
    const textoCambiado = Object.keys(textos).some(
      (campo) => textos[campo] !== base[campo] && !(campo === 'nombre' && textos.nombre === propuesto.nombre)
    );
    const fotoCambiada = foto !== (guardado?.imagen ?? null) && foto !== propuesto.foto;
    return textoCambiado || fotoCambiada || gps.ubicacion !== (guardado?.ubicacion ?? null);
  };

  // Sale del formulario, o pregunta antes si hay algo que se perdería
  const salir = (accion) => {
    if (ocupado) setNota('Espera a que termine de guardar');
    else if (hayCambios()) setAlDescartar(() => accion);
    else accion();
  };

  // El menú de abajo también pregunta antes de perder lo escrito
  const cuidarSalida = useFuncionEstable(salir);
  useEffect(() => {
    onCuidarSalida?.(cuidarSalida);
    return () => onCuidarSalida?.(null);
  }, [onCuidarSalida, cuidarSalida]);

  // Atrás deshace de a un paso: primero la pregunta abierta, después el formulario.
  // El escáner se cierra antes porque es un Modal.
  useBotonAtras(() => {
    if (alDescartar) setAlDescartar(null);
    else if (confirmandoBaja && !ocupado) setConfirmandoBaja(false);
    else salir(onCerrar);
    return true;
  });

  const escribir = (campo) => (valor) => {
    setTextos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => (previos[campo] ? { ...previos, [campo]: '' } : previos));
    setNota('');
  };

  // Otro producto que ya usa el código escrito
  const { codigo: codigoLimpio } = normalizarCodigo(textos.codigo);
  const dueno = codigoLimpio ? buscarPorCodigo(productos, codigoLimpio) : undefined;
  const repetido = dueno && dueno.id !== guardado?.id ? dueno : null;

  // ---------- Open Food Facts ----------
  const sugerir = async (codigo) => {
    const anterior = propuesto;
    const sugerencia = await ayuda.buscar(codigo);
    if (!sugerencia || !montado.current) return;
    // Se decide con el valor del momento: la persona pudo escribir mientras se esperaba
    const libre = (actual, propuestoAntes) => !actual || actual === propuestoAntes;
    if (sugerencia.nombre) {
      setTextos((previos) =>
        libre(previos.nombre.trim(), anterior.nombre) ? { ...previos, nombre: sugerencia.nombre } : previos
      );
      setErrores((previos) => ({ ...previos, nombre: '' }));
    }
    if (sugerencia.foto) fijarFoto((actual) => (libre(actual, anterior.foto) ? sugerencia.foto : actual));
    setPropuesto({ nombre: sugerencia.nombre || null, foto: sugerencia.foto });
  };

  // Con un código recién escaneado la búsqueda empieza sola
  const alAbrir = useFuncionEstable(() => {
    if (esAlta && codigoInicial) sugerir(codigoInicial);
  });
  useEffect(() => {
    alAbrir();
  }, [alAbrir]);

  const buscarDatos = () => {
    const { codigo, error: problema } = normalizarCodigo(textos.codigo);
    setErrores((previos) => ({ ...previos, codigo: problema }));
    if (problema || repetido) return;
    setTextos((previos) => ({ ...previos, codigo }));
    sugerir(codigo);
  };

  const recibirCodigo = (codigo) => {
    setEscaneando(false);
    escribir('codigo')(codigo);
    const otro = buscarPorCodigo(productos, codigo);
    if (esAlta && !otro) sugerir(codigo);
  };

  // ---------- Guardar ----------
  const irArriba = () => desplazable.current?.scrollTo({ y: 0 });

  const guardar = async () => {
    if (enviando.current) return;
    setError('');
    setNota('');
    const { errores: nuevos, valores } = validarProducto(textos, guardado);
    if (!nuevos.codigo && repetido) nuevos.codigo = `Ese código ya es de “${repetido.nombre}”`;
    setErrores(nuevos);
    if (hayErrores(nuevos)) {
      irArriba();
      return;
    }

    const { stock, ...resto } = valores;
    const datos = { ...resto, imagen: foto, ubicacion: gps.ubicacion };
    const cambios = guardado ? cambiosDeProducto(guardado, datos) : null;
    if (cambios && Object.keys(cambios).length === 0) {
      setNota('No hay cambios que guardar');
      return;
    }

    enviando.current = true;
    setEnCurso('guardar');
    const resultado = guardado ? await onEditar(guardado.id, cambios) : await onAgregar({ ...datos, stock });
    enviando.current = false;
    if (!montado.current) return;
    setEnCurso('');
    if (!resultado.ok) {
      const campo = resultado.codigo === 'CODIGO_BARRAS_EN_USO' ? 'codigo' : CAMPOS_SERVIDOR[resultado.campo];
      if (campo) {
        // El error va al lado del campo que lo causó
        setErrores({ ...SIN_ERRORES, [campo]: resultado.error });
        if (campo === 'codigo' || campo === 'nombre' || campo === 'precio') irArriba();
      } else {
        setError(resultado.error);
      }
      return;
    }
    // Los datos ya están en el servidor; falta solo la foto. Se sigue aquí, editando el
    // producto guardado, para no tener que tomarla de nuevo ni crear otro igual.
    if (resultado.errorFoto && resultado.producto) {
      setGuardado(resultado.producto);
      setTextos(textosDeProducto(resultado.producto));
      setPropuesto(SIN_PROPUESTA);
      setError(`Los datos se guardaron, pero la foto no. ${resultado.errorFoto}. Toca Guardar cambios para reintentar.`);
      return;
    }
    onTerminar(`${esAlta ? 'Producto agregado' : 'Cambios guardados'}: ${valores.nombre}`);
  };

  const eliminar = async () => {
    if (enviando.current) return;
    enviando.current = true;
    setError('');
    setEnCurso('eliminar');
    const resultado = await onEliminar(guardado.id);
    enviando.current = false;
    if (!montado.current) return;
    setEnCurso('');
    if (resultado.ok) {
      onTerminar(`Producto eliminado: ${guardado.nombre}`);
      return;
    }
    setConfirmandoBaja(false);
    setError(resultado.error);
  };

  const { sugerencia } = ayuda;
  const errorSensor = camara.error || gps.error;
  const sensorBloqueado = camara.error ? camara.bloqueado : gps.bloqueado;

  return (
    // El teclado lo atiende el ContenedorTeclado de MarcoPrincipal: otro aquí lo sumaría dos veces
    <View style={styles.container}>
      {/* Fijo arriba: la pregunta de Atrás se ve aunque se haya bajado hasta el final */}
      <View style={styles.barra}>
        <View style={styles.ancho}>
          {alDescartar ? (
            <Confirmacion
              texto="Hay cambios sin guardar. ¿Salir y perderlos?"
              textoConfirmar="Sí, descartar"
              onConfirmar={alDescartar}
              onVolver={() => setAlDescartar(null)}
              peligro
            />
          ) : (
            <Boton
              texto="‹ Inventario"
              variante="fantasma"
              compacto
              onPress={() => salir(onCerrar)}
              disabled={ocupado}
              style={styles.volver}
              accessibilityLabel="Volver al inventario"
            />
          )}
        </View>
      </View>

      <ScrollView
        ref={desplazable}
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
        // La pregunta de eliminar es más alta que el botón: se baja para que se vea completa
        onContentSizeChange={() => {
          if (confirmandoBaja) desplazable.current?.scrollToEnd();
        }}
      >
        <Encabezado
          titulo={esAlta ? 'Nuevo producto' : 'Editar producto'}
          subtitulo={esAlta ? 'Escanea el código o escribe los datos' : guardado.nombre}
        />

        {/* ---------- Código de barras ---------- */}
        <CampoTexto
          etiqueta="Código de barras · opcional"
          placeholder="Ej.: 7861234567898"
          value={textos.codigo}
          onChangeText={escribir('codigo')}
          keyboardType="number-pad"
          maxLength={20}
          error={errores.codigo}
          estilo={styles.campoCodigo}
        />
        <View style={styles.acciones}>
          <Boton texto="Escanear" variante="secundario" compacto onPress={() => setEscaneando(true)} disabled={ocupado} />
          {esAlta && textos.codigo ? (
            <Boton
              texto="Buscar datos"
              variante="secundario"
              compacto
              onPress={buscarDatos}
              cargando={ayuda.fase === 'buscando'}
              disabled={ocupado}
              accessibilityLabel="Buscar datos en Open Food Facts"
            />
          ) : null}
          {textos.codigo ? (
            <Boton
              texto="Quitar"
              variante="fantasma"
              compacto
              onPress={() => escribir('codigo')('')}
              disabled={ocupado}
              accessibilityLabel="Quitar código de barras"
            />
          ) : null}
        </View>
        {repetido ? (
          <View style={styles.repetido}>
            <Text style={styles.aviso} accessibilityLiveRegion="polite">
              “{repetido.nombre}” ya tiene ese código.
            </Text>
            <Boton
              texto="Abrir ese producto"
              variante="secundario"
              compacto
              onPress={() => salir(() => onAbrirProducto(repetido))}
              disabled={ocupado}
              style={styles.alInicio}
            />
          </View>
        ) : null}

        {/* ---------- Ayuda de Open Food Facts ---------- */}
        {ayuda.fase === 'buscando' || ayuda.fase === 'sinDatos' || ayuda.fase === 'fallo' ? (
          <Text style={[styles.detalle, styles.separado]} accessibilityLiveRegion="polite">
            {ayuda.fase === 'buscando' ? 'Buscando datos del producto… Puedes seguir escribiendo.' : ayuda.mensaje}
          </Text>
        ) : null}
        {esAlta && sugerencia ? (
          <Tarjeta plana style={styles.sugerencia}>
            <Text style={styles.textoFuerte} accessibilityLiveRegion="polite">
              {sugerencia.nombre ? `Sugerencia: ${sugerencia.nombre}` : 'Open Food Facts conoce este código'}
            </Text>
            <Text style={styles.detalle}>
              {ayuda.mensaje ? `${ayuda.mensaje} ` : ''}Revisa los datos antes de guardar.
            </Text>
            <View style={styles.accionesSugerencia}>
              {sugerencia.nombre && textos.nombre !== sugerencia.nombre ? (
                <Boton
                  texto="Usar este nombre"
                  variante="fantasma"
                  compacto
                  onPress={() => escribir('nombre')(sugerencia.nombre)}
                />
              ) : null}
              {sugerencia.foto && foto !== sugerencia.foto ? (
                <Boton texto="Usar esta foto" variante="fantasma" compacto onPress={() => fijarFoto(sugerencia.foto)} />
              ) : null}
            </View>
            <AtribucionOpenFoodFacts codigo={sugerencia.codigo} />
          </Tarjeta>
        ) : null}

        {/* ---------- Datos ---------- */}
        <CampoTexto
          etiqueta="Nombre"
          placeholder="Ej.: Arroz 1 kg"
          value={textos.nombre}
          onChangeText={escribir('nombre')}
          maxLength={NOMBRE_MAXIMO}
          error={errores.nombre}
        />
        <View style={styles.fila}>
          <CampoTexto
            etiqueta="Precio"
            placeholder="0.00"
            value={textos.precio}
            onChangeText={escribir('precio')}
            keyboardType="decimal-pad"
            error={errores.precio}
            estilo={styles.mitad}
          />
          {esAlta ? (
            <CampoTexto
              etiqueta="Stock inicial"
              placeholder="0"
              value={textos.stock}
              onChangeText={escribir('stock')}
              keyboardType="number-pad"
              error={errores.stock}
              estilo={styles.mitad}
            />
          ) : null}
        </View>
        {esAlta ? null : (
          <Text style={[styles.detalle, styles.separado]}>El stock se cambia desde la lista, con − y +, o contando.</Text>
        )}

        {/* ---------- Vencimiento y stock mínimo ---------- */}
        <CampoFecha
          etiqueta="Fecha de vencimiento · opcional"
          valor={textos.vencimiento}
          onCambiar={escribir('vencimiento')}
          error={errores.vencimiento}
          disabled={ocupado}
        />
        <CampoTexto
          etiqueta="Stock mínimo · opcional"
          placeholder={`${STOCK_BAJO} (el de la tienda)`}
          value={textos.stockMinimo}
          onChangeText={escribir('stockMinimo')}
          keyboardType="number-pad"
          maxLength={6}
          error={errores.stockMinimo}
          estilo={styles.campoMinimo}
        />
        <Text style={[styles.detalle, styles.separado]}>
          Se marca “stock bajo” al llegar a esta cantidad. Vacío: {STOCK_BAJO} unidades.
        </Text>

        {/* ---------- Foto ---------- */}
        <Text style={styles.etiqueta}>Foto · opcional</Text>
        <View style={styles.filaFoto}>
          {foto ? (
            <Image source={{ uri: foto }} style={styles.vistaPrevia} accessibilityLabel="Vista previa de la foto" />
          ) : (
            <View style={[styles.vistaPrevia, styles.vistaPreviaVacia]}>
              <Text style={styles.textoSinFoto}>Sin foto</Text>
            </View>
          )}
          <View style={styles.botonesFoto}>
            <Boton
              texto={foto ? 'Cambiar foto' : 'Tomar foto'}
              variante="secundario"
              onPress={camara.tomar}
              disabled={ocupado}
              compacto
            />
            <Boton texto="Galería" variante="secundario" onPress={camara.elegir} disabled={ocupado} compacto />
            {foto ? (
              <Boton
                texto="Quitar"
                variante="fantasma"
                onPress={camara.quitar}
                disabled={ocupado}
                compacto
                accessibilityLabel="Quitar foto"
              />
            ) : null}
          </View>
        </View>

        {camara.aviso ? (
          <Text style={[styles.detalle, styles.separado]} accessibilityLiveRegion="polite">
            {camara.aviso}
          </Text>
        ) : null}

        {/* ---------- Ubicación ---------- */}
        <Text style={styles.etiqueta}>Ubicación del depósito · opcional</Text>
        {gps.ubicacion ? (
          <Tarjeta plana style={styles.ubicacion}>
            <Text style={styles.coordenadas}>
              {gps.ubicacion.latitud.toFixed(6)}, {gps.ubicacion.longitud.toFixed(6)}
            </Text>
            <Text style={styles.detalle}>
              Precisión: {gps.ubicacion.precision == null ? 'no disponible' : `~${Math.round(gps.ubicacion.precision)} m`}
            </Text>
            <View style={styles.accionesUbicacion}>
              <Boton texto="Ver en mapa" variante="fantasma" onPress={() => abrirMapa(gps.ubicacion)} compacto />
              <Boton
                texto="Actualizar"
                variante="fantasma"
                onPress={gps.obtener}
                cargando={gps.consultando}
                disabled={ocupado}
                compacto
                accessibilityLabel="Actualizar ubicación"
              />
              <Boton
                texto="Quitar"
                variante="fantasma"
                onPress={gps.quitar}
                disabled={ocupado || gps.consultando}
                compacto
                accessibilityLabel="Quitar ubicación"
              />
            </View>
          </Tarjeta>
        ) : (
          <Boton
            texto="Registrar ubicación"
            variante="secundario"
            onPress={gps.obtener}
            cargando={gps.consultando}
            disabled={ocupado}
            compacto
            style={[styles.alInicio, styles.separado]}
          />
        )}

        {errorSensor ? (
          <View style={styles.separado}>
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {errorSensor}
            </Text>
            {sensorBloqueado ? <BotonAjustes style={styles.alInicio} /> : null}
          </View>
        ) : null}

        {/* ---------- Guardar y eliminar ---------- */}
        <NotaConexion visible={sinConexion} />
        {error ? (
          <Text style={[styles.error, styles.separado]} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        {nota ? (
          <Text style={[styles.detalle, styles.separado]} accessibilityLiveRegion="polite">
            {nota}
          </Text>
        ) : null}
        <Boton
          texto={esAlta ? 'Agregar producto' : 'Guardar cambios'}
          onPress={guardar}
          cargando={enCurso === 'guardar'}
          disabled={ocupado || confirmandoBaja}
        />

        {!esAlta && confirmandoBaja ? (
          <Confirmacion
            texto={`¿Eliminar “${guardado.nombre}”? Dejará de verse en el catálogo y en el inventario. Las solicitudes que ya lo incluyen lo conservan.`}
            textoConfirmar="Sí, eliminar"
            onConfirmar={eliminar}
            onVolver={() => setConfirmandoBaja(false)}
            cargando={enCurso === 'eliminar'}
            peligro
          />
        ) : null}
        {!esAlta && !confirmandoBaja ? (
          <Boton
            texto="Eliminar producto"
            variante="peligro"
            onPress={() => setConfirmandoBaja(true)}
            disabled={ocupado}
            style={styles.eliminar}
          />
        ) : null}
      </ScrollView>

      {escaneando ? <EscanerCodigo onCodigo={recibirCodigo} onCerrar={() => setEscaneando(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  barra: {
    borderBottomWidth: LINEA,
    borderBottomColor: COLORES.borde,
    paddingHorizontal: ESPACIO.xl,
    paddingBottom: ESPACIO.xs,
  },
  ancho: {
    width: '100%',
    maxWidth: ANCHO_MAXIMO - ESPACIO.xl * 2,
    alignSelf: 'center',
  },
  volver: {
    alignSelf: 'flex-start',
    marginLeft: -ESPACIO.sm,
    marginTop: ESPACIO.xs,
  },
  contenido: {
    ...CENTRADO,
    padding: ESPACIO.xl,
  },
  campoCodigo: {
    marginBottom: ESPACIO.sm,
  },
  campoMinimo: {
    marginBottom: ESPACIO.xs,
  },
  acciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ESPACIO.sm,
    marginBottom: ESPACIO.xl,
  },
  alInicio: {
    alignSelf: 'flex-start',
  },
  repetido: {
    gap: ESPACIO.sm,
    marginBottom: ESPACIO.xl,
  },
  aviso: {
    color: COLORES.aviso,
    fontSize: 14,
  },
  sugerencia: {
    gap: ESPACIO.xs,
    marginBottom: ESPACIO.xl,
  },
  accionesSugerencia: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginLeft: -ESPACIO.sm,
  },
  fila: {
    flexDirection: 'row', // Precio y stock en la misma fila
    gap: ESPACIO.md,
  },
  mitad: {
    flex: 1,
  },
  etiqueta: {
    ...TIPO.caption,
    marginBottom: ESPACIO.sm,
  },
  textoFuerte: {
    ...TIPO.cuerpoFuerte,
  },
  detalle: {
    ...TIPO.detalle,
    lineHeight: 18,
  },
  separado: {
    marginBottom: ESPACIO.xl,
  },
  filaFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIO.lg,
    marginBottom: ESPACIO.xl,
  },
  vistaPrevia: {
    width: 72,
    height: 72,
    borderRadius: RADIO.md,
  },
  vistaPreviaVacia: {
    backgroundColor: COLORES.relleno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoSinFoto: {
    fontSize: 12,
    color: COLORES.textoSuave,
  },
  botonesFoto: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap', // Si no entran en una fila, pasan a la siguiente
    gap: ESPACIO.sm,
  },
  ubicacion: {
    marginBottom: ESPACIO.xl,
    gap: ESPACIO.xs,
  },
  coordenadas: {
    ...TIPO.cuerpoFuerte,
    fontVariant: ['tabular-nums'],
  },
  accionesUbicacion: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ESPACIO.xs,
    marginLeft: -ESPACIO.sm, // Alinea el texto de los botones con las coordenadas
  },
  error: {
    color: COLORES.peligro,
    fontSize: 14,
    marginBottom: ESPACIO.sm,
  },
  eliminar: {
    marginTop: ESPACIO.md,
  },
});
