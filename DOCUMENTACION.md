# Mano Poderosa — Documentación del proyecto

> Lógica de negocio, visión de la versión 2 (roles administrador y cliente, crédito) y decisiones pendientes: [docs/LOGICA_DE_NEGOCIO.md](docs/LOGICA_DE_NEGOCIO.md).

**Mano Poderosa** es una aplicación móvil híbrida (Android, iOS y Web con el mismo código) para gestionar una tienda pequeña. Tiene dos roles: el **cliente** arma un carrito y envía **solicitudes** de pedido para retirar en la tienda, y el **administrador** las avanza, las entrega con un código de retiro y administra el inventario (fotografiando cada producto con la **cámara del dispositivo**). Está construida con **React Native + Expo**; los datos viven en el servidor propio (`https://mano-dura-api-laravel.onrender.com`) y los hooks de `src/estado/` mantienen en memoria lo que se muestra.

---

## Inicio rápido

```bash
npm install        # instalar dependencias
npm start          # iniciar Expo (con la development build instalada en el celular)
npm run android    # compilar y abrir en un emulador o celular Android (necesita Android Studio)
npm run web        # abrir en el navegador
npm test           # pruebas unitarias (Jest, una a la vez)
npm run lint       # revisar el estilo del código
```

**Gestor de paquetes:** el proyecto usa solo **npm** (`package-lock.json`). Para agregar librerías usa `npx expo install <paquete>`; no uses pnpm ni yarn, porque un segundo archivo de bloqueo hace que EAS Build pueda instalar dependencias distintas.

**Servidor:** por defecto `https://mano-dura-api-laravel.onrender.com` (API `/api/v1`). Para usar otro, copia `.env.example` como `.env`, cambia `EXPO_PUBLIC_API_URL` y reinicia `npx expo start`. La primera petición tras un rato sin uso puede tardar 30–60 s (plan gratuito de Render).

**Cuentas:** las valida el servidor (`POST /auth/login`), que devuelve un token de Laravel Sanctum.

**Estado:** el backend está publicado en `https://mano-dura-api-laravel.onrender.com` (Render y Neon). APK de prueba compilados localmente se probaron en un emulador Android 16, también contra el servidor publicado, y el equipo probó el APK de EAS (perfil preview) en un celular físico contra Render ([plan de pruebas](docs/entrega/PLAN_DE_PRUEBAS.md)). Instrucciones completas para ejecutar todo desde cero: [README.md](README.md).

**Cuentas de demostración:** el administrador se configura en el backend (`ADMIN_CORREO` / `ADMIN_CLAVE`) y los clientes se registran desde la app. Para la demostración, `DemoSeeder` del backend crea cuentas y datos ficticios.

**Expo Go no sirve** para esta app: usa módulos nativos (cámara, SQLite, SecureStore, red). Para probarla en un celular hace falta una development build o el APK de EAS.

---

## Funcionalidades

| Módulo | Qué permite hacer |
|---|---|
| **Login** | Ingresar con correo y contraseña (Mostrar/Ocultar) contra el servidor; el rol decide el menú. Modo **Crear cuenta** (nombre, correo, teléfono, contraseña y confirmación → `POST /auth/registro`, entra directo; si la tienda ya lo registró por teléfono, se vincula su historial). La sesión (token de Laravel Sanctum) queda guardada y se recupera al abrir la app. Muestra error si los campos están vacíos, no coinciden o no hay conexión. Al abrir **despierta el servidor** (`GET /salud` en segundo plano) y, si el ingreso tarda más de 3 s, explica "Despertando el servidor, puede tardar hasta un minuto…" (o "La conexión está lenta" si ya respondió). |
| **Barra superior** | Nombre de la tienda, botón **Cuenta** (perfil) y botón **Salir** (borra la sesión). |
| **Catálogo** (cliente) | Buscar, filtrar (Todos / Disponibles / Stock bajo, según el stock mínimo de cada producto) y **Agregar** al carrito. "Agregar" se deshabilita al llegar al stock. |
| **Solicitud** (cliente) | Carrito con cantidades, nota opcional y **Enviar solicitud**; también edita una solicitud Pendiente. |
| **Mis solicitudes** (cliente) | Estado, código de retiro, ítems y total; Editar solo si está Pendiente; Cancelar (con confirmación) si está Pendiente o En preparación. |
| **Mi cuenta** (cliente) | Deuda, límite de crédito y si las solicitudes están bloqueadas; subir comprobante (galería o cámara + monto); comprobantes propios con estado y motivo de rechazo; historial de movimientos (cargo / pago / ajuste). |
| **Inicio** (admin) | Contadores (En preparación, Lista para retirar, Entregadas hoy), **gráfico de los últimos 7 días** (`GET /estadisticas`: vendido o pedidos por día; "vendido" incluye fiado y pagos parciales, no es lo cobrado; el día tocado muestra sus números), **Comprobantes por aprobar** (con botón Revisar), **valor del inventario**, **total por cobrar**, **Por vencer** (los 3 más urgentes y "Ver todos") y productos con stock bajo. |
| **Solicitudes** (admin) | Todas las solicitudes, filtro por estado, avanzar estado, escribir el código que dicta el cliente, elegir forma de pago (Efectivo / Transferencia / Crédito / **Parcial** con monto pagado) y Entregar, Cancelar con confirmación. El menú muestra el número de Pendientes. |
| **Inventario** (admin) | Buscar por nombre o código, filtros **Todos / Por vencer / Por reponer**, **crear, editar y eliminar** productos (nombre, precio, código de barras, **fecha de vencimiento**, **stock mínimo**, foto y ubicación), **escanear** códigos y stock con **− / +**. Cada fila muestra "Vencido", "Vence hoy" o "Vence en N días". Al escanear un producto nuevo, Open Food Facts propone nombre y foto. **Contar stock** (sobre la lista): **sacudir el celular** (acelerómetro) y aplicar el conteo al stock. |
| **Cuenta** (ambos roles) | Se abre desde la barra superior, sin pestaña nueva. Perfil: nombre, correo, teléfono, dirección, cédula y foto, guardados en SQLite solo en el dispositivo. **Cambiar contraseña** (`POST /auth/clave`): actual, nueva y confirmación, Mostrar/Ocultar, errores por campo y aviso de que se cierran las sesiones de los otros dispositivos. |
| **Clientes** (admin) | Chips **Clientes / Comprobantes**. Clientes: lista con teléfono, deuda y si usa la app, búsqueda, registrar cliente de mostrador; al tocar uno se abre su detalle en la misma pestaña (límite de crédito, Anotar cargo, Ajuste con confirmación, historial). Comprobantes: filtro Por aprobar / Aprobados / Rechazados, captura privada (un PDF se abre con **Abrir PDF**: se descarga con el token y lo abre el visor del sistema; en web, otra pestaña), Aprobar con confirmación y Rechazar con motivo. El menú muestra los comprobantes por aprobar. |
| **Avisos** (admin) | Si los avisos están activos en este celular (**Activar avisos**, o **Abrir ajustes** si están bloqueados), qué avisos recibe el administrador (pedidos nuevos, comprobantes, productos por vencer) y los **recibidos en la sesión**: tocar uno lleva a su pantalla. El token se registra por debajo y no se muestra. |

