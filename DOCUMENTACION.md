# Mano Dura — Documentación del proyecto

> Lógica de negocio, visión de la versión 2 (roles administrador y cliente, crédito) y decisiones pendientes: [docs/LOGICA_DE_NEGOCIO.md](docs/LOGICA_DE_NEGOCIO.md).

**Mano Dura** es una aplicación móvil híbrida (Android, iOS y Web con el mismo código) para gestionar una tienda pequeña. Un empleado o dueño puede reservar productos del catálogo, entregar o cancelar reservas y administrar el inventario, fotografiando cada producto nuevo con la **cámara del dispositivo**. Está construida con **React Native + Expo** y todo el estado vive en memoria con `useState`.

---

## Inicio rápido

```bash
npm install        # instalar dependencias
npm start          # iniciar Expo (escanear el QR con Expo Go)
npm run android    # abrir en emulador o dispositivo Android
npm run web        # abrir en el navegador
```

**Gestor de paquetes:** el proyecto usa solo **npm** (`package-lock.json`). Para agregar librerías usa `npx expo install <paquete>`; no uses pnpm ni yarn, porque un segundo archivo de bloqueo hace que EAS Build pueda instalar dependencias distintas.

**Credenciales de prueba:** `admin@mitienda.com` / `123456`

**Para probar la cámara** se necesita un celular real con Expo Go (el simulador de iOS no tiene cámara).

---

## Funcionalidades

| Módulo | Qué permite hacer |
|---|---|
| **Login** | Ingresar con correo y contraseña (con botón Mostrar/Ocultar). Muestra error si los campos están vacíos o las credenciales no coinciden. |
| **Barra superior** | Nombre de la tienda y botón **Salir** para cerrar sesión. |
| **Catálogo** | Buscar por nombre, filtrar (Todos / Disponibles / Stock bajo) y reservar. Etiquetas "Quedan N" (stock bajo) y "Agotado". Banner de confirmación que se cierra solo. |
| **Reservas** | Resumen de montos (por entregar / entregado), filtro por estado, orden por prioridad y hora. Las pendientes se **entregan** o **cancelan** con confirmación (cancelar devuelve el stock). El menú muestra el número de pendientes. |
| **Inventario** | Formulario plegable para agregar productos con **foto** (cámara o galería) y **ubicación del depósito** (con botón "Ver en mapa"). Errores por campo. Ajuste de stock con **− / +**. |
| **Sensores** | Contar unidades **sacudiendo el celular** (acelerómetro), corregir con −1 y **aplicar el conteo** al stock de un producto. |
| **Avisos** | Pedir permiso de notificaciones, obtener el **ExpoPushToken**, probar una notificación local y ver el último aviso recibido. Cada reserva confirmada dispara una notificación local. |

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

No hay base de datos ni API: los datos se reinician al cerrar la app.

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
    │   └── stock.js             # Reglas de "stock bajo" / "agotado"
    ├── data/
    │   └── productos.js         # 5 productos iniciales de prueba
    ├── components/
    │   ├── MenuInferior.jsx     # Barra de navegación inferior (con contador de pendientes)
    │   └── ui/                  # Piezas reutilizables usadas por todas las pantallas
    │       ├── Boton.jsx        # Botón primario / secundario / peligro
    │       ├── CampoTexto.jsx   # Etiqueta + input + error
    │       ├── Chips.jsx        # Filtros de una sola opción
    │       ├── Encabezado.jsx   # Título y subtítulo de pantalla
    │       ├── EstadoVacio.jsx  # Mensaje de lista vacía
    │       ├── Etiqueta.jsx     # Pastilla de estado
    │       ├── Miniatura.jsx    # Foto o inicial del producto
    │       └── Tarjeta.jsx      # Contenedor con borde
    └── screens/
        ├── LoginScreen.jsx      # Inicio de sesión
        ├── CatalogoScreen.jsx   # Búsqueda, filtros y botón Reservar
        ├── ReservasScreen.jsx   # Resumen, filtros, Entregar / Cancelar con confirmación
        ├── InventarioScreen.jsx # Formulario (foto + ubicación) y ajuste − / + de stock
        └── SensoresScreen.jsx   # Conteo con acelerómetro y aplicación al stock
```

---

## Flujo de la aplicación

```
Inicio
  │
  ▼
LoginScreen ── credenciales incorrectas ──► muestra error en rojo
  │
  │ credenciales correctas
  ▼
App principal (pantalla inicial: Catálogo)
  │
  ├── [Catálogo]    CatalogoScreen
  ├── [Reservas]    ReservasScreen
  └── [Inventario]  InventarioScreen
        ▲
        └── MenuInferior (siempre visible abajo)
```

La navegación es manual: `App.js` guarda en `pantallaActual` qué pantalla mostrar y la cambia cuando se presiona un botón del `MenuInferior`. No se usa ninguna librería de navegación.

---

## Arquitectura: estado en App.js y props hacia abajo

Todo el estado vive en `App.js` y se pasa a las pantallas por **props**. Las pantallas no modifican datos directamente: reciben funciones (`onReservar`, `onCancelar`, etc.) y las llaman cuando el usuario presiona un botón. No se usa Context ni Redux.

```
App.js  (estado + funciones)
  │ props: datos + funciones
  ▼
