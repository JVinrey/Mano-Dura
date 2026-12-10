# Mano Dura — Documentación del proyecto

> Lógica de negocio, visión de la versión 2 (roles administrador y cliente, crédito) y decisiones pendientes: [docs/LOGICA_DE_NEGOCIO.md](docs/LOGICA_DE_NEGOCIO.md).

**Mano Dura** es una aplicación móvil híbrida (Android, iOS y Web con el mismo código) para gestionar una tienda pequeña. Tiene dos roles: el **cliente** arma un carrito y envía **solicitudes** de pedido para retirar en la tienda, y el **administrador** las avanza, las entrega con un código de retiro y administra el inventario (fotografiando cada producto con la **cámara del dispositivo**). Está construida con **React Native + Expo**; los datos se guardan en **SQLite local** y `App.js` los mantiene con `useState`.

---

## Inicio rápido

```bash
npm install        # instalar dependencias
npm start          # iniciar Expo (escanear el QR con Expo Go)
npm run android    # abrir en emulador o dispositivo Android
npm run web        # abrir en el navegador
npm test           # pruebas unitarias (Jest, una a la vez)
npm run lint       # revisar el estilo del código
```

**Gestor de paquetes:** el proyecto usa solo **npm** (`package-lock.json`). Para agregar librerías usa `npx expo install <paquete>`; no uses pnpm ni yarn, porque un segundo archivo de bloqueo hace que EAS Build pueda instalar dependencias distintas.

**Cuentas de prueba** (clave `123456`): `admin@mitienda.com` (administrador), `ana@mitienda.com` y `luis@mitienda.com` (clientes). El login tiene un "Acceso rápido (solo pruebas)" que rellena los campos; es temporal y se debe borrar antes de entregar.

**Para probar la cámara** se necesita un celular real con Expo Go (el simulador de iOS no tiene cámara).

---

## Funcionalidades

| Módulo | Qué permite hacer |
|---|---|
| **Login** | Ingresar con correo y contraseña (Mostrar/Ocultar). Cuentas fijas en `src/data/usuarios.js`; el rol decide el menú. Muestra error si los campos están vacíos o no coinciden. |
| **Barra superior** | Nombre de la tienda, aviso "Web: no se guarda" en web, botón **Cuenta** (perfil y token) y botón **Salir**. |
| **Catálogo** (cliente) | Buscar, filtrar (Todos / Disponibles / Stock bajo) y **Agregar** al carrito. "Agregar" se deshabilita al llegar al stock. |
| **Solicitud** (cliente) | Carrito con cantidades, nota opcional y **Enviar solicitud**; también edita una solicitud Pendiente. |
| **Mis solicitudes** (cliente) | Estado, código de retiro, ítems y total; Editar / Eliminar solo si está Pendiente; "Sincronización pendiente: N". |
| **Inicio** (admin) | Contadores (En preparación, Lista para retirar, Entregadas hoy) y productos con stock bajo. |
| **Solicitudes** (admin) | Chips **Operación / Volumen**. Operación: todas las solicitudes, filtro por estado, avanzar estado, validar código y Entregar, Cancelar con confirmación. Volumen: 100 solicitudes de prueba en memoria, primero con ScrollView y luego con FlatList. El menú muestra el número de Pendientes. |
| **Inventario** (admin) | Chips **Lista / Contar / Sensores**. Lista: alta con **foto** y **ubicación**, stock con **− / +**. Contar: **sacudir el celular** (acelerómetro) y aplicar el conteo al stock. Sensores: lectura cruda de GPS y de los ejes X/Y/Z. |
| **Cuenta** (ambos roles) | Se abre desde la barra superior, sin pestaña nueva. Chips **Perfil / Token**. Perfil: nombre, correo, teléfono, dirección, cédula y foto, guardados en SQLite. Token: login de laboratorio contra DummyJSON, token en SecureStore, consulta a `/auth/me` y prueba de token inválido. |
| **Avisos** (admin) | Permisos de notificaciones, **ExpoPushToken**, notificación local de prueba y último aviso recibido. Cada solicitud registrada dispara una notificación local. |
| **API** (admin) | Consulta cinco publicaciones. **Reintentar** vuelve a la URL válida. **Simular falla** usa un host inexistente. El error se muestra en pantalla y queda un registro técnico con el destino, sin credenciales. |