---

## Stack tecnológico

| Tecnología | Versión | Rol |
|---|---|---|
| Expo | ~57.0.34 | Entorno de desarrollo y build |
| React | 19.2.3 | Motor de UI |
| React Native | 0.86.3 | Componentes nativos |
| React Native Web | ^0.21.2 | Ejecución en navegador |
| expo-image-picker | ~57.0.22 | Tomar o elegir fotos |
| expo-camera | ~57.0.6 | Escáner de códigos de barras |
| expo-file-system | ~57.0.7 | Leer las fotos para subirlas y descargar la sugerida |
| expo-status-bar | ~57.0.1 | Barra de estado del sistema |
| expo-notifications | ~57.0.26 | Notificaciones locales y push |
| expo-location | ~57.0.24 | GPS del depósito de cada producto |
| expo-sensors | ~57.0.3 | Acelerómetro para contar por sacudidas |
| expo-sqlite | ~57.0.7 | Base local: copia, cola, carrito y perfil |
| expo-constants | ~57.0.22 | Leer el `projectId` de EAS |
| expo-dev-client | ~57.0.22 | Development build (necesaria para push en Android) |
| expo-secure-store | ~57.0.4 | Token de sesión de la tienda cifrado en el dispositivo |
| expo-network | ~57.0.3 | Saber cuándo vuelve la red para reintentar |
| expo-crypto | ~57.0.4 | Clave única (UUID v4) de cada solicitud |
| jest / jest-expo | ~29.7.0 / ~57.0.6 | `npm test` |
| @testing-library/react-native | ^14.1.1 | Pruebas de los flujos completos (desarrollo) |

