# Mano Dura — Documentación del proyecto

> Lógica de negocio, visión de la versión 2 (roles administrador y cliente, crédito) y decisiones pendientes: [docs/LOGICA_DE_NEGOCIO.md](docs/LOGICA_DE_NEGOCIO.md).

**Mano Dura** es una aplicación móvil híbrida (Android, iOS y Web con el mismo código) para gestionar una tienda pequeña. Tiene dos roles: el **cliente** arma un carrito y envía **solicitudes** de pedido para retirar en la tienda, y el **administrador** las avanza, las entrega con un código de retiro y administra el inventario (fotografiando cada producto con la **cámara del dispositivo**). Está construida con **React Native + Expo**; los datos viven en el **servidor propio de Mano Dura** (`https://mano-dura-api.onrender.com`) y `App.js` los mantiene con `useState`.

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

**Servidor:** por defecto `https://mano-dura-api.onrender.com` (API `/api/v1`). Para usar otro, crea un archivo `.env` con `EXPO_PUBLIC_API_URL=https://tu-servidor` y reinicia `npx expo start`. La primera petición tras un rato sin uso puede tardar 30–60 s (plan gratuito de Render).

**Cuentas:** las valida el servidor (`POST /auth/login`). El administrador se configura en el backend (`ADMIN_CORREO` / `ADMIN_CLAVE`); los clientes se registran con `POST /auth/registro`. El login tiene un "Acceso rápido (solo pruebas)" que solo rellena los campos con las cuentas de `src/data/usuarios.js`; es temporal y se debe borrar antes de entregar.

**Para probar la cámara** se necesita un celular real con Expo Go (el simulador de iOS no tiene cámara).

---

## Funcionalidades

| Módulo | Qué permite hacer |
|---|---|
| **Login** | Ingresar con correo y contraseña (Mostrar/Ocultar) contra el servidor; el rol decide el menú. Modo **Crear cuenta** (nombre, correo, teléfono, contraseña y confirmación → `POST /auth/registro`, entra directo; si la tienda ya lo registró por teléfono, se vincula su historial). La sesión (JWT) queda guardada y se recupera al abrir la app. Muestra error si los campos están vacíos, no coinciden o no hay conexión. |
| **Barra superior** | Nombre de la tienda, botón **Cuenta** (perfil y token) y botón **Salir** (borra la sesión). |
| **Catálogo** (cliente) | Buscar, filtrar (Todos / Disponibles / Stock bajo) y **Agregar** al carrito. "Agregar" se deshabilita al llegar al stock. |
| **Solicitud** (cliente) | Carrito con cantidades, nota opcional y **Enviar solicitud**; también edita una solicitud Pendiente. |
| **Mis solicitudes** (cliente) | Estado, código de retiro, ítems y total; Editar solo si está Pendiente; Cancelar (con confirmación) si está Pendiente o En preparación. |
| **Mi cuenta** (cliente) | Deuda, límite de crédito y si las solicitudes están bloqueadas; subir comprobante (galería o cámara + monto); comprobantes propios con estado y motivo de rechazo; historial de movimientos (cargo / pago / ajuste). |
| **Inicio** (admin) | Contadores (En preparación, Lista para retirar, Entregadas hoy), **Comprobantes por aprobar** (con botón Revisar) y productos con stock bajo. |
| **Solicitudes** (admin) | Chips **Operación / Volumen**. Operación: todas las solicitudes, filtro por estado, avanzar estado, escribir el código que dicta el cliente, elegir forma de pago (Efectivo / Transferencia / Crédito / **Parcial** con monto pagado) y Entregar, Cancelar con confirmación. Volumen: 100 solicitudes de prueba en memoria, primero con ScrollView y luego con FlatList. El menú muestra el número de Pendientes. |
| **Inventario** (admin) | Chips **Lista / Contar / Sensores**. Lista: alta con **foto** y **ubicación**, stock con **− / +**. Contar: **sacudir el celular** (acelerómetro) y aplicar el conteo al stock. Sensores: lectura cruda de GPS y de los ejes X/Y/Z. |
| **Cuenta** (ambos roles) | Se abre desde la barra superior, sin pestaña nueva. Chips **Perfil / Token**. Perfil: nombre, correo, teléfono, dirección, cédula y foto, guardados en SQLite solo en el dispositivo. Token: login de laboratorio contra DummyJSON, token en SecureStore, consulta a `/auth/me` y prueba de token inválido. |
| **Clientes** (admin) | Chips **Clientes / Comprobantes**. Clientes: lista con teléfono, deuda y si usa la app, búsqueda, registrar cliente de mostrador; al tocar uno se abre su detalle en la misma pestaña (límite de crédito, Anotar cargo, Ajuste con confirmación, historial). Comprobantes: filtro Por aprobar / Aprobados / Rechazados, captura privada (PDF sin vista previa), Aprobar con confirmación y Rechazar con motivo. El menú muestra los comprobantes por aprobar. |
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
| expo-secure-store | ~57.0.4 | Token de sesión de la tienda y token de laboratorio cifrados en el dispositivo |
| jest / jest-expo | ~29.7.0 / ~57.0.6 | `npm test` |