---

## Stack tecnológico

| Tecnología | Versión | Rol |
|---|---|---|
| Expo | ~57.0.31 | Entorno de desarrollo y build |
| React | 19.2.3 | Motor de UI |
| React Native | 0.86.3 | Componentes nativos |
| React Native Web | ^0.21.2 | Ejecución en navegador |
| expo-image-picker | ~57.0.20 | Acceso a la cámara del dispositivo |
| expo-status-bar | ~57.0.1 | Barra de estado del sistema |
| expo-notifications | ~57.0.24 | Notificaciones locales y push |
| expo-device / expo-constants | ~57.0.2 / ~57.0.22 | Detectar celular físico y leer el `projectId` de EAS |
| expo-dev-client | ~57.0.20 | Development build (necesaria para push en Android) |
| expo-secure-store | ~57.0.4 | Token de laboratorio cifrado en el dispositivo |
| jest / jest-expo | ~29.7.0 / ~57.0.6 | `npm test` |

Datos: SQLite local (`expo-sqlite`, `mano_dura.db`) en Android e iOS; en web una copia en memoria (`baseDatos.web.js`). No hay API ni servidor. Íconos del menú: `@expo/vector-icons`.

---

## Estructura de archivos

```
camara/
├── index.js                     # Punto de entrada: registra App con Expo
├── App.js                       # Componente raíz: estado global y lógica de negocio
├── app.json                     # Configuración de Expo (nombre, íconos, permiso de cámara)
├── package.json                 # Dependencias y scripts
├── assets/                      # Ícono, splash y favicon
└── src/
    ├── theme.js                 # Colores, espacios, radios y STOCK_BAJO (design tokens)
    ├── utils/
    │   ├── stock.js             # Reglas de "stock bajo" / "agotado"
    │   ├── solicitudes.js       # Estados, siguiente estado, totales y código de retiro
    │   └── validarSolicitud.js  # Texto libre con al menos 5 caracteres (no lo usa el pedido)
    ├── services/
    │   ├── baseDatos.js         # SQLite: tablas, productos, solicitudes y perfiles
    │   ├── baseDatos.web.js     # Misma API en memoria para web
    │   ├── autenticacion.js     # Login DummyJSON, Bearer token y SecureStore
    │   ├── errores.js           # ErrorNegocio con códigos (STOCK_INSUFICIENTE, etc.)
    │   └── notificaciones.js    # Permisos, token y notificaciones
    ├── data/
    │   ├── productos.js         # 5 productos iniciales de prueba
    │   └── usuarios.js          # Cuentas de prueba (admin, ana, luis)
    ├── components/
    │   ├── MenuInferior.jsx     # Barra inferior genérica (opciones por rol, íconos, contador)
    │   ├── ConteoSacudidas.jsx  # Conteo con acelerómetro (usado por Inventario > Contar)
    │   ├── LecturaSensores.jsx  # GPS y acelerómetro en crudo (Inventario > Sensores)
    │   ├── FormularioPerfil.jsx # Perfil local (Cuenta > Perfil)
    │   └── ui/                  # Piezas reutilizables usadas por todas las pantallas
    │       ├── Boton.jsx        # Botón primario / secundario / peligro
    │       ├── CampoTexto.jsx   # Etiqueta + input + error
    │       ├── Chips.jsx        # Filtros de una sola opción
    │       ├── Encabezado.jsx   # Título y subtítulo de pantalla
    │       ├── Aviso.jsx        # Mensaje temporal con botón Cerrar
    │       ├── EstadoVacio.jsx  # Mensaje de lista vacía
    │       ├── Etiqueta.jsx     # Pastilla de estado
    │       ├── Miniatura.jsx    # Foto o inicial del producto
    │       ├── SelectorCantidad.jsx # Control − valor +
    │       └── Tarjeta.jsx      # Contenedor con borde
    └── screens/
        ├── LoginScreen.jsx      # Inicio de sesión (cuentas de prueba + acceso rápido)
        ├── CatalogoScreen.jsx   # Cliente: búsqueda, filtros y Agregar al carrito
        ├── CarritoScreen.jsx    # Cliente: carrito, nota y envío / edición de solicitud
        ├── SolicitudesLocales.jsx # Cliente: Mis solicitudes (editar / eliminar)
        ├── InicioScreen.jsx     # Admin: contadores y stock bajo
        ├── SolicitudesAdminScreen.jsx # Admin: avanzar, entregar con código, cancelar
        ├── InventarioScreen.jsx # Admin: Lista (alta, stock) y Contar (sacudidas)
        ├── NotificacionesPush.jsx # Admin: pestaña Avisos
        ├── CuentaScreen.jsx     # Perfil y token (barra superior, ambos roles)
        └── AutenticacionToken.jsx # Cuenta > Token: Bearer y recurso protegido
```