Datos: servidor de Mano Poderosa (Laravel + PostgreSQL) vía `fetch`. En el celular, SQLite (`expo-sqlite`, `mano_dura.db`) guarda el perfil, la última copia de los datos, las solicitudes por enviar y el carrito; en web lo hace `localStorage` (`baseDatos.web.js`), salvo el perfil, que queda en memoria. Íconos del menú: `@expo/vector-icons`. API de terceros: [Open Food Facts](https://world.openfoodfacts.org) (datos ODbL, fotos CC BY-SA).

---

## Estructura de archivos

```
mano-poderosa/
├── index.js                     # Punto de entrada: registra App con Expo
├── App.js                       # Componente raíz: decide entre carga, login y tienda abierta
├── app.json                     # Configuración de Expo (nombre, íconos, permisos)
├── app.config.js                # Agrega google-services.json si está disponible
├── eas.json                     # Perfiles de compilación de EAS
├── package.json                 # Dependencias y scripts
├── assets/                      # Ícono, splash y favicon
├── App.test.js                  # Pruebas de los flujos completos con el servidor simulado
└── src/
    ├── estado/                  # Hooks: estado y acciones de cada tema
    │   ├── useSesion.js         # Quién está adentro: restaurar, entrar, salir, sesión expirada
    │   ├── useDatosTienda.js    # Datos del servidor con respaldo local: cargar() y recargar()
    │   ├── useCola.js           # Solicitudes por enviar: guardar, enviar, descartar
    │   ├── useReconexion.js     # Avisa al volver la red o la app a primer plano
    │   ├── useEscritura.js      # Pasos de todo guardado: bloquear, guardar, avisar, recargar
    │   ├── useRefresco.js       # Deslizar para actualizar
    │   ├── useMensaje.js        # Aviso que se oculta a los 3 segundos
    │   ├── useCarrito.js        # Solicitud que se está armando o editando
    │   ├── useSolicitudesCliente.js # Enviar, editar y cancelar las propias
    │   ├── useSolicitudesAdmin.js   # Avanzar, cancelar y entregar
    │   ├── useInventario.js     # Crear, editar y eliminar productos, y stock, en fila
    │   ├── useFoto.js           # Foto de cámara o galería, con permisos y errores
    │   ├── useUbicacion.js      # GPS del depósito, con permisos y errores
    │   ├── usePermisoCamara.js  # Situación de la cámara para el escáner
    │   ├── useSugerencia.js     # Consulta Open Food Facts para el alta
    │   ├── useCuentaClientes.js # Clientes, deuda y comprobantes
    │   ├── useDetalleCliente.js # Cliente abierto por el administrador
    │   ├── useEstadisticas.js   # Gráfico de 7 días de Inicio (/estadisticas)
    │   ├── useCambiarClave.js   # Cambiar contraseña, con errores por campo
    │   ├── useAbrirPdf.js       # Descargar y abrir un comprobante PDF
    │   ├── useHistorialAvisos.js # Avisos recibidos en la sesión (pantalla Avisos)
    │   ├── useFuncionEstable.js # Misma función entre dibujos (para filas con memo)
    │   └── useMontado.js        # ¿La pantalla sigue abierta cuando llega la respuesta?
    ├── navegacion/
    │   ├── TiendaAbierta.jsx    # Carga los datos y elige el navegador según el rol
    │   ├── NavegadorAdmin.jsx   # Une hooks y pantallas del administrador
    │   ├── NavegadorCliente.jsx # Une hooks y pantallas del cliente
    │   ├── MarcoPrincipal.jsx   # Barra superior, límite de errores y menú inferior
    │   ├── useHistorial.js      # Pantalla actual y camino para volver
    │   ├── useBotonAtras.js     # Botón Atrás de Android
    │   └── useToqueDeAviso.js   # Abre la pantalla de la notificación tocada
    ├── pruebas/                 # Datos de ejemplo, SQLite y red simulados, pruebas sin conexión y de rendimiento
    ├── theme.js                 # Colores, espacios, radios y STOCK_BAJO (design tokens)
    ├── utils/
    │   ├── stock.js             # Reglas de "stock bajo" / "agotado" (con el stock mínimo de cada producto)
    │   ├── vencimiento.js       # Fechas de vencimiento: días que faltan, etiqueta y campo DD/MM/AAAA
    │   ├── solicitudes.js       # Estados, siguiente estado, totales y código de retiro
    │   ├── cola.js              # Textos de las solicitudes por enviar
    │   ├── uuid.js              # Clave única de cada solicitud
    │   ├── listas.js            # Conserva los elementos que no cambiaron al recargar
    │   ├── codigoBarras.js      # Validar y normalizar códigos (EAN, UPC)
    │   ├── productos.js         # Validación, cambios, búsqueda y totales del inventario
    │   ├── mapa.js              # Abre una ubicación en Google Maps
    │   └── cuenta.js            # Deuda, comprobantes y validaciones v2 (monto, parcial, ajuste, registro)
    ├── services/
    │   ├── api.js               # fetch al servidor: URL, Bearer token, 70 s, errores en español
    │   ├── sesion.js            # Login / restaurar / logout (SecureStore) y registro push
    │   ├── tienda.js            # Productos, inventario, solicitudes, cuenta, clientes y comprobantes
    │   ├── openFoodFacts.js     # API de terceros: nombre y foto por código de barras
    │   ├── archivos.js · archivos.web.js # Adjuntar y descargar imágenes; abrir comprobantes PDF
    │   ├── calendario.js · calendario.web.js # Calendario del sistema en Android (en web, solo el campo)
    │   ├── mapeos.js            # Objetos del servidor -> forma que usan las pantallas
    │   ├── baseDatos.js         # SQLite: copia, cola, borrador y perfil, por cuenta
    │   ├── baseDatos.web.js     # La misma API sobre localStorage
    │   ├── registrosLocales.js  # Lectura tolerante de lo guardado (común a las dos)
    │   ├── sincronizacion.js    # Envía la cola: una a la vez y sin duplicar
    │   ├── conexion.js          # Cambios de red (expo-network)
    │   ├── errores.js           # ErrorNegocio y mensajeDeError
    │   └── notificaciones.js    # Permisos, token y notificaciones
    ├── components/
    │   ├── ErrorBoundary.jsx    # Mensaje y Reintentar si una pantalla falla al dibujarse
    │   ├── PantallaCarga.jsx    # "Cargando…" o error con Reintentar
    │   ├── FilaCatalogo.jsx · FilaInventario.jsx · FilaCliente.jsx     # Filas con memo
    │   ├── TarjetaSolicitud.jsx · TarjetaSolicitudAdmin.jsx            # Tarjetas con memo
    │   ├── MenuInferior.jsx     # Barra inferior genérica (opciones por rol, íconos, contador)
    │   ├── ConteoSacudidas.jsx  # Conteo con acelerómetro (Inventario > Contar stock)
    │   ├── GraficoSemana.jsx    # Barras de 7 días dibujadas con Views (Inicio)
    │   ├── FormularioClave.jsx  # Cuenta > Cambiar contraseña
    │   ├── FormularioProducto.jsx # Alta y edición de un producto
    │   ├── EscanerCodigo.jsx    # Cámara que lee códigos, o escribirlos
    │   ├── AtribucionOpenFoodFacts.jsx # Crédito y licencias
    │   ├── FormularioPerfil.jsx # Perfil local (Cuenta > Perfil)
    │   ├── HistorialMovimientos.jsx # Libro de la cuenta (Mi cuenta y detalle de cliente)
    │   ├── DetalleCliente.jsx   # Clientes > detalle: límite, cargo, ajuste, historial
    │   ├── RevisionComprobantes.jsx # Clientes > Comprobantes: aprobar / rechazar
    │   ├── ImagenComprobante.jsx # Captura privada con token (native: headers; web: blob)
    │   └── ui/                  # Piezas reutilizables usadas por todas las pantallas
    │       ├── Boton.jsx        # Botón primario / secundario / peligro
    │       ├── CampoTexto.jsx   # Etiqueta + input + error
    │       ├── CampoFecha.jsx   # Fecha DD/MM/AAAA, calendario (Android) y "Sin fecha"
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
        ├── LoginScreen.jsx      # Inicio de sesión contra el servidor
        ├── CatalogoScreen.jsx   # Cliente: búsqueda, filtros y Agregar al carrito
        ├── CarritoScreen.jsx    # Cliente: carrito, nota y envío / edición de solicitud
        ├── SolicitudesLocales.jsx # Cliente: Mis solicitudes (editar / cancelar)
        ├── MiCuentaScreen.jsx   # Cliente: deuda, comprobantes e historial
        ├── ClientesAdminScreen.jsx # Admin: clientes (con detalle) y comprobantes
        ├── InicioScreen.jsx     # Admin: contadores, gráfico de 7 días, por vencer, valor del inventario, por cobrar y stock bajo
        ├── SolicitudesAdminScreen.jsx # Admin: avanzar, entregar con código, cancelar
        ├── InventarioScreen.jsx # Admin: buscar, filtrar, escanear, stock y Contar stock
        ├── AvisosScreen.jsx     # Admin: pestaña Avisos (estado, tipos y recibidos)
        └── CuentaScreen.jsx     # Perfil local y cambiar contraseña (barra superior, ambos roles)
```

---

## Flujo de la aplicación

```
Inicio ── ¿hay sesión guardada? ── sí ──► menú del rol (después la confirma con GET /auth/yo)
  │ no
  ▼
LoginScreen ── credenciales incorrectas ──► muestra error en rojo
  │
  ├── rol cliente ──► [Catálogo] [Solicitud] [Mis solicitudes] [Mi cuenta]
  │                    CatalogoScreen · CarritoScreen · SolicitudesLocales · MiCuentaScreen
  │
  └── rol admin ────► [Inicio] [Solicitudes] [Inventario] [Clientes] [Avisos]
                       InicioScreen · SolicitudesAdminScreen · InventarioScreen · ClientesAdminScreen · …
        ▲
        └── MenuInferior (siempre visible abajo, opciones según el rol)
```

La navegación es manual: cada navegador usa `useHistorial`, que guarda el camino de pantallas visitadas. No se usa ninguna librería de navegación.

**Botón Atrás de Android:** vuelve a la pantalla anterior; si el administrador tiene abierto el detalle de un cliente, primero lo cierra; en Inventario cierra el escáner y después el formulario, y pregunta si hay cambios sin guardar (el menú y Salir también preguntan); en la pantalla inicial del rol deja salir de la app. Una pantalla no se repite en el camino, y volver a la inicial lo reinicia.

**Deslizar para actualizar:** Inicio, Solicitudes, Inventario, Clientes (lista, detalle y comprobantes), Catálogo, Mis solicitudes y Mi cuenta releen el servidor. Si falla, se conserva lo que se veía y aparece el motivo. En web no existe el gesto.

---

## Arquitectura: hooks por tema y props hacia abajo

`App.js` solo decide entre carga, login y tienda abierta. El estado vive en los hooks de `src/estado/`, un hook por tema. Los navegadores unen esos hooks con las pantallas y les pasan datos y funciones por **props**. Las pantallas no modifican datos directamente. No se usa Context ni Redux: entre el navegador y la pantalla hay un solo nivel. La **fuente de verdad es el servidor**: cada operación llama a `src/services/tienda.js` y luego `recargar()` vuelve a leer.

```
App.js ─ useSesion
  └─ TiendaAbierta (key = número de sesión) ─ useDatosTienda
       └─ NavegadorAdmin | NavegadorCliente ─ demás hooks ◄──► tienda.js ──► api.js ──► servidor
            └─ MarcoPrincipal ─ Screens (muestran datos y llaman funciones)
```

### Reglas que cumplen los hooks

- **Nada pasa de una cuenta a otra:** cada sesión tiene un número que se usa como `key`; al salir, React descarta todo el estado.
- **Una respuesta vieja no pisa a una nueva:** las recargas se numeran y la que llega tarde se descarta.
- **Guardado no es lo mismo que recargado:** si el servidor guardó pero falla la lectura posterior, se avisa "guardado, no se pudo actualizar"; así nadie repite la operación.
- **Un guardado a la vez** (`useEscritura`); los cambios de stock van en fila (`useInventario`).
- **Listas largas:** las filas usan `memo`, reciben funciones estables y `mantenerIguales` conserva los objetos que no cambiaron. `src/pruebas/rendimiento.test.js` cuenta los redibujos.

### Dónde está cada dato

| Dato | Hook |
|---|---|
| Cuenta en sesión (`id`, `nombre`, `rol`, `correo`, `clienteId`) | `useSesion` |
| `productos`, `solicitudes`, `comprobantes`, `clientes` (admin), `cuenta` (cliente) | `useDatosTienda` |
| Pantalla actual (cliente: `catalogo`, `carrito`, `misSolicitudes`, `miCuenta`; admin: `inicio`, `solicitudes`, `inventario`, `clientes`, `avisos`; ambos: `cuenta`) | `useHistorial` |
| Carrito, nota y solicitud que se edita | `useCarrito` |
| Solicitudes por enviar | `useCola` |
| Detalle del cliente abierto | `useDetalleCliente` |
| `guardando` / `mensaje` / `refrescando` | `useEscritura` / `useMensaje` / `useRefresco` |

### Sin conexión

El servidor sigue siendo la fuente de verdad; el celular guarda lo necesario para no depender de él en cada momento.

- **Leer:** cada lectura correcta se guarda por cuenta. Al abrir se muestra esa copia en el acto y se pide la nueva a la vez. Si falla, una banda dice "Sin conexión · datos del …" y los datos siguen en pantalla. La copia guarda los productos tal como los usa la app, también `fechaVencimiento` y `stockMinimo`; una copia de una versión anterior sin esos campos se lee igual (sin fecha y con el stock mínimo de la tienda). Los días para vencer se cuentan en el celular, así una copia de ayer no queda con el número de ayer.
- **Gráfico de Inicio:** no va a la copia (su fecha cambiaría la de la banda); lo último leído queda en memoria y sin red se ofrece Reintentar.
- **Pedir:** toda solicitud, también con conexión, se guarda primero en la cola con una clave única (UUID v4) y después se envía. Al repetir el envío con la misma clave, el servidor devuelve la reserva original en lugar de crear otra.
- **Reintentar:** al volver la red, al volver a la app, al iniciar sesión, al deslizar, con **Sincronizar ahora** y solo, tras 5 s, 10 s, 20 s… hasta 5 min.
- **Salir** borra la copia de esa cuenta y conserva su cola y su carrito, que nadie más ve ni envía. El token nunca se guarda en SQLite ni en `localStorage`.
- **Exigen conexión** editar y cancelar solicitudes, los comprobantes y todo lo del administrador. El formulario lo avisa antes y conserva lo escrito si falla.

```
            ┌── sin red, demora, 5xx, 429, 401 ──┐
            ▼                                    │
Enviar ─► pendiente ─────── envío ───────────────┤
                                                 ├─ 201 / 200 ─► registrada (sale de la cola)
                                                 └─ 4xx ───────► no aceptada, con su motivo
                                                                  ├─ Pasar al carrito (clave nueva)
                                                                  └─ Descartar
```

La conexión que informa el celular solo sirve para decidir **cuándo** intentar; si hay conexión lo dice el resultado de la petición.

### Operaciones contra el servidor (`tienda.js`)

| Función | Endpoint |
|---|---|
| `listarProductos` | `GET /productos` |
| `agregarProducto` | `POST /productos` y, si hay foto, `POST /productos/:id/imagen` (multipart) |
| `editarProducto` | `PATCH /productos/:id` solo con lo que cambió; si cambió la foto, además `POST /productos/:id/imagen` |
| `eliminarProducto` | `DELETE /productos/:id` (baja lógica: las solicitudes conservan el producto) |
| `cambiarStock` | +1: `POST /productos/:id/reposicion`; −1: `POST /productos/:id/salida` (una sola operación; 409 si no alcanza) |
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
| `obtenerEstadisticas` | `GET /estadisticas?dias=7` (admin): `{ dias: [{ fecha, pedidos, entregados, ventas }], totales }` |

`sesion.registrarCuenta` usa `POST /auth/registro` y `sesion.cambiarClave`, `POST /auth/clave` (`{ claveActual, claveNueva, pushToken }`, 204; la sesión de este equipo sigue y `pushToken`, el de este celular si tiene uno, es el único token push que el servidor conserva). `api.despertarServidor` pide `GET /salud` (fuera de `/api/v1`, sin sesión). `agregarProducto` y `editarProducto` envían `fechaVencimiento` (`AAAA-MM-DD` o `null`) y `stockMinimo` (0 a 100000 o `null`); en el alta, si están vacíos no se envían. `recargar()` lee, según el rol, también la cuenta y los comprobantes (cliente) o los clientes, los comprobantes y el detalle abierto (admin).

`mapeos.js` convierte cada objeto: ids de producto a texto, `fechaVencimiento` a `AAAA-MM-DD` (o `null` si no es una fecha válida), `stockMinimo` y `diasParaVencer` a entero o `null`, `imagenUrl` a URL absoluta, fechas ISO a milisegundos y reserva → solicitud (`cliente` = `clienteId`, `clienteNombre`, `items`). El admin no recibe `codigo` (queda `null`).

Los errores llegan como `ErrorNegocio` con el `codigo` del servidor (`STOCK_INSUFICIENTE`, `TRANSICION_INVALIDA`, `CODIGO_INCORRECTO`, `CODIGO_BARRAS_EN_USO`, `NO_ENCONTRADO`…) o uno propio (`SIN_CONEXION`, `TIEMPO_AGOTADO`, `SESION_EXPIRADA`); `mensajeDeError` los traduce a un texto en pantalla. Un 401 con sesión abierta borra el token y vuelve al login.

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
- Campos de correo y contraseña. Llama a `iniciarSesion` de `src/services/sesion.js` (`POST /auth/login`); mientras espera muestra "Conectando con la tienda…" y, a los 3 s, "Despertando el servidor, puede tardar hasta un minuto…" (o "La conexión está lenta. Seguimos intentando…" si el servidor ya respondió a `/salud`).
- Los errores se muestran como texto rojo debajo de los campos (funciona igual en móvil y web).

### CatalogoScreen
- **Props:** `productos`, `carrito`, `disponibleDe`, `onAgregar`, `mensaje`, `onCerrarMensaje`
- `FlatList` de productos. Con stock → botón **Agregar** (deshabilitado si el carrito ya iguala el stock); sin stock → texto rojo.

### CarritoScreen
- Filas con `SelectorCantidad`, nota opcional, total y botón **Enviar solicitud** (o Guardar cambios / Cancelar edición al editar). Los errores de stock se muestran en línea.

### SolicitudesLocales (Mis solicitudes)
- Solicitudes del cliente con estado, código, ítems y total. Editar solo si está Pendiente; Cancelar (con confirmación en línea) si está Pendiente o En preparación. Subtítulo "N solicitudes en curso".

### PorEnviar y BandaConexion
- **PorEnviar** (arriba de Mis solicitudes): cada solicitud en espera con su estado (Por enviar, Enviando, Sin confirmar, No aceptada), total estimado y acciones. "Sin confirmar" significa que la tienda pudo haberla recibido: al descartarla se explica que eso no la cancela.
- **BandaConexion**: franja debajo de la barra superior; con los datos al día no aparece.

### InicioScreen y SolicitudesAdminScreen
- Inicio: contadores por estado, `GraficoSemana` (barras de 7 días con Views, chips Vendido / Pedidos; cada columna es un botón con el día completo para lectores de pantalla y el total lleva un resumen de la semana; estados de carga, error y sin conexión), valor del inventario (precio × stock), total por cobrar (suma de deudas; un saldo a favor no resta), por vencer y stock bajo. Solicitudes: nombre del cliente y número de solicitud, filtro por estado, avanzar, ingresar el código (4 dígitos) que dicta el cliente, forma de pago (Efectivo / Transferencia / Crédito) y Entregar, Cancelar con confirmación.

### InventarioScreen
- Lista: búsqueda por nombre (sin distinguir tildes) o código, botón **Escanear**, **+ Nuevo**, chips **Todos / Por vencer / Por reponer** y, en cada fila, stock con − / + y las etiquetas de stock y de vencimiento. Tocar el producto abre su edición. El filtro lo guarda `NavegadorAdmin`: el aviso "Productos por vencer" y la tarjeta de Inicio abren la lista ya filtrada.
- **Contar stock** (enlace sobre la lista) abre `ConteoSacudidas` a pantalla completa; "‹ Inventario" o Atrás vuelven y se cancela la suscripción del acelerómetro. En el navegador el acelerómetro avisa que no está disponible.
- Formulario: **Fecha de vencimiento · opcional** (`CampoFecha`: DD/MM/AAAA con las barras automáticas, **Calendario** del sistema en Android con `@react-native-community/datetimepicker`, **Sin fecha**, y la etiqueta que tendrá el producto; una fecha pasada se acepta) y **Stock mínimo · opcional** (vacío = el de la tienda, `STOCK_BAJO`).

#### FormularioProducto (crear, editar y eliminar)

| Acción | Qué pasa |
|---|---|
| Crear | Se crea el producto y después se sube la foto. |
| Editar | Se envía solo lo que cambió; sin cambios no se llama al servidor. El stock no se edita aquí. Foto, ubicación y código se pueden quitar. |
| Eliminar | Pregunta antes. Deja de verse en el catálogo y en el inventario; las solicitudes que ya lo incluyen conservan su nombre y precio. |
| Falla la foto | Los datos quedan guardados, se avisa y **Guardar cambios** reintenta solo la foto. |
| Falla el guardado | Lo escrito sigue en pantalla. Un código repetido se marca en su campo y ofrece abrir el otro producto. |

Validaciones: nombre obligatorio (120 caracteres como máximo), precio mayor a 0 (acepta coma o punto), stock inicial entero desde 0 y dígito verificador del código.

#### Uso de la cámara

La cámara tiene dos usos, ambos para cargar productos más rápido y con menos errores: **fotografiarlos** (`useFoto`, con `expo-image-picker`) y **leer su código de barras** (`EscanerCodigo`, con `CameraView` de `expo-camera`). No se graba video ni audio: `app.json` deja fuera el micrófono.

```
Escanear ─► ¿el código ya está en el inventario? ─ sí ─► abre ese producto
                          │ no
                          ▼
            alta con el código puesto ─► Open Food Facts ─► propone nombre y foto
                                                            (la persona revisa y guarda)
```

| Situación | Qué se ve |
|---|---|
| Permiso no pedido | Para qué se usa la cámara y **Permitir cámara** |
| Denegado | Se puede volver a pedir |
| Denegado para siempre | **Abrir ajustes** (en el navegador, cómo activarla) |
| Sin cámara o no enciende | Aviso |
| En todos los casos | Campo para **escribir el código** |

- Lee EAN-13, EAN-8, UPC-A y UPC-E. Entrega una sola lectura por apertura y la cámara se apaga al cerrar.
- **Un producto, un código:** UPC-A y UPC-E se guardan como EAN-13 (`036000291452` → `0036000291452`), porque Android e iOS informan el mismo código con distinta cantidad de dígitos.

#### Open Food Facts

`openFoodFacts.js` consulta `GET https://world.openfoodfacts.org/api/v3/product/{codigo}.json` (la v2 está marcada como obsoleta en su documentación). No necesita clave.

- **Ayuda, no requisito:** si no hay red, tarda más de 8 s, llega al límite, responde HTML o no tiene el producto, se explica y el alta sigue a mano. Nunca reemplaza lo que la persona escribió.
- **Privacidad:** solo viaja el código de barras. No se envía el token de la tienda ni datos personales.
- **Límites:** su tope es 15 consultas por minuto; la app se detiene en 10 y recuerda lo ya consultado mientras está abierta.
- **Códigos internos** (empiezan en 2, 02 o 04) no se consultan: cada tienda arma los suyos y afuera pueden ser otro producto.
- **La foto se descarga y se sube al servidor** como cualquier otra. Así se valida igual, sigue disponible si Open Food Facts falla y los clientes no se conectan a un tercero al ver el catálogo.
- **Licencias:** el crédito (datos ODbL, fotos CC BY-SA) aparece junto a la sugerencia, con enlace a la ficha, y al final de Inventario y Catálogo.

### Conteo con acelerómetro (`ConteoSacudidas`)

Usa `expo-sensors` para leer el **acelerómetro**, que mide la aceleración del celular en 3 ejes (X, Y, Z) en unidades **g** (1 g = 9,81 m/s²). En reposo la fuerza total vale ~1 g por la gravedad.

**Permisos:** al entrar se muestra un botón que llama a `Accelerometer.requestPermissionsAsync()`. Si el usuario acepta, empieza la lectura; si lo deniega, se le indica que lo active desde los ajustes. No se lee el sensor sin permiso.

**Lectura de datos:** con `Accelerometer.addListener()` se reciben 10 lecturas por segundo (`setUpdateInterval(100)`) y se muestran los valores X, Y, Z en pantalla. Al salir de la pantalla la suscripción se elimina (`remove()`) para no gastar batería.

**Aplicación en el proyecto:** al hacer el conteo físico del inventario, el empleado **sacude el celular por cada unidad** que cuenta, sin tocar la pantalla. Se calcula la fuerza total `√(x² + y² + z²)`; si supera **1,8 g** se suma una unidad (con 1 segundo de espera para no contar la misma sacudida dos veces).

**Para probarlo** de verdad se necesita un celular. En el emulador Android se comprobó con sacudidas simuladas por los sensores virtuales (3 sacudidas = 3 unidades); en la web no hay acelerómetro.

### Cuenta (barra superior)

No es una pestaña del menú inferior. El botón **Cuenta** abre `CuentaScreen` para el administrador y para el cliente.

- **Perfil:** formulario con nombre, correo, teléfono, dirección, cédula y foto (`FormularioPerfil`). Se persiste con `guardarPerfil` / `obtenerPerfil` en la tabla `perfiles` de SQLite (el backend no tiene perfiles). En web la misma API vive en memoria.
- **Contraseña:** `FormularioClave` empieza cerrado. Abierto pide la actual, la nueva (6 a 200 caracteres, distinta de la actual) y la confirmación; **Mostrar** deja ver las tres. Los errores van junto a su campo, también los del servidor (`claveActual`, `claveNueva`); "demasiados intentos" o la falta de red van debajo. Avisa que se cierran las sesiones de los otros dispositivos. Con algo escrito, salir pregunta antes (`useCuidarCambios`).

`expo-secure-store` está en `plugins` de `app.json`. Hay que regenerar la development build de Android (`eas build --profile development`) para que el celular tenga el módulo nativo. Hasta entonces, Expo Go o una APK vieja no pueden guardar el token en el almacén seguro.

### Pruebas

`npm test` ejecuta Jest con `jest-expo` (`jest --runInBand`): <!--d:cifras.pruebasApp-->496<!--/d--> pruebas en <!--d:cifras.suitesApp-->35<!--/d--> archivos, todas correctas el <!--d:cifras.fechaCorridas-->14 de diciembre de 2026<!--/d-->. Plan y resultados: [docs/entrega/PLAN_DE_PRUEBAS.md](docs/entrega/PLAN_DE_PRUEBAS.md). Cubren `totalSolicitud`, `esHoy`, `SIGUIENTE_ESTADO`, `esStockBajo`, `describirStock`, y la conexión al servidor con `fetch` simulado: `api.js` (token, errores del servidor, sin red, tiempo agotado, 401), `mapeos.js`, `tienda.js` y `sesion.js` (SecureStore, restaurar, token vencido, registro push, crear cuenta, cierre de sesión pendiente sin red), además de `utils/cuenta.js` (monto, pago parcial, ajuste, límite, registro, orden de comprobantes). `App.test.js` prueba los flujos completos con React Native Testing Library: entrar y salir, enviar, editar, entregar, botón Atrás, deslizar para actualizar, respuestas tardías y fallas. `src/pruebas/sinConexion.test.js` prueba la app sin red sobre un SQLite real (el de Node): cola, reconexión, respuesta perdida, cierre a mitad del envío, 401, dos cuentas. `baseDatos.test.js` aplica la misma batería a la versión nativa y a la web. `src/pruebas/inventario.test.js` cubre crear, buscar, editar, eliminar, salir con cambios, el escáner (cámara simulada y cada permiso) y las respuestas de Open Food Facts; `LoginScreen.test.js`, el ingreso y el registro. Ninguna prueba sale a internet. Los archivos `*.test.js` declaran las globales de Jest en `eslint.config.js`.

### MenuInferior
- **Props:** `opciones` (`{ clave, texto, icono, contador }`), `actual`, `onCambiar`
- No conoce roles: cada navegador le pasa las opciones de cada rol. Con más de 5 opciones usa rótulos e íconos compactos (`TIPO.menuCompacto`) para entrar en ~360 dp. Íconos Ionicons (`-outline` inactivo, relleno activo); el contador aparece como globo sobre el ícono y se oculta en 0.

---

### AvisosScreen (pestaña Avisos)
- Antes era la pantalla de prueba del taller (`NotificacionesPush`). Ahora: estado de los avisos en este celular (Activos / Desactivados / Bloqueados / Sin registrar) con **Activar avisos** o **Abrir ajustes**, qué avisos recibe el administrador y los recibidos en la sesión (`useHistorialAvisos`, también el que se tocó con la app cerrada). Tocar uno usa el mismo camino que el toque del sistema. No muestra el token; se mantiene el aviso de build sin Firebase. La lógica vive en `src/services/notificaciones.js`.
- Toques de avisos: `reserva_nueva` → Solicitudes, `pago_nuevo` → Clientes > Comprobantes, `productos_por_vencer` → Inventario con el filtro Por vencer (admin); `reserva_lista` y `reserva_por_vencer` → Mis solicitudes, `pago_aprobado` / `pago_rechazado` → Mi cuenta (cliente). Con la app cerrada, `useToqueDeAviso` lee el último aviso tocado al abrir.
- Guía completa del taller, pasos de EAS/Firebase, evidencias y preguntas de sustentación: [docs/TALLER_NOTIFICACIONES.md](docs/TALLER_NOTIFICACIONES.md).

---

## Diseño: minimalista y monocromático

Todos los valores de diseño viven en `src/theme.js` (`COLORES`, `TIPO`, `RADIO`, `ESPACIO`, `LINEA`). Las pantallas no escriben colores ni tamaños a mano: usan esos tokens a través de los componentes de `src/components/ui/`.

- **El negro es el color de acción** (botones principales, filtro elegido, pestaña activa). El color se reserva para comunicar estados: verde = entregado, ámbar = stock bajo, rojo = agotado / cancelar / error.
- **Líneas finas en vez de sombras**: las tarjetas tienen un borde de 1 píxel físico (`StyleSheet.hairlineWidth`).
- **Jerarquía con tipografía**: títulos grandes y apretados, rótulos de sección en mayúsculas chicas con letras separadas, números con ancho fijo (`tabular-nums`) para que no "bailen".
- **Se toca con el dedo:** todo control mide 44 px o más (`ZONA_TACTIL`).
- **Pantallas anchas:** el contenido queda en una columna centrada de 680 px (`CENTRADO`).
- **Botones**: `primario` (negro), `secundario` (gris claro), `peligro` (rojo suave) y `fantasma` (solo texto, para acciones de poca importancia como "Salir").

| Token | Hex | Uso |
|---|---|---|
| `texto` / `primario` | `#0A0A0A` | Títulos, precios, botones principales, pestaña activa |
| `textoSuave` | `#6B6B6B` | Detalles, subtítulos, rótulos y placeholders (AA también sobre `relleno`) |
| `textoTenue` | `#8A8A8A` | Solo bordes y adornos, nunca texto |
| `fondo` | `#FAFAFA` | Fondo de todas las pantallas |
| `superficie` | `#FFFFFF` | Tarjetas y barra inferior |
| `relleno` | `#F4F4F5` | Inputs, botones secundarios, miniaturas sin foto |
| `borde` | `#EBEBEB` | Líneas finas que separan |
| `exito` / `exitoFondo` | `#15803D` / `#F0FDF4` | Etiqueta "Entregada", producto agregado |
| `aviso` / `avisoFondo` | `#B45309` / `#FFFBEB` | Stock bajo ("Quedan N") |
| `peligro` / `peligroFondo` | `#B91C1C` / `#FEF2F2` | Errores, Cancelar, "Agotado" |

---

## Limitaciones actuales (MVP)

- **APK y celular:** las pruebas detalladas se hicieron con APK locales en un emulador Android 16; en un celular físico el equipo recorrió el flujo principal con el APK de EAS. No se midieron batería ni tiempos en el celular.
- **Cerrar sesión sin red:** la app sale y deja pendiente la revocación del token, que envía sola al volver la red, al abrirse o al entrar otra vez. Hasta entonces el token sigue válido en el servidor (como mucho 7 días, cuando vence). Estado: <!--d:estado.cierrePendiente-->probado en Jest y en el emulador (ronda 4)<!--/d-->.
- **Primera vez con internet:** sin una copia guardada se muestra el error con **Reintentar**. El plan gratuito de Render tarda en despertar.
- **Segundo plano:** con la app cerrada no se envía la cola; se envía al abrirla.
- **Development build:** `expo-network`, `expo-crypto`, `expo-camera` y `expo-file-system` son nativos: hay que generar una build nueva.
- **Web:** la sesión y el perfil viven en memoria (al recargar hay que entrar de nuevo, con conexión; la cola y el carrito siguen); el servidor debe permitir el origen por CORS.
- **Open Food Facts:** cubre sobre todo alimentos envasados y lo completa el público: puede faltar un producto o tener datos incorrectos.
- **Comprobantes:** el cliente sube solo imágenes (galería o cámara); un PDF que llegue no tiene vista previa: **Abrir PDF** lo descarga a la caché con el token y lo abre con el visor del sistema (`expo-intent-launcher`, intent VIEW con `content://`). Si el celular no tiene un lector de PDF, lo dice. En iOS no se abre (la app se usa en Android y web).
- **Calendario:** solo en Android. En web (y iOS) la fecha se escribe como DD/MM/AAAA. `@react-native-community/datetimepicker` y `expo-intent-launcher` son nativos: hay que generar un APK nuevo.

---

## Resumen para exponer (2 minutos)

> Mano Poderosa es una app móvil híbrida construida con React Native y Expo para gestionar una tienda pequeña. Tiene dos roles: el cliente arma un carrito y envía solicitudes de pedido; el administrador las avanza, las entrega validando un código de retiro y administra el inventario (crear, editar y eliminar, con escáner de códigos, foto y conteo por sacudidas). Al escanear un producto nuevo, la API abierta de Open Food Facts propone su nombre y su foto. Los datos viven en un servidor propio (Laravel + PostgreSQL), se manejan con hooks propios por tema y se distribuyen a las pantallas por props. La misma base de código corre en Android, iOS y Web.
