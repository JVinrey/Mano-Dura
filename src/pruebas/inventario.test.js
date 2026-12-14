/**
 * inventario.test.js — CRUD de productos, escáner y sugerencias, con la app completa.
 *
 * La cámara es simulada: leer(codigo) hace lo que haría expo-camera al ver un código.
 * Open Food Facts se simula en fetch, así que también se prueba su servicio real.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Camera } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { AppState, BackHandler, Linking, Platform } from 'react-native';

import App from '../../App';
import { descargarImagen } from '../services/archivos';
import { ErrorNegocio } from '../services/errores';
import { olvidarConsultas } from '../services/openFoodFacts';
import * as sesion from '../services/sesion';
import * as tienda from '../services/tienda';
import { ADMIN, crearCliente, crearProducto, diferida } from './datos';
import { vaciarBases } from './sqliteDeNode';

let mockCamara = null; // Props de la cámara encendida (null = apagada)
jest.mock('expo-camera', () => {
  const { useEffect } = jest.requireActual('react');
  function CameraView(props) {
    mockCamara = props;
    useEffect(
      () => () => {
        mockCamara = null;
      },
      []
    );
    return null;
  }
  return { CameraView, Camera: { getCameraPermissionsAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn() } };
});
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
jest.mock('../services/archivos', () => ({ descargarImagen: jest.fn() }));
jest.mock('../services/tienda');
jest.mock('../services/sesion');
jest.mock('../services/notificaciones');
jest.mock('expo-sqlite', () => jest.requireActual('./sqliteDeNode'));
jest.mock('expo-network', () => jest.requireActual('./redSimulada'));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => {},
}));

const COLA = '5449000000996';
const FOTO = 'https://images.openfoodfacts.org/images/products/544/900/000/0996/front_en.1129.400.jpg';
const UBICACION = { latitud: -0.18, longitud: -78.46, precision: 12 };
const permiso = (status, canAskAgain = true) => ({ status, granted: status === 'granted', canAskAgain });

const boton = (nombre) => screen.getByRole('button', { name: nombre });
const tocar = (nombre) => fireEvent.press(boton(nombre));
const pestana = (nombre) => fireEvent.press(screen.getByRole('tab', { name: nombre }));
const campo = (nombre) => screen.getByLabelText(nombre);
const escribir = (nombre, valor) => fireEvent.changeText(campo(nombre), valor);
const titulo = (nombre) => screen.queryByRole('header', { name: nombre });
const leer = (data, type = 'ean13') => act(async () => mockCamara.onBarcodeScanned({ data, type }));

const responder = (status, cuerpo) => ({
  ok: status === 200,
  status,
  text: async () => (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)),
});
const productoOff = (product) => responder(200, { status: 'success', product });

async function abrirInventario(productos = [crearProducto(), crearProducto({ id: '2', nombre: 'Leche', codigoBarras: '7501000000012' })]) {
  tienda.listarProductos.mockResolvedValue(productos);
  await render(<App />);
  await pestana('Inventario');
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  vaciarBases();
  olvidarConsultas();
  mockCamara = null;
  AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
  sesion.restaurarSesion.mockResolvedValue(ADMIN);
  sesion.cerrarSesion.mockResolvedValue(undefined);
  tienda.listarSolicitudes.mockResolvedValue([]);
  tienda.listarPagos.mockResolvedValue([]);
  tienda.listarClientes.mockResolvedValue([crearCliente({ deuda: 7.5 })]);
  Camera.getCameraPermissionsAsync.mockResolvedValue(permiso('granted'));
  global.fetch = jest.fn().mockResolvedValue(
    productoOff({ product_name: 'Coca-Cola Original', brands: 'Coca-Cola', quantity: '330 ml', image_front_url: FOTO })
  );
  descargarImagen.mockResolvedValue({ uri: 'file:///cache/off.jpg', bytes: 12000 });
});

it('inicio: muestra el valor del inventario y el total por cobrar', async () => {
  tienda.listarProductos.mockResolvedValue([crearProducto({ precio: 1.5, stock: 10 })]);
  await render(<App />);
  expect(screen.getByText('Valor del inventario')).toBeOnTheScreen();
  expect(screen.getByText('$15.00')).toBeOnTheScreen();
  expect(screen.getByText('$7.50')).toBeOnTheScreen();
});

describe('crear', () => {
  it('con todos los datos: código, foto y ubicación', async () => {
    ImagePicker.requestCameraPermissionsAsync.mockResolvedValue(permiso('granted'));
    ImagePicker.launchCameraAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///pan.jpg' }] });
    Location.requestForegroundPermissionsAsync.mockResolvedValue(permiso('granted'));
    Location.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: -0.18, longitude: -78.46, accuracy: 12 } });
    tienda.agregarProducto.mockResolvedValue({ producto: crearProducto({ id: '3' }), errorFoto: null });

    await abrirInventario();
    await tocar('Agregar producto nuevo');
    await escribir('Código de barras · opcional', '036000291452');
    await escribir('Nombre', 'Pan');
    await escribir('Precio', '0,25');
    await escribir('Stock inicial', '12');
    await tocar('Tomar foto');
    await tocar('Registrar ubicación');
    await tocar('Agregar producto');

    expect(tienda.agregarProducto).toHaveBeenCalledTimes(1);
    expect(tienda.agregarProducto).toHaveBeenCalledWith({
      nombre: 'Pan',
      precio: 0.25,
      stock: 12,
      codigoBarras: '0036000291452',
      fechaVencimiento: null,
      stockMinimo: null,
      imagen: 'file:///pan.jpg',
      ubicacion: UBICACION,
    });
    expect(screen.getByText('Producto agregado: Pan')).toBeOnTheScreen();
  });

  it('muestra el error de cada campo y no llama al servidor', async () => {
    await abrirInventario();
    await tocar('Agregar producto nuevo');
    await escribir('Código de barras · opcional', '5449000000997');
    await tocar('Agregar producto');
    expect(screen.getByText('Escribe el nombre del producto')).toBeOnTheScreen();
    expect(screen.getAllByText('Requerido')).toHaveLength(2);
    expect(screen.getByText('El código no es válido: revisa los números')).toBeOnTheScreen();
    expect(tienda.agregarProducto).not.toHaveBeenCalled();
  });

  it('dos toques seguidos crean un solo producto', async () => {
    const espera = diferida();
    tienda.agregarProducto.mockReturnValue(espera.promesa);
    await abrirInventario();
    await tocar('Agregar producto nuevo');
    await escribir('Nombre', 'Pan');
    await escribir('Precio', '1');
    await escribir('Stock inicial', '1');
    const guardar = boton('Agregar producto');
    await act(async () => {
      guardar.props.onClick();
      guardar.props.onClick();
    });
    expect(boton('Agregar producto').props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await act(async () => espera.resolver({ producto: crearProducto({ id: '3' }), errorFoto: null }));
    expect(tienda.agregarProducto).toHaveBeenCalledTimes(1);
  });

  it('si la foto no sube, sigue en el producto creado y reintenta solo la foto', async () => {
    ImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue(permiso('granted'));
    ImagePicker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///pan.jpg' }] });
    const creado = crearProducto({ id: '3', nombre: 'Pan', precio: 1, stock: 1 });
    tienda.agregarProducto.mockResolvedValue({ producto: creado, errorFoto: new ErrorNegocio('ARCHIVO_INVALIDO', 'Formato no válido') });
    tienda.editarProducto.mockResolvedValue({ producto: creado, errorFoto: null });

    await abrirInventario();
    await tocar('Agregar producto nuevo');
    await escribir('Nombre', 'Pan');
    await escribir('Precio', '1');
    await escribir('Stock inicial', '1');
    await tocar('Galería');
    await tocar('Agregar producto');
    expect(screen.getByText(/Los datos se guardaron, pero la foto no. Formato no válido/)).toBeOnTheScreen();

    await tocar('Guardar cambios');
    expect(tienda.editarProducto).toHaveBeenCalledWith('3', { imagen: 'file:///pan.jpg' });
    expect(tienda.agregarProducto).toHaveBeenCalledTimes(1);
  });
});

describe('leer', () => {
  it('busca por nombre o por código', async () => {
    await abrirInventario();
    await escribir('Buscar por nombre o código', 'arr');
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
    expect(screen.queryByText('Leche')).toBeNull();

    await escribir('Buscar por nombre o código', '75010');
    expect(screen.getByText('Leche')).toBeOnTheScreen();
    expect(screen.getByText('7501000000012')).toBeOnTheScreen();

    await escribir('Buscar por nombre o código', 'zzz');
    expect(screen.getByText('Sin resultados')).toBeOnTheScreen();
    await tocar('Limpiar búsqueda');
    expect(screen.getByText('Arroz')).toBeOnTheScreen();
  });
});

describe('editar', () => {
  const completo = () => crearProducto({ codigoBarras: COLA, imagen: 'http://servidor/7', ubicacion: UBICACION });

  it('envía solo lo que cambió', async () => {
    tienda.editarProducto.mockResolvedValue({ producto: completo(), errorFoto: null });
    await abrirInventario([completo()]);
    await tocar('Editar Arroz, $1.50');
    expect(campo('Precio').props.value).toBe('1.50');
    expect(screen.queryByLabelText('Stock inicial')).toBeNull();

    await escribir('Precio', '2');
    await tocar('Guardar cambios');
    expect(tienda.editarProducto).toHaveBeenCalledWith('1', { precio: 2 });
    expect(screen.getByText('Cambios guardados: Arroz')).toBeOnTheScreen();
  });

  it('sin cambios no llama al servidor', async () => {
    await abrirInventario([completo()]);
    await tocar('Editar Arroz, $1.50');
    await tocar('Guardar cambios');
    expect(tienda.editarProducto).not.toHaveBeenCalled();
    expect(screen.getByText('No hay cambios que guardar')).toBeOnTheScreen();
  });

  it('quita el código, la foto y la ubicación', async () => {
    tienda.editarProducto.mockResolvedValue({ producto: crearProducto(), errorFoto: null });
    await abrirInventario([completo()]);
    await tocar('Editar Arroz, $1.50');
    await tocar('Quitar código de barras');
    await tocar('Quitar foto');
    await tocar('Quitar ubicación');
    await tocar('Guardar cambios');
    expect(tienda.editarProducto).toHaveBeenCalledWith('1', { codigoBarras: null, imagen: null, ubicacion: null });
  });

  it('avisa un código repetido y ofrece abrir el otro producto', async () => {
    await abrirInventario();
    await tocar('Editar Arroz, $1.50');
    await escribir('Código de barras · opcional', '7501000000012');
    expect(screen.getByText('“Leche” ya tiene ese código.')).toBeOnTheScreen();
    await tocar('Guardar cambios');
    expect(screen.getByText('Ese código ya es de “Leche”')).toBeOnTheScreen();
    expect(tienda.editarProducto).not.toHaveBeenCalled();

    await tocar('Abrir ese producto');
    await tocar('Sí, descartar');
    expect(campo('Nombre').props.value).toBe('Leche');
  });

  it('si el servidor dice que el código está en uso, lo muestra en el campo', async () => {
    tienda.editarProducto.mockRejectedValue(new ErrorNegocio('CODIGO_BARRAS_EN_USO', 'Ya existe un producto con ese código de barras.'));
    await abrirInventario();
    await tocar('Editar Arroz, $1.50');
    await escribir('Código de barras · opcional', COLA);
    await tocar('Guardar cambios');
    expect(screen.getByText('Ya existe un producto con ese código de barras.')).toBeOnTheScreen();
    expect(campo('Código de barras · opcional').props.value).toBe(COLA);
  });

  it('sin conexión conserva lo escrito', async () => {
    tienda.editarProducto.mockRejectedValue(new ErrorNegocio('SIN_CONEXION', 'No hay conexión con el servidor'));
    await abrirInventario();
    await tocar('Editar Arroz, $1.50');
    await escribir('Nombre', 'Arroz integral');
    await tocar('Guardar cambios');
    expect(screen.getByText(/conexión/)).toBeOnTheScreen();
    expect(campo('Nombre').props.value).toBe('Arroz integral');
  });
});

describe('eliminar', () => {
  it('explica qué pasa, pide confirmación y elimina', async () => {
    tienda.eliminarProducto.mockResolvedValue(undefined);
    await abrirInventario();
    await tocar('Editar Arroz, $1.50');
    await tocar('Eliminar producto');
    expect(screen.getByText(/Dejará de verse en el catálogo.*solicitudes que ya lo incluyen lo conservan/)).toBeOnTheScreen();
    expect(tienda.eliminarProducto).not.toHaveBeenCalled();
    await tocar('Volver');

    await tocar('Eliminar producto');
    tienda.listarProductos.mockResolvedValue([crearProducto({ id: '2', nombre: 'Leche' })]);
    await tocar('Sí, eliminar');
    expect(tienda.eliminarProducto).toHaveBeenCalledWith('1');
    expect(screen.getByText('Producto eliminado: Arroz')).toBeOnTheScreen();
    expect(screen.queryByText('Arroz')).toBeNull();
  });

  it('si falla, el producto sigue abierto con el motivo', async () => {
    tienda.eliminarProducto.mockRejectedValue(new ErrorNegocio('NO_ENCONTRADO', 'El producto ya no existe'));
    await abrirInventario();
    await tocar('Editar Arroz, $1.50');
    await tocar('Eliminar producto');
    await tocar('Sí, eliminar');
    expect(screen.getByText('El producto ya no existe')).toBeOnTheScreen();
    expect(titulo('Editar producto')).toBeOnTheScreen();
  });
});

describe('salir con cambios sin guardar', () => {
  const sistemaReal = Platform.OS;
  const oyentes = [];
  // Como Android: atiende primero el que se suscribió último
  const atras = () => act(async () => [...oyentes].reverse().some((oyente) => oyente()));

  beforeEach(() => {
    Platform.OS = 'android';
    oyentes.length = 0;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_evento, oyente) => {
      oyentes.push(oyente);
      return { remove: () => oyentes.splice(oyentes.indexOf(oyente), 1) };
    });
  });
  afterEach(() => {
    Platform.OS = sistemaReal;
  });

  it('Atrás cierra el formulario sin cambios y después vuelve a Inicio', async () => {
    await abrirInventario();
    await tocar('Editar Arroz, $1.50');
    await atras();
    expect(titulo('Inventario')).toBeOnTheScreen();
    await atras();
    expect(titulo('Inicio')).toBeOnTheScreen();
  });

  it('Atrás pregunta si hay cambios; otro Atrás quita la pregunta', async () => {
    await abrirInventario();
    await tocar('Editar Arroz, $1.50');
    await escribir('Nombre', 'Otro');
    await atras();
    expect(screen.getByText('Hay cambios sin guardar. ¿Salir y perderlos?')).toBeOnTheScreen();
    await atras();
    expect(screen.queryByText('Hay cambios sin guardar. ¿Salir y perderlos?')).toBeNull();
    expect(campo('Nombre').props.value).toBe('Otro');

    await atras();
    await tocar('Sí, descartar');
    expect(titulo('Inventario')).toBeOnTheScreen();
    expect(tienda.editarProducto).not.toHaveBeenCalled();
  });

  it('el menú y Salir también preguntan', async () => {
    await abrirInventario();
    await tocar('Agregar producto nuevo');
    await escribir('Nombre', 'Pan');
    await pestana('Clientes');
    expect(titulo('Nuevo producto')).toBeOnTheScreen();
    await tocar('Volver');
    await tocar('Cerrar sesión');
    expect(sesion.cerrarSesion).not.toHaveBeenCalled();
    await tocar('Volver');
    await pestana('Clientes');
    await tocar('Sí, descartar');
    expect(titulo('Clientes')).toBeOnTheScreen();
  });

  it('el escáner se cierra antes que el formulario', async () => {
    await abrirInventario();
    await tocar('Agregar producto nuevo');
    await tocar('Escanear');
    expect(mockCamara).not.toBeNull();
    // En Android el Modal recibe el Atrás y llama a onRequestClose
    const [modal] = screen.container.queryAll((nodo) => nodo.props.onRequestClose);
    await act(async () => modal.props.onRequestClose());
    expect(mockCamara).toBeNull();
    expect(titulo('Nuevo producto')).toBeOnTheScreen();
  });
});

describe('escáner', () => {
  const abrirEscaner = async (productos) => {
    await abrirInventario(productos);
    await tocar('Escanear código de barras');
  };

  it('un código del inventario abre ese producto, aunque la cámara avise varias veces', async () => {
    await abrirEscaner();
    const { onBarcodeScanned } = mockCamara;
    await act(async () => {
      onBarcodeScanned({ data: '7501000000012', type: 'ean13' });
      onBarcodeScanned({ data: COLA, type: 'ean13' });
    });
    expect(campo('Nombre').props.value).toBe('Leche');
    expect(mockCamara).toBeNull(); // Se apagó
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('un código nuevo propone nombre y foto, y se puede guardar', async () => {
    tienda.agregarProducto.mockResolvedValue({ producto: crearProducto({ id: '3' }), errorFoto: null });
    await abrirEscaner();
    await leer(COLA);
    expect(campo('Código de barras · opcional').props.value).toBe(COLA);
    expect(campo('Nombre').props.value).toBe('Coca-Cola Original 330 ml');
    expect(campo('Vista previa de la foto').props.source).toEqual({ uri: 'file:///cache/off.jpg' });
    expect(screen.getByRole('link', { name: 'Ver la licencia ODbL de los datos' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver la licencia CC BY-SA de las fotos' })).toBeOnTheScreen();
    expect(tienda.agregarProducto).not.toHaveBeenCalled(); // Nada se guarda solo

    await escribir('Precio', '0.75');
    await escribir('Stock inicial', '24');
    await tocar('Agregar producto');
    expect(tienda.agregarProducto).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Coca-Cola Original 330 ml', codigoBarras: COLA, imagen: 'file:///cache/off.jpg' })
    );
  });

  it('no pisa lo que la persona escribió mientras se esperaba', async () => {
    const espera = diferida();
    global.fetch.mockReturnValue(espera.promesa);
    await abrirEscaner();
    await leer(COLA);
    await escribir('Nombre', 'Gaseosa grande');
    await act(async () => espera.resolver(productoOff({ product_name: 'Coca-Cola Original' })));
    expect(campo('Nombre').props.value).toBe('Gaseosa grande');
    await tocar('Usar este nombre');
    expect(campo('Nombre').props.value).toBe('Coca-Cola Original');
  });

  it.each([
    ['no está', () => responder(404, { status: 'failure' }), /no tiene este producto/],
    ['sin nombre', () => productoOff({ image_front_url: FOTO }), /No tiene el nombre/],
    ['demasiadas consultas', () => responder(429, ''), /muchas consultas/],
    ['responde HTML', () => responder(200, '<html></html>'), /no está disponible/],
    ['sin red', () => Promise.reject(new TypeError('x')), /Revisa tu internet/],
  ])('Open Food Facts, %s: avisa y el alta sigue abierta', async (_caso, respuesta, texto) => {
    global.fetch.mockImplementation(async () => respuesta());
    await abrirEscaner();
    await leer(COLA);
    expect(screen.getByText(texto)).toBeOnTheScreen();
    expect(campo('Nombre').props.value).toBe('');
    expect(boton('Agregar producto')).toBeEnabled();
  });

  it('un código interno de la tienda no se consulta afuera', async () => {
    await abrirEscaner();
    await leer('2000000000015');
    expect(screen.getByText(/código interno/)).toBeOnTheScreen();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('una lectura mala no cierra el escáner', async () => {
    await abrirEscaner();
    await leer('5449000000997');
    expect(screen.getByText(/No se leyó bien/)).toBeOnTheScreen();
    expect(mockCamara).not.toBeNull();
  });

  it('pide el permiso recién al tocar el botón', async () => {
    Camera.getCameraPermissionsAsync.mockResolvedValue(permiso('undetermined'));
    Camera.requestCameraPermissionsAsync.mockResolvedValue(permiso('granted'));
    await abrirEscaner();
    expect(screen.getByText(/No se guarda ninguna imagen/)).toBeOnTheScreen();
    expect(Camera.requestCameraPermissionsAsync).not.toHaveBeenCalled();
    await tocar('Permitir cámara');
    expect(mockCamara).not.toBeNull();
  });

  it('denegado: se puede volver a pedir o escribir el código', async () => {
    Camera.getCameraPermissionsAsync.mockResolvedValue(permiso('undetermined'));
    Camera.requestCameraPermissionsAsync.mockResolvedValue(permiso('denied'));
    await abrirEscaner();
    await tocar('Permitir cámara');
    expect(screen.getByText(/Sin permiso no se puede escanear/)).toBeOnTheScreen();
    expect(boton('Permitir cámara')).toBeEnabled();

    await escribir('O escribe el código', '7501000000012');
    await tocar('Usar código');
    expect(campo('Nombre').props.value).toBe('Leche');
  });

  it('denegado para siempre: abre los ajustes', async () => {
    jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    Camera.getCameraPermissionsAsync.mockResolvedValue(permiso('denied', false));
    await abrirEscaner();
    expect(screen.queryByRole('button', { name: 'Permitir cámara' })).toBeNull();
    await tocar('Abrir ajustes');
    expect(Linking.openSettings).toHaveBeenCalled();
  });

  it('si la cámara no enciende, queda escribir el código', async () => {
    await abrirEscaner();
    await act(async () => mockCamara.onMountError({ message: 'sin cámara' }));
    expect(screen.getByText(/No hay una cámara disponible/)).toBeOnTheScreen();
    await escribir('O escribe el código', '123');
    await tocar('Usar código');
    expect(screen.getByText('Debe tener 8, 12, 13 o 14 dígitos')).toBeOnTheScreen();
  });
});

describe('permisos del formulario', () => {
  it('foto y ubicación denegadas para siempre explican cómo activarlas', async () => {
    ImagePicker.requestCameraPermissionsAsync.mockResolvedValue(permiso('denied', false));
    Location.requestForegroundPermissionsAsync.mockResolvedValue(permiso('denied', true));
    await abrirInventario();
    await tocar('Agregar producto nuevo');
    await tocar('Registrar ubicación');
    expect(screen.getByText('Autoriza el acceso a tu ubicación para registrarla')).toBeOnTheScreen();
    await tocar('Tomar foto');
    expect(screen.getByText(/permiso para usar la cámara está bloqueado/)).toBeOnTheScreen();
    expect(boton('Abrir ajustes')).toBeOnTheScreen();
  });
});

describe('contar stock', () => {
  it('se abre desde la lista y vuelve con ‹ Inventario; no hay modo de sensores en crudo', async () => {
    await abrirInventario();
    expect(screen.queryByRole('radio', { name: 'Sensores' })).toBeNull();
    await tocar('Contar stock sacudiendo el celular');
    expect(titulo('Contar stock')).toBeOnTheScreen();
    await tocar('Volver al inventario');
    expect(titulo('Inventario')).toBeOnTheScreen();
  });

  it('Atrás de Android vuelve a la lista', async () => {
    const sistema = Platform.OS;
    const oyentes = [];
    Platform.OS = 'android';
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_evento, oyente) => {
      oyentes.push(oyente);
      return { remove: () => oyentes.splice(oyentes.indexOf(oyente), 1) };
    });
    try {
      await abrirInventario();
      await tocar('Contar stock sacudiendo el celular');
      await act(async () => [...oyentes].reverse().some((oyente) => oyente()));
      expect(titulo('Inventario')).toBeOnTheScreen();
    } finally {
      Platform.OS = sistema;
    }
  });
});