---

## Flujo de la aplicación

```
Inicio
  │
  ▼
LoginScreen ── credenciales incorrectas ──► muestra error en rojo
  │
  ├── rol cliente ──► [Catálogo] [Solicitud] [Mis solicitudes]
  │                    CatalogoScreen · CarritoScreen · SolicitudesLocales
  │
  └── rol admin ────► [Inicio] [Solicitudes] [Inventario] [Avisos]
                       InicioScreen · SolicitudesAdminScreen · InventarioScreen · NotificacionesPush
        ▲
        └── MenuInferior (siempre visible abajo, opciones según el rol)
```

La navegación es manual: `App.js` guarda en `pantallaActual` qué pantalla mostrar y la cambia cuando se presiona un botón del `MenuInferior`. No se usa ninguna librería de navegación.

---

## Arquitectura: estado en App.js y props hacia abajo

El estado vive en `App.js` y se pasa a las pantallas por **props**. Las pantallas no modifican datos directamente: reciben funciones (`onEnviar`, `onEliminar`, `onAvanzar`, etc.) y las llaman cuando el usuario presiona un botón. No se usa Context ni Redux. La **fuente de verdad es SQLite**: cada operación llama a `src/services/baseDatos.js` y luego `recargar()` vuelve a leer productos y solicitudes.

```
App.js  (estado + funciones)  ◄──►  baseDatos.js (SQLite)
  │ props: datos + funciones
  ▼
Screens (solo muestran datos y llaman funciones)
```

### Variables de estado principales

| Estado | Qué guarda |
|---|---|
| `usuario` | Cuenta en sesión (`id`, `nombre`, `rol`) o `null` |
| `pantallaActual` | Pestaña activa (cliente: `catalogo`, `carrito`, `misSolicitudes`; admin: `inicio`, `solicitudes`, `inventario`, `avisos`) |
| `productos` / `solicitudes` | Lo leído de SQLite; `misSolicitudes` se deriva filtrando por `usuario.id` |
| `carrito` | Productos y cantidades que el cliente está armando (en memoria) |
| `editandoId` | Solicitud Pendiente que se está editando (o `null`) |
| `mensaje` / `errorSolicitud` / `errorAdmin` | Avisos y errores de negocio mostrados como texto en pantalla |

### Operaciones de negocio (`baseDatos.js`)