Datos: servidor de Mano Dura (Node.js + Express + PostgreSQL) vía `fetch`. Solo el perfil queda en SQLite local (`expo-sqlite`, `mano_dura.db`); en web, en memoria (`baseDatos.web.js`). Íconos del menú: `@expo/vector-icons`.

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
    │   ├── cuenta.js            # Deuda, comprobantes y validaciones v2 (monto, parcial, ajuste, registro)
    │   └── validarSolicitud.js  # Texto libre con al menos 5 caracteres (no lo usa el pedido)
    ├── services/
    │   ├── api.js               # fetch al servidor: URL, Bearer token, 70 s, errores en español
    │   ├── sesion.js            # Login / restaurar / logout (SecureStore) y registro push
    │   ├── tienda.js            # Productos, inventario, solicitudes, cuenta, clientes y comprobantes
    │   ├── mapeos.js            # Objetos del servidor -> forma que usan las pantallas
    │   ├── baseDatos.js         # SQLite: solo el perfil local
    │   ├── baseDatos.web.js     # Perfil en memoria para web
    │   ├── autenticacion.js     # Login DummyJSON, Bearer token y SecureStore
    │   ├── errores.js           # ErrorNegocio y mensajeDeError
    │   └── notificaciones.js    # Permisos, token y notificaciones
    ├── data/
    │   └── usuarios.js          # Cuentas para el acceso rápido del login (solo rellenan)
    ├── components/
    │   ├── MenuInferior.jsx     # Barra inferior genérica (opciones por rol, íconos, contador)
    │   ├── ConteoSacudidas.jsx  # Conteo con acelerómetro (usado por Inventario > Contar)
    │   ├── LecturaSensores.jsx  # GPS y acelerómetro en crudo (Inventario > Sensores)
    │   ├── FormularioPerfil.jsx # Perfil local (Cuenta > Perfil)
    │   ├── HistorialMovimientos.jsx # Libro de la cuenta (Mi cuenta y detalle de cliente)
    │   ├── DetalleCliente.jsx   # Clientes > detalle: límite, cargo, ajuste, historial
    │   ├── RevisionComprobantes.jsx # Clientes > Comprobantes: aprobar / rechazar
    │   ├── ImagenComprobante.jsx # Captura privada con token (native: headers; web: blob)
    │   └── ui/                  # Piezas reutilizables usadas por todas las pantallas
    │       ├── Boton.jsx        # Botón primario / secundario / peligro
    │       ├── CampoTexto.jsx   # Etiqueta + input + error
    │       ├── Confirmacion.jsx # Pregunta en pantalla antes de guardar (sin Alert)
    │       ├── Chips.jsx        # Filtros de una sola opción
    │       ├── Encabezado.jsx   # Título y subtítulo de pantalla
    │       ├── Aviso.jsx        # Mensaje temporal con botón Cerrar
    │       ├── EstadoVacio.jsx  # Mensaje de lista vacía
    │       ├── Etiqueta.jsx     # Pastilla de estado
    │       ├── Miniatura.jsx    # Foto o inicial del producto
    │       ├── SelectorCantidad.jsx # Control − valor +
    │       └── Tarjeta.jsx      # Contenedor con borde
    └── screens/
        ├── LoginScreen.jsx      # Inicio de sesión contra el servidor (+ acceso rápido)
        ├── CatalogoScreen.jsx   # Cliente: búsqueda, filtros y Agregar al carrito
        ├── CarritoScreen.jsx    # Cliente: carrito, nota y envío / edición de solicitud
        ├── SolicitudesLocales.jsx # Cliente: Mis solicitudes (editar / cancelar)
        ├── MiCuentaScreen.jsx   # Cliente: deuda, comprobantes e historial
        ├── ClientesAdminScreen.jsx # Admin: clientes (con detalle) y comprobantes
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
Inicio ── ¿hay sesión guardada? (GET /auth/yo) ── sí ──► menú del rol
  │ no
  ▼