Screens (solo muestran datos y llaman funciones)
```

### Variables de estado

| Estado | Tipo | Qué guarda |
|---|---|---|
| `usuarioAutenticado` | boolean | Si el login fue exitoso |
| `pantallaActual` | string | `'catalogo'`, `'reservas'`, `'inventario'` o `'sensores'` |
| `productos` | array | Productos: `id`, `nombre`, `precio`, `stock`, `imagen` |
| `reservas` | array | Reservas: `id`, `productoId`, `nombre`, `cantidad`, `total`, `estado` |
| `mensaje` | string | Confirmación de la última reserva (aviso negro en el catálogo; se borra solo a los 3 s) |

### Funciones de negocio

| Función | Qué hace |
|---|---|
| `reservar(producto)` | Si hay stock: suma 1 a la reserva **Pendiente** del mismo producto (o crea una nueva), descuenta 1 del stock y actualiza `mensaje`. |
| `entregar(reserva)` | Cambia el estado a `'Entregada'`. El stock **no** vuelve porque el producto salió del local. |
| `cancelar(reserva)` | Cambia el estado a `'Cancelada'` y devuelve `reserva.cantidad` al stock del producto. |
| `agregarProducto(nombre, precio, stock, imagen)` | Agrega un producto nuevo con `id: Date.now().toString()`. `imagen` es la URI de la foto (o `null`). |
| `sumarStock(producto)` | Suma 1 al stock del producto (reposición). |
| `restarStock(producto)` | Resta 1 al stock (mermas, roturas). Nunca baja de 0. |
| `ajustarStock(productoId, nuevoStock)` | Reemplaza el stock por el valor contado en Sensores. |
| `cerrarSesion()` | Vuelve al login y a la pantalla Catálogo. |

Todas las actualizaciones son **inmutables**: se crea un array nuevo con `map` o con el operador spread (`...`) en lugar de modificar el existente. Así React detecta el cambio y vuelve a dibujar la pantalla.

```js
// Ejemplo: sumar 1 al stock sin mutar el array original
setProductos(
  productos.map((p) => (p.id === producto.id ? { ...p, stock: p.stock + 1 } : p))
);
```

### Ciclo de vida de una reserva

```
Pendiente ──► Entregada   (stock no vuelve)
    │
    └──────► Cancelada    (stock vuelve)
```

Solo las reservas **Pendiente** muestran los botones de acción.

---

## Pantallas y componentes

### LoginScreen
- **Props:** `onLogin`
- Campos de correo y contraseña. Credenciales fijas en el código:
  ```js
  const CORREO = 'admin@mitienda.com';
  const CLAVE = '123456';
  ```
- Los errores se muestran como texto rojo debajo de los campos (funciona igual en móvil y web).

### CatalogoScreen
- **Props:** `productos`, `onReservar`, `mensaje`
- Usa `FlatList` para listar los productos en tarjetas. Si el producto tiene foto, se muestra una miniatura.
- `stock > 0` → botón **Reservar**. `stock === 0` → texto rojo **Sin stock**.
- Si hay `mensaje`, se muestra un aviso negro con forma de píldora arriba de la lista (con botón "Cerrar").

### ReservasScreen
- **Props:** `reservas`, `onEntregar`, `onCancelar`
- Muestra nombre, cantidad, total y estado de cada reserva.
- Si no hay reservas, muestra "No hay reservas todavía."

### InventarioScreen
- **Props:** `productos`, `onAgregar`, `onSumarStock`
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

### SensoresScreen (práctica de acelerómetro)

Usa `expo-sensors` para leer el **acelerómetro**, que mide la aceleración del celular en 3 ejes (X, Y, Z) en unidades **g** (1 g = 9,81 m/s²). En reposo la fuerza total vale ~1 g por la gravedad.

**Permisos:** al entrar se muestra un botón que llama a `Accelerometer.requestPermissionsAsync()`. Si el usuario acepta, empieza la lectura; si lo deniega, se le indica que lo active desde los ajustes. No se lee el sensor sin permiso.

**Lectura de datos:** con `Accelerometer.addListener()` se reciben 10 lecturas por segundo (`setUpdateInterval(100)`) y se muestran los valores X, Y, Z en pantalla. Al salir de la pantalla la suscripción se elimina (`remove()`) para no gastar batería.

**Aplicación en el proyecto:** al hacer el conteo físico del inventario, el empleado **sacude el celular por cada unidad** que cuenta, sin tocar la pantalla. Se calcula la fuerza total `√(x² + y² + z²)`; si supera **1,8 g** se suma una unidad (con 1 segundo de espera para no contar la misma sacudida dos veces).

**Para probarlo** se necesita un celular real con Expo Go (los emuladores y la web no tienen acelerómetro real).

### MenuInferior
- **Props:** `pantallaActual`, `cambiarPantalla` (es `setPantallaActual`)
- Las 5 opciones (Catálogo, Reservas, Inventario, Sensores, Avisos) se generan con `map` sobre un array `OPCIONES`.
- La opción activa se marca con texto negro en negrita y un punto negro debajo. Reservas muestra un globo negro con la cantidad de pendientes.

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

Al reiniciar la app el estado vuelve a estos valores.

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

- **Sin persistencia:** al cerrar la app se pierden los datos. Próximo paso: AsyncStorage o una API.
- **Credenciales en el código:** no hay base de datos de usuarios.
- **Fotos temporales:** la foto se guarda como una URI en memoria. Se pierde al cerrar la app y los 5 productos iniciales no tienen foto.
- **Sin roles:** un solo usuario administrador, sin perfil de cliente.

---

## Resumen para exponer (2 minutos)

> Mano Dura es una app móvil híbrida construida con React Native y Expo para gestionar una tienda pequeña. Tiene tres módulos: el catálogo, donde se reservan productos; las reservas, donde el empleado las entrega o cancela; y el inventario, donde se agregan productos con una foto tomada con la cámara del celular y se repone stock. Todo el estado se maneja con el hook `useState` en el componente raíz `App.js` y se distribuye a las pantallas por props. La misma base de código corre en Android, iOS y Web.