| Función | Qué hace |
|---|---|
| `crearSolicitud` | Transacción: valida y descuenta stock, genera código único, guarda solicitud e ítems. |
| `editarSolicitud` | Solo si sigue Pendiente; ajusta stock por la diferencia. |
| `eliminarSolicitud` | Solo Pendiente; borra y devuelve stock. |
| `avanzarEstado` | Pendiente → En preparación → Lista para retirar. |
| `entregarSolicitud` | Exige el código correcto y estado Lista para retirar; el stock no vuelve. |
| `cancelarSolicitud` | Pasa a Cancelada y devuelve stock. |
| `listarProductos`, `agregarProducto`, `cambiarStock`, `fijarStock` | Inventario persistente. |

Los fallos de negocio lanzan `ErrorNegocio` con un código (`STOCK_INSUFICIENTE`, `ESTADO_INVALIDO`, `CODIGO_INCORRECTO`, `NO_ENCONTRADA`, `DATOS_INVALIDOS`) que `App.js` traduce a un mensaje en pantalla.

### Ciclo de vida de una solicitud

```
Pendiente ──► En preparación ──► Lista para retirar ──► Entregada   (stock no vuelve)
    └────────────────┴────────────────────┴──► Cancelada            (stock vuelve)
```

El cliente puede editar o eliminar solo mientras está **Pendiente**. Reglas completas, tablas y limitaciones: [docs/LOGICA_DE_NEGOCIO.md](docs/LOGICA_DE_NEGOCIO.md).

---

## Pantallas y componentes

### LoginScreen
- **Props:** `onLogin(cuenta)`
- Campos de correo y contraseña. Compara contra `USUARIOS` (`src/data/usuarios.js`).
- Bloque "Acceso rápido (solo pruebas)": botones Admin / Ana / Luis que solo rellenan los campos (`TODO(remove)`).
- Los errores se muestran como texto rojo debajo de los campos (funciona igual en móvil y web).

### CatalogoScreen
- **Props:** `productos`, `carrito`, `disponibleDe`, `onAgregar`, `mensaje`, `onCerrarMensaje`
- `FlatList` de productos. Con stock → botón **Agregar** (deshabilitado si el carrito ya iguala el stock); sin stock → texto rojo.

### CarritoScreen
- Filas con `SelectorCantidad`, nota opcional, total y botón **Enviar solicitud** (o Guardar cambios / Cancelar edición al editar). Los errores de stock se muestran en línea.

### SolicitudesLocales (Mis solicitudes)
- Solicitudes del cliente con estado, código, ítems y total. Editar / Eliminar (con confirmación en línea) solo si está Pendiente. Subtítulo "Sincronización pendiente: N".

### InicioScreen y SolicitudesAdminScreen
- Inicio: contadores por estado y stock bajo. Solicitudes: filtro por estado, avanzar, ingresar código (4 dígitos) y Entregar, Cancelar con confirmación.

### InventarioScreen
- **Props:** `productos`, `onAgregar`, `onSumarStock`, `onRestarStock`, `onAjustarStock`
- Chips **Lista / Contar / Sensores**: Contar muestra `ConteoSacudidas`. Sensores muestra `LecturaSensores` (latitud, longitud, precisión y ejes X/Y/Z). Al cambiar de chip se desmonta el lector y se cancela la suscripción del acelerómetro. En el navegador el acelerómetro avisa que no está disponible; el GPS usa el permiso del sitio y, si falla, muestra el error en pantalla.
- Formulario con nombre, precio, stock y botón **Tomar foto**.
- Validaciones: ningún campo vacío; precio mayor a 0; stock entero mayor o igual a 0. Acepta coma o punto en el precio. La foto es opcional.
- Cada producto de la lista tiene un botón **+1** para reponer stock.

#### Uso de la cámara (`expo-image-picker`)

La función `tomarFoto` sigue tres pasos:

1. **Pide permiso** con `requestCameraPermissionsAsync()`. Si el usuario lo niega, muestra un error.
2. **Abre la cámara** con `launchCameraAsync()` (permite recortar la foto en formato cuadrado).
3. **Guarda la URI** de la foto en el estado `imagen` y muestra una vista previa.