LoginScreen ── credenciales incorrectas ──► muestra error en rojo
  │
  ├── rol cliente ──► [Catálogo] [Solicitud] [Mis solicitudes] [Mi cuenta]
  │                    CatalogoScreen · CarritoScreen · SolicitudesLocales · MiCuentaScreen
  │
  └── rol admin ────► [Inicio] [Solicitudes] [Inventario] [Clientes] [Avisos] [API]
                       InicioScreen · SolicitudesAdminScreen · InventarioScreen · ClientesAdminScreen · …
        ▲
        └── MenuInferior (siempre visible abajo, opciones según el rol)
```

La navegación es manual: `App.js` guarda en `pantallaActual` qué pantalla mostrar y la cambia cuando se presiona un botón del `MenuInferior`. No se usa ninguna librería de navegación.

---

## Arquitectura: estado en App.js y props hacia abajo

El estado vive en `App.js` y se pasa a las pantallas por **props**. Las pantallas no modifican datos directamente: reciben funciones (`onEnviar`, `onCancelar`, `onAvanzar`, etc.) y las llaman cuando el usuario presiona un botón. No se usa Context ni Redux. La **fuente de verdad es el servidor**: cada operación llama a `src/services/tienda.js` y luego `recargar()` vuelve a leer productos y solicitudes.

```
App.js  (estado + funciones)  ◄──►  tienda.js / sesion.js ──► api.js ──► servidor /api/v1
  │ props: datos + funciones
  ▼
Screens (solo muestran datos y llaman funciones)
```

### Variables de estado principales

| Estado | Qué guarda |
|---|---|
| `usuario` | Cuenta en sesión (`id`, `nombre`, `rol`, `correo`, `clienteId`) o `null` |
| `pantallaActual` | Pestaña activa (cliente: `catalogo`, `carrito`, `misSolicitudes`, `miCuenta`; admin: `inicio`, `solicitudes`, `inventario`, `clientes`, `avisos`, `publicaciones`) |
| `cuenta` / `comprobantes` | Cliente: su cuenta (`GET /cuenta`) y sus comprobantes. Admin: `comprobantes` = todos |
| `clientes` / `clienteAbiertoId` / `clienteDetalle` | Admin: lista de clientes y el detalle abierto dentro de la pestaña Clientes |
| `productos` / `solicitudes` | Lo leído del servidor; `misSolicitudes` se deriva filtrando por `usuario.clienteId` |
| `carrito` | Productos y cantidades que el cliente está armando (en memoria) |
| `editandoId` | Solicitud Pendiente que se está editando (o `null`) |
| `mensaje` / `errorSolicitud` / `errorAdmin` | Avisos y errores de negocio mostrados como texto en pantalla |

### Operaciones contra el servidor (`tienda.js`)

| Función | Endpoint |
|---|---|
| `listarProductos` | `GET /productos` |
| `agregarProducto` | `POST /productos` y, si hay foto, `POST /productos/:id/imagen` (multipart) |
| `cambiarStock` | +1: `POST /productos/:id/reposicion`; −1: lee el producto y `POST /productos/:id/conteo` |
| `fijarStock` | `POST /productos/:id/conteo` |
| `listarSolicitudes` | `GET /reservas` (cliente: las suyas; admin: todas) |
| `crearSolicitud` / `editarSolicitud` | `POST /reservas` / `PUT /reservas/:id` (solo Pendiente) |
| `avanzarEstado` | `POST /reservas/:id/avanzar` |
| `cancelarSolicitud` | `POST /reservas/:id/cancelar` (cliente: Pendiente o En preparación; admin: cualquier activa) |
| `entregarSolicitud` | `POST /reservas/:id/entregar` con `codigo`, `formaPago` (`efectivo` por defecto) y `montoPagado` si es `parcial` |
| `obtenerMiCuenta` | `GET /cuenta` (cliente) |
| `listarPagos` / `subirComprobante` | `GET /pagos` / `POST /pagos` (multipart: `archivo`, `monto`, `nota`) |
| `aprobarPago` / `rechazarPago` | `POST /pagos/:id/aprobar` / `POST /pagos/:id/rechazar` con `motivo` |
| `listarClientes` / `registrarCliente` / `obtenerCliente` | `GET /clientes` / `POST /clientes` / `GET /clientes/:id` |
| `cambiarLimiteCredito` | `PATCH /clientes/:id/limite-credito` (`null` = valor por defecto) |
| `anotarCargo` / `registrarAjuste` | `POST /clientes/:id/cargos` / `POST /clientes/:id/ajustes` |

`sesion.registrarCuenta` usa `POST /auth/registro`. `recargar()` lee además, según el rol, la cuenta y los comprobantes (cliente) o los clientes, los comprobantes y el detalle abierto (admin).

`mapeos.js` convierte cada objeto: ids de producto a texto, `imagenUrl` a URL absoluta, fechas ISO a milisegundos y reserva → solicitud (`cliente` = `clienteId`, `clienteNombre`, `items`). El admin no recibe `codigo` (queda `null`).

Los errores llegan como `ErrorNegocio` con el `codigo` del servidor (`STOCK_INSUFICIENTE`, `TRANSICION_INVALIDA`, `CODIGO_INCORRECTO`, `NO_ENCONTRADO`…) o uno propio (`SIN_CONEXION`, `TIEMPO_AGOTADO`, `SESION_EXPIRADA`); `mensajeDeError` los traduce a un texto en pantalla. Un 401 con sesión abierta borra el token y vuelve al login.

### Ciclo de vida de una solicitud

```
Pendiente ──► En preparación ──► Lista para retirar ──► Entregada   (stock no vuelve)
    └────────────────┴────────────────────┴──► Cancelada            (stock vuelve)
                                               Vencida              (la vence el servidor)
