/**
 * InventarioScreen — Alta de productos (con foto y ubicación) y ajuste de stock.
 *
 * Props:
 * - productos: lista de productos (viene del estado de App.js)
 * - onAgregar: función que agrega un producto (nombre, precio, stock, imagen, ubicacion)
 * - onSumarStock: función que suma 1 al stock de un producto
 * - onRestarStock: función que resta 1 al stock de un producto (mínimo 0)
 */
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useState } from 'react';
import { FlatList, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import Boton from '../components/ui/Boton';
import CampoTexto from '../components/ui/CampoTexto';
import Encabezado from '../components/ui/Encabezado';
import EstadoVacio from '../components/ui/EstadoVacio';
import Etiqueta from '../components/ui/Etiqueta';
import Miniatura from '../components/ui/Miniatura';
import Tarjeta from '../components/ui/Tarjeta';
import { COLORES, ESPACIO, LINEA, RADIO, TIPO, formatearPrecio } from '../theme';
import { describirStock, esStockBajo } from '../utils/stock';

// Errores vacíos de cada campo del formulario
const SIN_ERRORES = { nombre: '', precio: '', stock: '' };

/**
 * Abre la ubicación en Google Maps (app o navegador, según el dispositivo).
 */
const abrirMapa = (ubicacion) => {
  const url = `https://www.google.com/maps/search/?api=1&query=${ubicacion.latitud},${ubicacion.longitud}`;
  Linking.openURL(url).catch((e) => console.log('No se pudo abrir el mapa:', e));
};

export default function InventarioScreen({ productos, onAgregar, onSumarStock, onRestarStock }) {
  // Estado local del formulario. Los inputs siempre guardan texto (string),
  // por eso precio y stock se convierten a número antes de guardar.
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [stock, setStock] = useState('');
  const [imagen, setImagen] = useState(null); // URI de la foto tomada (null = sin foto)
  const [ubicacion, setUbicacion] = useState(null); // Coordenadas del depósito/almacén
  const [consultandoUbicacion, setConsultandoUbicacion] = useState(false);
  const [errores, setErrores] = useState(SIN_ERRORES); // Error de cada campo
  const [error, setError] = useState(''); // Error general (cámara, galería, ubicación)
  const [exito, setExito] = useState(''); // Confirmación después de agregar
  // El formulario empieza abierto solo si todavía no hay productos
  const [formularioAbierto, setFormularioAbierto] = useState(productos.length === 0);

  const stockBajo = productos.filter((p) => p.stock === 0 || esStockBajo(p.stock)).length;

  /**
   * Abre la cámara del dispositivo para fotografiar el producto.
   * Es "async" porque pedir permiso y abrir la cámara son operaciones que
   * tardan; con "await" esperamos el resultado antes de seguir.
   */
  const tomarFoto = async () => {
    try {
      // 1. Solicitamos el permiso para usar la cámara
      const permiso = await ImagePicker.requestCameraPermissionsAsync();
      if (!permiso.granted) {
        setError('Debes permitir el acceso a la cámara');
        return;
      }

      // 2. Abrimos la cámara
      const resultado = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'], // Solo fotos (no videos)
        allowsEditing: true, // Permite recortar la foto
        aspect: [1, 1], // Recorte cuadrado
        quality: 0.5, // Calidad media para que la imagen pese menos
      });

      // 3. Si el usuario tomó la foto (no canceló), guardamos su URI
      if (!resultado.canceled) {
        setImagen(resultado.assets[0].uri);
        setError('');
      }
    } catch (e) {
      // Por ejemplo: el dispositivo no tiene cámara
      console.log('Error al tomar la foto:', e);
      setError('No se pudo abrir la cámara');
    }
  };

  /**
   * Abre la galería del dispositivo para seleccionar una imagen del producto.
   * Los errores se muestran como texto (Alert no funciona en web).
   */
  const seleccionarImagen = async () => {
    try {
      // 1. Solicitamos permiso para acceder a la galería
      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) {
        setError('Debes permitir el acceso a la galería');
        return;
      }

      // 2. Abrimos la galería
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      // 3. Si el usuario eligió una imagen (no canceló), guardamos su URI
      if (!resultado.canceled) {
        setImagen(resultado.assets[0].uri);
        setError('');
      }
    } catch (e) {
      console.log('Error al seleccionar imagen:', e);
      setError('No se pudo abrir la galería');
    }
  };

  /**
   * Obtiene la ubicación GPS actual como referencia del almacén/depósito.
   */
  const obtenerUbicacion = async () => {
    try {
      setConsultandoUbicacion(true);

      // 1. Solicitamos permiso de ubicación en primer plano
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        setError('Autoriza el acceso a tu ubicación para registrarla');
        return;
      }

      // 2. Obtenemos la posición actual con precisión balanceada (rápido y preciso)
      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      // 3. Guardamos las coordenadas en el estado
      setUbicacion({
        latitud: posicion.coords.latitude,
        longitud: posicion.coords.longitude,
        precision: posicion.coords.accuracy,
      });
      setError('');
    } catch (e) {
      console.log('Error al obtener ubicación:', e);
      setError('No se pudo obtener la ubicación actual');
    } finally {
      // Se ejecuta siempre (con o sin error) para quitar el indicador de carga
      setConsultandoUbicacion(false);
    }
  };

  /**
   * Valida cada campo por separado y devuelve los errores encontrados.
   * Así el usuario ve exactamente qué campo corregir.
   */
  const validar = () => {
    const nuevos = { ...SIN_ERRORES };
    // Se acepta coma o punto en el precio
    const precioNumero = Number(precio.replace(',', '.'));
    const stockNumero = Number(stock);

    if (!nombre.trim()) nuevos.nombre = 'Escribe el nombre del producto';
    if (!precio.trim()) nuevos.precio = 'Requerido';
    else if (Number.isNaN(precioNumero) || precioNumero <= 0) nuevos.precio = 'Debe ser mayor a 0';
    if (!stock.trim()) nuevos.stock = 'Requerido';
    else if (!Number.isInteger(stockNumero) || stockNumero < 0) nuevos.stock = 'Entero desde 0';

    return { nuevos, precioNumero, stockNumero };
  };

  /**
   * Valida el formulario y envía el producto nuevo a App.js.
   */
  const guardar = () => {
    const { nuevos, precioNumero, stockNumero } = validar();
    setErrores(nuevos);
    // Object.values devuelve los mensajes; some revisa si al menos uno no está vacío
    if (Object.values(nuevos).some((mensaje) => mensaje)) return;

    // Enviamos el producto a App.js, limpiamos el formulario y lo cerramos
    onAgregar(nombre.trim(), precioNumero, stockNumero, imagen, ubicacion);
    setExito(`Producto agregado: ${nombre.trim()}`);
    setNombre('');
    setPrecio('');
    setStock('');
    setImagen(null);
    setUbicacion(null);
    setError('');
    setFormularioAbierto(false);
  };

  // Abre o cierra el formulario. Al abrirlo se borra el mensaje de éxito anterior.
  const alternarFormulario = () => {
    setExito('');
    setFormularioAbierto(!formularioAbierto);
  };

  // Al escribir en un campo, se borra su error (el usuario ya lo está corrigiendo)
  const cambiarCampo = (campo, setter) => (valor) => {
    setter(valor);
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
  };


  // ---------- Formulario de producto nuevo ----------
  // Se guarda en una variable para usarlo como encabezado de la lista:
  // así el formulario y los productos se desplazan juntos (scroll).
  const formulario = (
    <View>
      <Encabezado
        titulo="Inventario"
        subtitulo="Agrega productos y ajusta el stock"
        derecha={
          <Boton
            texto={formularioAbierto ? 'Cerrar' : '+ Nuevo'}
            variante={formularioAbierto ? 'secundario' : 'primario'}
            onPress={alternarFormulario}
            compacto
            accessibilityLabel={formularioAbierto ? 'Cerrar formulario' : 'Agregar producto nuevo'}
          />
        }
      />

      {exito ? (
        <View style={styles.exito} accessibilityLiveRegion="polite">
          <Text style={styles.textoExito}>{exito}</Text>
        </View>
      ) : null}

      {formularioAbierto && (
        <Tarjeta style={styles.tarjetaFormulario}>
          <Text style={styles.tituloSeccion}>Nuevo producto</Text>

          {/* Cada campo tiene su rótulo visible arriba y su propio mensaje de error */}
          <CampoTexto
            etiqueta="Nombre"
            placeholder="Ej.: Arroz 1 kg"
            value={nombre}
            onChangeText={cambiarCampo('nombre', setNombre)}
            error={errores.nombre}
          />
          <View style={styles.fila}>
            {/* keyboardType abre el teclado numérico en el celular */}
            <CampoTexto
              etiqueta="Precio"
              placeholder="0.00"
              value={precio}
              onChangeText={cambiarCampo('precio', setPrecio)}
              keyboardType="decimal-pad"
              error={errores.precio}
              estilo={styles.inputMitad}
            />
            <CampoTexto
              etiqueta="Stock inicial"
              placeholder="0"
              value={stock}
              onChangeText={cambiarCampo('stock', setStock)}
              keyboardType="number-pad"
              error={errores.stock}
              estilo={styles.inputMitad}
            />
          </View>

          {/* Foto: vista previa (o recuadro vacío) + botones de cámara y galería */}
          <Text style={styles.etiqueta}>Foto · opcional</Text>
          <View style={styles.filaFoto}>
            {imagen ? (
              <Image
                source={{ uri: imagen }}
                style={styles.vistaPrevia}
                accessibilityLabel="Vista previa de la foto"
              />
            ) : (
              <View style={[styles.vistaPrevia, styles.vistaPreviaVacia]} accessible={false}>
                <Text style={styles.textoSinFoto}>Sin foto</Text>
              </View>
            )}
            <View style={styles.botonesFoto}>
              <Boton
                texto={imagen ? 'Cambiar foto' : 'Tomar foto'}
                variante="secundario"
                onPress={tomarFoto}
                compacto
              />
              <Boton texto="Galería" variante="secundario" onPress={seleccionarImagen} compacto />
              {imagen ? (
                <Boton texto="Quitar" variante="fantasma" onPress={() => setImagen(null)} compacto />
              ) : null}
            </View>
          </View>

          {/* Ubicación del depósito */}
          <Text style={styles.etiqueta}>Ubicación del depósito · opcional</Text>
          {ubicacion ? (
            // Bloque gris con las coordenadas obtenidas
            <Tarjeta plana style={styles.tarjetaUbicacion}>
              <View style={styles.coordenadas}>
                <Text style={styles.textoUbicacion}>
                  {ubicacion.latitud.toFixed(6)}, {ubicacion.longitud.toFixed(6)}
                </Text>
                <Text style={styles.detalle}>
                  Precisión:{' '}
                  {ubicacion.precision == null ? 'no disponible' : `~${Math.round(ubicacion.precision)} m`}
                </Text>
              </View>
              <View style={styles.accionesUbicacion}>
                <Boton texto="Ver en mapa" variante="fantasma" onPress={() => abrirMapa(ubicacion)} compacto />
                <Boton
                  texto="Actualizar"
                  variante="fantasma"
                  onPress={obtenerUbicacion}
                  cargando={consultandoUbicacion}
                  compacto
                  accessibilityLabel="Actualizar ubicación"
                />
              </View>
            </Tarjeta>
          ) : (
            <Boton
              texto="Registrar ubicación"
              variante="secundario"
              onPress={obtenerUbicacion}
              cargando={consultandoUbicacion}
              compacto
              style={styles.botonUbicacion}
            />
          )}

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          {/* Acción principal del formulario */}
          <Boton texto="Agregar producto" onPress={guardar} style={styles.botonGuardar} />
        </Tarjeta>
      )}

      <View style={styles.tituloLista}>
        <Text style={styles.caption}>Productos · {productos.length}</Text>
        {stockBajo > 0 ? <Text style={styles.textoAviso}>{stockBajo} por reponer</Text> : null}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* ---------- Lista de productos con ajuste de stock ----------
          ListHeaderComponent dibuja el formulario arriba de la lista.
          keyboardShouldPersistTaps permite tocar botones con el teclado abierto. */}
      <FlatList
        data={productos}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={formulario}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <EstadoVacio
            titulo="Todavía no hay productos"
            detalle="Agrega el primero con el formulario de arriba."
          />
        }
        renderItem={({ item }) => {
          const estadoStock = describirStock(item.stock);
          return (
            <Tarjeta>
              <View style={styles.filaProducto}>
                <Miniatura imagen={item.imagen} nombre={item.nombre} tamano={48} />
                <View style={styles.info}>
                  <Text style={styles.nombre} numberOfLines={2}>
                    {item.nombre}
                  </Text>
                  <Text style={styles.detalle}>{formatearPrecio(item.precio)}</Text>
                  {estadoStock.tono ? <Etiqueta texto={estadoStock.texto} tono={estadoStock.tono} /> : null}
                </View>

                {/* Ajuste rápido de stock: control segmentado − / cantidad / + */}
                <View style={styles.stepper}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.botonStepper,
                      item.stock === 0 && styles.stepperInactivo,
                      pressed && styles.presionado,
                    ]}
                    onPress={() => onRestarStock(item)}
                    disabled={item.stock === 0}
                    hitSlop={4} // 40 px visibles + 4 de margen = 48 px de área táctil
                    accessibilityRole="button"
                    accessibilityState={{ disabled: item.stock === 0 }}
                    accessibilityLabel={`Restar 1 unidad a ${item.nombre}`}
                  >
                    <Text style={styles.signo}>−</Text>
                  </Pressable>
                  <Text
                    style={[styles.cantidad, item.stock === 0 && styles.cantidadAgotada]}
                    accessibilityLabel={`Stock: ${item.stock}`}
                  >
                    {item.stock}
                  </Text>
                  <Pressable
                    style={({ pressed }) => [styles.botonStepper, pressed && styles.presionado]}
                    onPress={() => onSumarStock(item)}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={`Sumar 1 unidad a ${item.nombre}`}
                  >
                    <Text style={styles.signo}>+</Text>
                  </Pressable>
                </View>
              </View>

              {/* Enlace al mapa del depósito donde está guardado el producto */}
              {item.ubicacion && (
                <Pressable
                  style={({ pressed }) => [styles.enlaceMapa, pressed && styles.presionado]}
                  onPress={() => abrirMapa(item.ubicacion)}
                  accessibilityRole="link"
                  accessibilityLabel={`Ver ubicación de ${item.nombre} en el mapa`}
                >
                  <Text style={styles.textoEnlace}>Ver ubicación en mapa</Text>
                  <Text style={styles.coordenadasFila}>
                    {item.ubicacion.latitud.toFixed(4)}, {item.ubicacion.longitud.toFixed(4)}
                  </Text>
                </Pressable>
              )}
            </Tarjeta>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  lista: {
    padding: ESPACIO.xl, // El padding va dentro de la lista para que el scroll llegue a los bordes
    paddingTop: ESPACIO.xxl,
  },
  exito: {
    backgroundColor: COLORES.exitoFondo,
    paddingVertical: ESPACIO.md,
    paddingHorizontal: ESPACIO.lg,
    borderRadius: 12,
    marginBottom: ESPACIO.lg,
  },
  textoExito: {
    color: COLORES.exito,
    fontWeight: '600',
  },
  tarjetaFormulario: {
    padding: ESPACIO.xl,
    marginBottom: ESPACIO.xl,
  },
  tituloSeccion: {
    ...TIPO.cuerpoFuerte,
    fontSize: 17,
    marginBottom: ESPACIO.xl,
  },
  etiqueta: {
    ...TIPO.caption,
    marginBottom: ESPACIO.sm,
  },
  caption: {
    ...TIPO.caption,
  },
  fila: {
    flexDirection: 'row', // Precio y stock en la misma fila
    gap: ESPACIO.md,
  },
  inputMitad: {
    flex: 1, // Cada input ocupa la mitad de la fila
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
    fontSize: 11,
    color: COLORES.textoSuave,
  },
  botonesFoto: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap', // Si no entran en una fila, pasan a la siguiente
    gap: ESPACIO.sm,
  },
  botonUbicacion: {
    alignSelf: 'flex-start',
    marginBottom: ESPACIO.xl,
  },
  tarjetaUbicacion: {
    marginBottom: ESPACIO.xl,
    gap: ESPACIO.sm,
  },
  coordenadas: {
    gap: 2,
  },
  textoUbicacion: {
    ...TIPO.cuerpoFuerte,
    fontVariant: ['tabular-nums'],
  },
  accionesUbicacion: {
    flexDirection: 'row',
    gap: ESPACIO.xs,
    marginLeft: -ESPACIO.sm, // Alinea el texto de los botones con las coordenadas
  },
  error: {
    color: COLORES.peligro,
    marginBottom: ESPACIO.lg,
  },
  botonGuardar: {
    marginTop: ESPACIO.xs,
  },
  tituloLista: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: ESPACIO.sm,
    marginBottom: ESPACIO.md,
  },
  textoAviso: {
    color: COLORES.aviso,
    fontSize: 13,
    fontWeight: '600',
  },
  filaProducto: {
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
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORES.relleno,
    borderRadius: RADIO.pill,
  },
  botonStepper: {
    width: 40,
    height: 40,
    borderRadius: RADIO.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInactivo: {
    opacity: 0.3,
  },
  signo: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORES.texto,
  },
  cantidad: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: COLORES.texto,
    fontVariant: ['tabular-nums'],
  },
  cantidadAgotada: {
    color: COLORES.peligro, // El stock en 0 se resalta en rojo para reponerlo
  },
  enlaceMapa: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginTop: ESPACIO.md,
    paddingTop: ESPACIO.sm,
    borderTopWidth: LINEA,
    borderTopColor: COLORES.borde,
  },
  presionado: {
    opacity: 0.6,
  },
  textoEnlace: {
    color: COLORES.texto,
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  coordenadasFila: {
    ...TIPO.detalle,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