```js
const permiso = await ImagePicker.requestCameraPermissionsAsync();
if (!permiso.granted) {
  setError('Debes permitir el acceso a la cámara');
  return;
}

const resultado = await ImagePicker.launchCameraAsync({
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.5,
});

if (!resultado.canceled) {
  setImagen(resultado.assets[0].uri);
}
```

Al presionar **Agregar producto**, la URI se envía a `agregarProducto` y la foto aparece en el Catálogo y en el Inventario. El mensaje que ve el usuario al pedir el permiso está configurado en `app.json` con el plugin `expo-image-picker`.

### Conteo con acelerómetro (`ConteoSacudidas`, práctica de sensores)

Usa `expo-sensors` para leer el **acelerómetro**, que mide la aceleración del celular en 3 ejes (X, Y, Z) en unidades **g** (1 g = 9,81 m/s²). En reposo la fuerza total vale ~1 g por la gravedad.

**Permisos:** al entrar se muestra un botón que llama a `Accelerometer.requestPermissionsAsync()`. Si el usuario acepta, empieza la lectura; si lo deniega, se le indica que lo active desde los ajustes. No se lee el sensor sin permiso.

**Lectura de datos:** con `Accelerometer.addListener()` se reciben 10 lecturas por segundo (`setUpdateInterval(100)`) y se muestran los valores X, Y, Z en pantalla. Al salir de la pantalla la suscripción se elimina (`remove()`) para no gastar batería.

**Aplicación en el proyecto:** al hacer el conteo físico del inventario, el empleado **sacude el celular por cada unidad** que cuenta, sin tocar la pantalla. Se calcula la fuerza total `√(x² + y² + z²)`; si supera **1,8 g** se suma una unidad (con 1 segundo de espera para no contar la misma sacudida dos veces).

**Para probarlo** se necesita un celular real (los emuladores y la web no tienen acelerómetro real).

### Cuenta (barra superior)

No es una pestaña del menú inferior. El botón **Cuenta** abre `CuentaScreen` para el administrador y para el cliente.

- **Perfil:** formulario con nombre, correo, teléfono, dirección, cédula y foto (`FormularioPerfil`). Se persiste con `guardarPerfil` / `obtenerPerfil`. En Android e iOS la tabla `perfiles` llega por migración: `PRAGMA user_version` pasa de 1 a 2 sin borrar las tablas de la tienda. En web la misma API vive en memoria.
- **Token:** `AutenticacionToken` habla con `https://dummyjson.com/auth/login` y `/auth/me`. El botón de credenciales de laboratorio solo rellena el formulario. El token se guarda con `expo-secure-store` si `SecureStore.isAvailableAsync()` responde que sí; en web, o si el almacén no está, queda en memoria y no se muestra. **Cerrar sesión de laboratorio** borra ese token y deja intacta la sesión de la tienda. Un token inválido debe verse como HTTP 401 o 403 en la propia pantalla.

`expo-secure-store` está en `plugins` de `app.json`. Hay que regenerar la development build de Android (`eas build --profile development`) para que el celular tenga el módulo nativo. Hasta entonces, Expo Go o una APK vieja no pueden guardar el token en el almacén seguro.

### Pruebas

`npm test` ejecuta Jest con `jest-expo` (`jest --runInBand`). Cubren `calcularDiferencias`, `totalSolicitud`, `generarCodigo`, `esHoy`, `SIGUIENTE_ESTADO`, `esStockBajo`, `describirStock`, `validarSolicitud` y `autenticacion.js` (fetch simulado: 200, 401, 403 y error de red). Los archivos `*.test.js` declaran las globales de Jest en `eslint.config.js`.

### MenuInferior
- **Props:** `opciones` (`{ clave, texto, icono, contador }`), `actual`, `onCambiar`
- No conoce roles: `App.js` le pasa las opciones de cada rol. Íconos Ionicons (`-outline` inactivo, relleno activo); el contador aparece como globo sobre el ícono y se oculta en 0.

---