```

El cliente puede editar solo mientras está **Pendiente** y cancelar mientras está Pendiente o En preparación. Reglas completas, tablas y limitaciones: [docs/LOGICA_DE_NEGOCIO.md](docs/LOGICA_DE_NEGOCIO.md).

---

## Pantallas y componentes

### LoginScreen
- **Props:** `onLogin(usuario, { clienteVinculado })`, `aviso` (por ejemplo "Tu sesión expiró")
- Botón para alternar **Ingresar / Crear cuenta** en la misma pantalla.
- Campos de correo y contraseña. Llama a `iniciarSesion` de `src/services/sesion.js` (`POST /auth/login`); muestra "Conectando…" mientras espera.
- Bloque "Acceso rápido (solo pruebas)": botones Admin / Ana / Luis que solo rellenan los campos (`TODO(remove)`).
- Los errores se muestran como texto rojo debajo de los campos (funciona igual en móvil y web).

### CatalogoScreen
- **Props:** `productos`, `carrito`, `disponibleDe`, `onAgregar`, `mensaje`, `onCerrarMensaje`
- `FlatList` de productos. Con stock → botón **Agregar** (deshabilitado si el carrito ya iguala el stock); sin stock → texto rojo.

### CarritoScreen
- Filas con `SelectorCantidad`, nota opcional, total y botón **Enviar solicitud** (o Guardar cambios / Cancelar edición al editar). Los errores de stock se muestran en línea.

### SolicitudesLocales (Mis solicitudes)
- Solicitudes del cliente con estado, código, ítems y total. Editar solo si está Pendiente; Cancelar (con confirmación en línea) si está Pendiente o En preparación. Subtítulo "N solicitudes en curso".

### InicioScreen y SolicitudesAdminScreen
- Inicio: contadores por estado y stock bajo. Solicitudes: nombre del cliente y número de solicitud, filtro por estado, avanzar, ingresar el código (4 dígitos) que dicta el cliente, forma de pago (Efectivo / Transferencia / Crédito) y Entregar, Cancelar con confirmación.

### InventarioScreen
- **Props:** `productos`, `onAgregar`, `onSumarStock`, `onRestarStock`, `onAjustarStock`, `mensaje`, `onCerrarMensaje` (errores del servidor en un `Aviso`)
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

Al presionar **Agregar producto**, se crea el producto en el servidor y la foto se sube con `POST /productos/:id/imagen`; luego aparece en el Catálogo y en el Inventario desde `imagenUrl`. El mensaje que ve el usuario al pedir el permiso está configurado en `app.json` con el plugin `expo-image-picker`.

### Conteo con acelerómetro (`ConteoSacudidas`, práctica de sensores)

Usa `expo-sensors` para leer el **acelerómetro**, que mide la aceleración del celular en 3 ejes (X, Y, Z) en unidades **g** (1 g = 9,81 m/s²). En reposo la fuerza total vale ~1 g por la gravedad.

**Permisos:** al entrar se muestra un botón que llama a `Accelerometer.requestPermissionsAsync()`. Si el usuario acepta, empieza la lectura; si lo deniega, se le indica que lo active desde los ajustes. No se lee el sensor sin permiso.

**Lectura de datos:** con `Accelerometer.addListener()` se reciben 10 lecturas por segundo (`setUpdateInterval(100)`) y se muestran los valores X, Y, Z en pantalla. Al salir de la pantalla la suscripción se elimina (`remove()`) para no gastar batería.

**Aplicación en el proyecto:** al hacer el conteo físico del inventario, el empleado **sacude el celular por cada unidad** que cuenta, sin tocar la pantalla. Se calcula la fuerza total `√(x² + y² + z²)`; si supera **1,8 g** se suma una unidad (con 1 segundo de espera para no contar la misma sacudida dos veces).

**Para probarlo** se necesita un celular real (los emuladores y la web no tienen acelerómetro real).

### Cuenta (barra superior)

No es una pestaña del menú inferior. El botón **Cuenta** abre `CuentaScreen` para el administrador y para el cliente.

- **Perfil:** formulario con nombre, correo, teléfono, dirección, cédula y foto (`FormularioPerfil`). Se persiste con `guardarPerfil` / `obtenerPerfil` en la tabla `perfiles` de SQLite (el backend no tiene perfiles). En web la misma API vive en memoria.
- **Token:** `AutenticacionToken` habla con `https://dummyjson.com/auth/login` y `/auth/me`. El botón de credenciales de laboratorio solo rellena el formulario. El token se guarda con `expo-secure-store` si `SecureStore.isAvailableAsync()` responde que sí; en web, o si el almacén no está, queda en memoria y no se muestra. **Cerrar sesión de laboratorio** borra ese token y deja intacta la sesión de la tienda. Un token inválido debe verse como HTTP 401 o 403 en la propia pantalla.