### NotificacionesPush (pestaña Avisos)
- Permisos, token Expo (oculto por defecto), prueba local y último aviso recibido. La lógica vive en `src/services/notificaciones.js`.
- Guía completa del taller, pasos de EAS/Firebase, evidencias y preguntas de sustentación: [docs/TALLER_NOTIFICACIONES.md](docs/TALLER_NOTIFICACIONES.md).

---

## Datos iniciales (`src/data/productos.js`)

| id | Producto | Precio | Stock |
|---|---|---|---|
| 1 | Agua mineral 1L | $1.20 | 10 |
| 2 | Gaseosa cola 2L | $2.50 | 6 |
| 3 | Papas fritas | $1.75 | 4 |
| 4 | Galletas de chocolate | $1.10 | 8 |
| 5 | Arroz 1kg | $1.60 | 5 |

Se cargan **una sola vez** en SQLite la primera vez que se abre la app; después el stock y los productos persisten.

---

## Diseño: minimalista y monocromático

Todos los valores de diseño viven en `src/theme.js` (`COLORES`, `TIPO`, `RADIO`, `ESPACIO`, `LINEA`). Las pantallas no escriben colores ni tamaños a mano: usan esos tokens a través de los componentes de `src/components/ui/`.

- **El negro es el color de acción** (botones principales, filtro elegido, pestaña activa). El color se reserva para comunicar estados: verde = entregado, ámbar = stock bajo, rojo = agotado / cancelar / error.
- **Líneas finas en vez de sombras**: las tarjetas tienen un borde de 1 píxel físico (`StyleSheet.hairlineWidth`).
- **Jerarquía con tipografía**: títulos grandes y apretados, rótulos de sección en mayúsculas chicas con letras separadas, números con ancho fijo (`tabular-nums`) para que no "bailen".
- **Botones**: `primario` (negro), `secundario` (gris claro), `peligro` (rojo suave) y `fantasma` (solo texto, para acciones de poca importancia como "Salir").

| Token | Hex | Uso |
|---|---|---|
| `texto` / `primario` | `#0A0A0A` | Títulos, precios, botones principales, pestaña activa |
| `textoSuave` | `#737373` | Detalles, subtítulos y rótulos de sección |
| `textoTenue` | `#A3A3A3` | Placeholders y elementos no esenciales |
| `fondo` | `#FAFAFA` | Fondo de todas las pantallas |
| `superficie` | `#FFFFFF` | Tarjetas y barra inferior |
| `relleno` | `#F4F4F5` | Inputs, botones secundarios, miniaturas sin foto |
| `borde` | `#EBEBEB` | Líneas finas que separan |
| `exito` / `exitoFondo` | `#15803D` / `#F0FDF4` | Etiqueta "Entregada", producto agregado |
| `aviso` / `avisoFondo` | `#B45309` / `#FFFBEB` | Stock bajo ("Quedan N") |
| `peligro` / `peligroFondo` | `#B91C1C` / `#FEF2F2` | Errores, Cancelar, "Agotado" |

---

## Limitaciones actuales (MVP)

- **Persistencia solo local:** SQLite en Android/iOS; en web los datos viven en memoria y se pierden al recargar.
- **Sin backend:** un solo dispositivo; "Sincronización pendiente" es solo un contador local.
- **Cuentas en el código:** `src/data/usuarios.js`; el "Acceso rápido" debe eliminarse antes de entregar.
- **Fotos:** se guarda la URI local; si el sistema borra el archivo, el producto queda sin foto.

---

## Resumen para exponer (2 minutos)

> Mano Dura es una app móvil híbrida construida con React Native y Expo para gestionar una tienda pequeña. Tiene dos roles: el cliente arma un carrito y envía solicitudes de pedido; el administrador las avanza, las entrega validando un código de retiro y administra el inventario (con foto de la cámara y conteo por sacudidas). Los datos persisten en SQLite local, se manejan desde `App.js` con `useState` y se distribuyen a las pantallas por props. La misma base de código corre en Android, iOS y Web.