`expo-secure-store` está en `plugins` de `app.json`. Hay que regenerar la development build de Android (`eas build --profile development`) para que el celular tenga el módulo nativo. Hasta entonces, Expo Go o una APK vieja no pueden guardar el token en el almacén seguro.

### Pruebas

`npm test` ejecuta Jest con `jest-expo` (`jest --runInBand`). Cubren `totalSolicitud`, `esHoy`, `SIGUIENTE_ESTADO`, `esStockBajo`, `describirStock`, `validarSolicitud`, `autenticacion.js`, y la conexión al servidor con `fetch` simulado: `api.js` (token, errores del servidor, sin red, tiempo agotado, 401), `mapeos.js`, `tienda.js` y `sesion.js` (SecureStore, restaurar, token vencido, registro push, crear cuenta), además de `utils/cuenta.js` (monto, pago parcial, ajuste, límite, registro, orden de comprobantes). Los archivos `*.test.js` declaran las globales de Jest en `eslint.config.js`.

### MenuInferior
- **Props:** `opciones` (`{ clave, texto, icono, contador }`), `actual`, `onCambiar`
- No conoce roles: `App.js` le pasa las opciones de cada rol. Con más de 5 opciones (admin: 6) usa rótulos e íconos compactos (`TIPO.menuCompacto`) para entrar en ~360 dp. Íconos Ionicons (`-outline` inactivo, relleno activo); el contador aparece como globo sobre el ícono y se oculta en 0.

---

### NotificacionesPush (pestaña Avisos)
- Permisos, token Expo (oculto por defecto), prueba local y último aviso recibido. La lógica vive en `src/services/notificaciones.js`.
- Guía completa del taller, pasos de EAS/Firebase, evidencias y preguntas de sustentación: [docs/TALLER_NOTIFICACIONES.md](docs/TALLER_NOTIFICACIONES.md).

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

- **Requiere internet:** sin conexión se muestra el error con **Reintentar**. El plan gratuito de Render tarda en despertar.
- **Web:** la sesión y el perfil viven en memoria (al recargar hay que entrar de nuevo); el servidor debe permitir el origen por CORS.
- **Acceso rápido:** el bloque de `src/data/usuarios.js` debe eliminarse antes de entregar.
- **Comprobantes:** el cliente sube solo imágenes (galería o cámara); los PDF que lleguen se muestran como "PDF" sin vista previa.

---

## Resumen para exponer (2 minutos)

> Mano Dura es una app móvil híbrida construida con React Native y Expo para gestionar una tienda pequeña. Tiene dos roles: el cliente arma un carrito y envía solicitudes de pedido; el administrador las avanza, las entrega validando un código de retiro y administra el inventario (con foto de la cámara y conteo por sacudidas). Los datos viven en un servidor propio (Node.js + PostgreSQL), se manejan desde `App.js` con `useState` y se distribuyen a las pantallas por props. La misma base de código corre en Android, iOS y Web.
