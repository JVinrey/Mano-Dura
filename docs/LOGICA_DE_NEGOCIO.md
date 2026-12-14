# Mano Poderosa — Lógica de negocio, estado actual y visión

> **Para cualquier persona o IA que abra este proyecto:** este documento es la fuente de verdad sobre **qué es la app, qué hace hoy, qué reglas de negocio sigue y hacia dónde queremos llevarla**. Léelo completo antes de proponer o escribir código. Las decisiones marcadas como **pendientes** NO están tomadas: pregunta al dueño del proyecto antes de asumirlas.
>
> Última actualización: 13 de diciembre de 2026 (backend Laravel, sin conexión, CRUD de productos, escáner, Open Food Facts y prueba del APK en un emulador Android).

---

## 1. Qué es Mano Poderosa

**Mano Poderosa** es una aplicación móvil híbrida (Android, iOS y web con el mismo código) para gestionar una **tienda pequeña de barrio**. Hoy tiene **dos roles** (administrador y cliente), cada uno en su celular, y los datos viven en el servidor propio (Laravel + PostgreSQL; su publicación en Render está pendiente):

- el **cliente** arma un carrito, envía una **solicitud** de pedido, la edita mientras está Pendiente y ve su estado y su código de retiro,
- el **administrador** ve las solicitudes de todos, las avanza por su ciclo de vida y entrega validando el código,
- el administrador gestiona el **inventario** (alta, edición y baja de productos con foto, código de barras y ubicación del depósito; escáner con sugerencias de Open Food Facts; reposición de stock; conteo por sacudidas),
- el administrador gestiona **clientes** (incluidos los de mostrador), su **deuda** (cargos y ajustes), el **límite de crédito** y **aprueba o rechaza comprobantes** de pago,
- el cliente ve **su deuda** e historial y **sube comprobantes**; puede **crear su cuenta** desde el login,
- ambos reciben **notificaciones** locales (y push de prueba).

**Modelo de negocio: solicitar y retirar en el local ("pick-up").** Mano Poderosa **no es una app de delivery** y no lo será por ahora. El cliente envía una solicitud para que la tienda **le tenga el pedido listo**; luego va al local, dice su **código** de retiro, recibe el pedido y paga ahí (efectivo o transferencia) o queda debiendo (crédito o pago parcial). No hay envíos, direcciones de entrega ni repartidores.

Es el proyecto final de la materia Aplicaciones Móviles Híbridas, pero la intención es convertirla en una herramienta **útil de verdad** para el negocio.

---

## 2. Estado actual

### 2.1 Stack

| Pieza | Detalle |
|---|---|
| Framework | React Native + **Expo SDK 57** (JavaScript, sin TypeScript) |
| Navegación | Manual, en `src/navegacion/`: `NavegadorAdmin`, `NavegadorCliente` e historial propio (`useHistorial`) con botón Atrás de Android. No usa Expo Router. |
| Estado | Hooks por tema en `src/estado/` mantienen en memoria lo que se muestra, pero **la fuente de verdad es el servidor**: productos, inventario y solicitudes (el backend las llama "reservas"). Tras cada operación se vuelve a leer del servidor (`recargar`). |
| Backend | Laravel 13 + PostgreSQL, prefijo `/api/v1` (contrato en `docs/API.md` del repositorio del backend). Publicado en `https://mano-dura-api-laravel.onrender.com` (Render, plan gratuito, con PostgreSQL en Neon). Se cambia con la variable **`EXPO_PUBLIC_API_URL`** (archivo `.env`, ver `.env.example`). Plan gratuito de Render: la primera petición tras un rato sin uso puede tardar 30–60 s; el cliente HTTP espera hasta 70 s. |
| Módulos nativos | `expo-camera` (escáner), `expo-file-system` (subir fotos), `expo-image-picker`, `expo-location`, `expo-sensors`, `expo-notifications`, `expo-constants`, `expo-dev-client`, `expo-sqlite` (copia local, cola, carrito y perfil), `expo-network`, `expo-crypto`, `expo-secure-store` (token de sesión), `@expo/vector-icons` (íconos del menú) |
| Pruebas | Jest + `jest-expo` y React Native Testing Library para los flujos completos. Comando: `npm test` (`jest --runInBand`). |
| Build | EAS Build: perfil `development` (development build), `preview` (APK de distribución interna) y `demo` (igual a `preview`, acepta `http://` para un backend local). **El APK de EAS todavía no se generó**; un APK local del perfil `demo` se probó en un emulador Android 16. Push vía Expo Push Service + Firebase Cloud Messaging (FCM V1). |
| Gestor de paquetes | **Solo npm** (`package-lock.json`). Instalar siempre con `npx expo install <paquete>`. |
| Paquete Android | `com.manodura.tienda` |

### 2.2 Roles, cuentas de prueba y pantallas

El login es **real**: `LoginScreen` envía correo y clave a `POST /auth/login` (`src/services/sesion.js`). El servidor devuelve un **token opaco de Laravel Sanctum** (no es un JWT: no lleva datos y el servidor puede revocarlo) y el usuario (`rol` = `admin` o `cliente`). El token se guarda con `expo-secure-store` (en web, solo en memoria) y al abrir la app se recupera con `GET /auth/yo`. **Salir** llama a `POST /auth/logout` con `{ pushToken }` (revoca el token y da de baja el aviso push), borra el token y el perfil local de esa cuenta sin esperar al servidor; si el servidor no se entera (sin red, sin respuesta o error 5xx), invalida el registro push del celular y deja pendiente la revocación del token (en SecureStore; en web, en memoria). La app la reenvía con ese mismo token, nunca con el de la sesión actual, al volver la red, al abrirse y al entrar otra vez, hasta que el servidor responda 204 o 401 o pasen 7 días (el token ya venció). Estado: <!--d:estado.cierrePendiente-->probado en Jest y en el emulador (ronda 4)<!--/d-->. Si el servidor responde 401 (token vencido), la app vuelve al login con el aviso "Tu sesión expiró".

Al abrir, el login despierta el servidor en segundo plano (`GET /salud`, fuera de `/api/v1`): el plan gratuito de Render lo duerme y la primera petición tarda 30–60 s. Si al ingresar la espera pasa de 3 s, debajo del botón se lee "Despertando el servidor, puede tardar hasta un minuto…" (o "La conexión está lenta. Seguimos intentando…" si el servidor ya respondió).

Las cuentas las crea el backend (el administrador con `ADMIN_CORREO`/`ADMIN_CLAVE`; los clientes con `POST /auth/registro`). El login tiene un modo **Crear cuenta** (mismo `LoginScreen`, sin pantalla nueva): nombre, correo, teléfono, contraseña y confirmación; al crearla entra directamente. Si la tienda ya había registrado a esa persona por teléfono (cliente de mostrador), el servidor vincula la cuenta y conserva su historial; la pantalla lo explica y, al entrar, se avisa "Tu cuenta quedó vinculada…".

El menú inferior depende del rol (`MenuInferior` es genérico: recibe `opciones`, `actual`, `onCambiar`; los íconos son Ionicons de `@expo/vector-icons`).

**Administrador**

| Pestaña | Archivo | Qué permite |
|---|---|---|
| Inicio | `src/screens/InicioScreen.jsx` | Contadores: En preparación, Lista para retirar y Entregadas hoy; **gráfico de los últimos 7 días** (`GET /estadisticas`, vendido o pedidos por día, dibujado con Views; "vendido" incluye fiado y pagos parciales); **Comprobantes por aprobar** (botón Revisar abre Clientes > Comprobantes); **Por vencer** (los 3 más urgentes y "Ver todos" → Inventario filtrado); lista de productos con stock bajo. |
| Solicitudes | `src/screens/SolicitudesAdminScreen.jsx` | Solicitudes de **todos** los clientes (nombre del cliente y número de solicitud), filtro por estado, avanzar estado, escribir el código que dicta el cliente, elegir forma de pago (Efectivo / Transferencia / Crédito / **Parcial** con monto pagado) y Entregar, Cancelar con confirmación. El admin **no ve** el código: lo valida el servidor. El menú muestra el número de Pendientes. |
| Inventario | `src/screens/InventarioScreen.jsx` | Búsqueda por nombre o código, filtros **Todos / Por vencer / Por reponer**, **crear, editar y eliminar** productos (foto, código de barras, **fecha de vencimiento**, **stock mínimo**, ubicación GPS, "Ver en mapa"), **escáner** de códigos con sugerencias de Open Food Facts y stock con − / +. Etiquetas "Vencido", "Vence hoy", "Vence en N días". **Contar stock**: conteo por sacudidas (`src/components/ConteoSacudidas.jsx`); la suscripción se cancela al volver a la lista. |
| Clientes | `src/screens/ClientesAdminScreen.jsx` | Chips **Clientes / Comprobantes**. Clientes: lista (nombre, teléfono, deuda, "Usa la app" o "Mostrador", "Sobre el límite"), búsqueda por nombre o teléfono y **Registrar cliente** (nombre y teléfono = cliente de mostrador). Al tocar un cliente se abre su **detalle en la misma pestaña** (`src/components/DetalleCliente.jsx`, botón "‹ Clientes" para volver): deuda, límite de crédito editable (vacío = valor por defecto), **Anotar cargo** y **Ajuste** con confirmación en pantalla, e historial. Comprobantes (`src/components/RevisionComprobantes.jsx`): filtro Por aprobar / Aprobados / Rechazados, cliente, monto, fecha y captura privada (un PDF se abre con **Abrir PDF** en el visor del sistema); **Aprobar** con confirmación y **Rechazar** con motivo obligatorio. El menú muestra el número de comprobantes Por aprobar. |
| Avisos | `src/screens/AvisosScreen.jsx` | Si los avisos están activos en este celular (**Activar avisos** / **Abrir ajustes**), qué avisos recibe el administrador (pedidos nuevos, comprobantes, productos por vencer) y los recibidos en la sesión; tocar uno lleva a su pantalla. Reemplaza a la pantalla de prueba del taller: no muestra el token. |

**Cliente**

| Pestaña | Archivo | Qué permite |
|---|---|---|
| Catálogo | `src/screens/CatalogoScreen.jsx` | Buscar, filtrar (Todos / Disponibles / Stock bajo, según el stock mínimo de cada producto) y **Agregar** al carrito. Agregar se deshabilita cuando lo que hay en el carrito iguala al stock. |
| Solicitud | `src/screens/CarritoScreen.jsx` | Productos del carrito con cantidad (− / +) y quitar, nota opcional, total y **Enviar solicitud**. Al editar muestra Guardar cambios / Cancelar edición. El menú muestra el total de unidades en el carrito. |
| Mi cuenta | `src/screens/MiCuentaScreen.jsx` | Deuda actual, límite de crédito, crédito disponible y si las solicitudes están **bloqueadas** (deuda > límite). **Subir comprobante**: captura de la galería o de la cámara (`expo-image-picker`), monto y nota opcional (multipart `POST /pagos`). Lista de comprobantes propios con estado (Por aprobar / Aprobado / Rechazado + motivo) e historial de movimientos (cargo / pago / ajuste con fecha, origen, descripción y monto con signo). |
| Mis solicitudes | `src/screens/SolicitudesLocales.jsx` | Solicitudes propias con estado, código de retiro, ítems y total; **Editar** solo mientras esté Pendiente; **Cancelar** (con confirmación) mientras esté Pendiente o En preparación. Subtítulo "N solicitudes en curso". |

Un cliente solo ve sus propias solicitudes: lo hace cumplir el servidor (y la app filtra además por `clienteId`). En **web** los datos también vienen del servidor; solo la sesión y el perfil viven en memoria.

Cada rol tiene como máximo cinco pestañas. Si hubiera más, `MenuInferior` usaría rótulos e íconos compactos (token `TIPO.menuCompacto` en `theme.js`) para entrar en un celular de ~360 dp.

La barra superior tiene, para los dos roles, el botón **Cuenta** (perfil local). No confundir con la pestaña **Mi cuenta** del cliente (deuda y pagos). Muestra:

| Sección | Archivo | Qué permite |
|---|---|---|
| Contraseña | `src/components/FormularioClave.jsx` | **Cambiar contraseña** (`POST /auth/clave`): actual, nueva (mismas reglas que el registro, distinta de la actual) y confirmación, Mostrar/Ocultar, errores por campo. El servidor cierra las sesiones de los otros dispositivos; esta sigue abierta. |
| Perfil | `src/components/FormularioPerfil.jsx` | Nombre, correo, teléfono, dirección, cédula y foto (cámara o galería). Se guarda en SQLite **solo en este dispositivo** (el backend no tiene perfiles), un registro por cuenta. En web no hay cámara: se elige un archivo y el perfil se pierde al recargar. |

### 2.3 Arquitectura y convenciones

- **Estado y acciones en los hooks de `src/estado/`**, unidos a las pantallas por los navegadores; `App.js` solo compone. Las pantallas reciben datos y funciones por props y no modifican datos directamente.
- **Diseño minimalista monocromático**: tokens en `src/theme.js` (colores, tipografía, radios, espaciado, `STOCK_BAJO = 3`). Ningún color literal fuera de `theme.js`.
- **Componentes compartidos** en `src/components/ui/`: `Boton`, `Tarjeta`, `Encabezado`, `Miniatura`, `Etiqueta`, `Chips`, `CampoTexto`, `EstadoVacio`, `Aviso`, `SelectorCantidad`, `Confirmacion` (pregunta en pantalla antes de guardar). Toda pantalla nueva se construye con ellos; no se duplican estilos.
- **Servidor** encapsulado en `src/services/`: `api.js` (fetch con token, tiempo máximo y errores en español), `sesion.js` (login/logout), `tienda.js` (productos, inventario, solicitudes, cuenta, clientes y comprobantes) y `mapeos.js` (objetos del servidor → forma de la app). Las pantallas no llaman al servidor.
- **Notificaciones** encapsuladas en `src/services/notificaciones.js` (en web no llaman APIs nativas).
- **Identificadores, textos de interfaz y comentarios en español** (neutro y profesional).
- **No usar `Alert.alert`** para errores: no funciona en web. Los errores se muestran como texto en pantalla.
- **No crear pantallas nuevas sin aprobación explícita del dueño del proyecto.** Proponer primero, indicando cuál y por qué.

Detalle técnico completo: `DOCUMENTACION.md`. Guía de notificaciones push: `docs/TALLER_NOTIFICACIONES.md`.

### 2.4 Reglas de negocio vigentes

**Solicitudes (ciclo de vida)**

```
Pendiente ──► En preparación ──► Lista para retirar ──► Entregada   (el stock NO vuelve)
    │                │                    │
    └────────────────┴────────────────────┴──► Cancelada            (el stock SÍ vuelve)
                                               Vencida              (el servidor la vence si pasa su plazo)
```

Las reglas las aplica el **servidor** en transacciones; la app valida antes solo para dar mensajes rápidos.

- Las solicitudes las crea **solo el cliente**, con uno o varios productos (carrito) y una nota opcional. Al enviar se **aparta el stock** de cada producto, todo o nada: si algún producto no alcanza, no se guarda nada y se muestra el error del servidor.
- No se puede pedir más que el stock disponible.
- Cada solicitud genera un **código de retiro de 4 dígitos** (lo genera el servidor). Solo el cliente dueño lo ve en Mis solicitudes; el administrador no lo recibe.
- **Entregar** exige escribir el código correcto y una forma de pago (`efectivo` por defecto, `transferencia`, `credito` o `parcial`). Con **Parcial** se escribe el monto pagado, que debe ser mayor que 0 y menor que el total (la app lo valida antes y muestra el error del servidor si lo rechaza); la diferencia queda como deuda. Solo se puede entregar desde "Lista para retirar".
- El administrador **avanza** Pendiente → En preparación → Lista para retirar, un paso por vez (no se puede saltar ni retroceder).
- **Cancelar** devuelve el stock y deja la solicitud visible como Cancelada. El **cliente** puede cancelar mientras esté Pendiente o En preparación; el **administrador**, en cualquier estado activo. Ambos confirman en pantalla. Entregada, Cancelada y Vencida son finales.
- **Editar** (cliente) solo mientras la solicitud está Pendiente. El servidor ajusta el stock por la diferencia.
- Ya **no existe "Eliminar"**: el servidor no borra solicitudes; se reemplazó por Cancelar.
- Al registrar una solicitud se dispara una **notificación local** "Solicitud registrada" (solo si el permiso ya fue concedido; nunca si la operación falla). Tocarla abre Mis solicitudes únicamente si quien está en sesión es cliente.
- **Push del servidor:** al iniciar sesión, crear cuenta o abrir la app con la sesión guardada (ambos roles), la app pide el permiso de notificaciones si todavía no se decidió, registra su ExpoPushToken en `POST /push-tokens` y lo da de baja al salir. Si el permiso se concede después desde Avisos, el token se registra en ese momento. El servidor avisa "Nuevo pedido" (admin) y "Tu pedido está listo" (cliente); tocarlos abre Solicitudes o Mis solicitudes.

**Cuenta, deuda y comprobantes (v2, ya en la app)**

- La deuda se calcula en el servidor sumando movimientos (sección 3.3). La app solo la muestra.
- Un cliente **no puede crear solicitudes** si su deuda **supera** su límite de crédito (deuda igual al límite todavía permite). El error `LIMITE_CREDITO_SUPERADO` se muestra en el carrito con la deuda y el límite, e invita a subir un comprobante en Mi cuenta.
- Subir un comprobante crea un pago **Por aprobar**; la deuda no cambia hasta que el administrador lo aprueba. Rechazar exige un motivo (mínimo 3 caracteres) y no cambia la deuda.
- El administrador anota **cargos** (monto > 0, descripción opcional) y **ajustes** (monto con signo ≠ 0, descripción obligatoria); ambos piden confirmación en pantalla. El límite de crédito vacío vuelve al valor por defecto de la tienda.
- Las capturas son **privadas**: la app las pide con el token (Android/iOS: `Image` con encabezado `Authorization`; web: `fetch` → URL `blob:`).
- Tras cada escritura se vuelve a leer del servidor; los datos v2 se cargan solo para el rol que los usa (cliente: `GET /cuenta` y `GET /pagos`; admin: `GET /clientes`, `GET /pagos` y el detalle abierto).
- Tocar un aviso push `pago_nuevo` abre Clientes > Comprobantes (admin); `pago_aprobado` / `pago_rechazado` abren Mi cuenta (cliente).

Sin conexión, las solicitudes nuevas esperan en una cola local con una clave única y se envían solas al volver la red; el servidor no las duplica (ver `DOCUMENTACION.md`, sección "Sin conexión").

**Base local SQLite** (`src/services/baseDatos.js`, base `mano_dura.db`): tablas `cache` (última copia del servidor), `cola` (solicitudes por enviar), `borradores` (carrito) y `perfiles` (`usuario_id` texto PK, `nombre`, `correo`, `telefono`, `direccion`, `cedula`, `imagen`, `actualizado_en`). Las tablas antiguas `productos`, `solicitudes` y `solicitud_items` de instalaciones previas no se borran, pero la app ya no las usa. La versión del esquema va en `PRAGMA user_version`. En web, `baseDatos.web.js` usa `localStorage` para las tres primeras y memoria para el perfil.

**Inventario**

- Stock entero ≥ 0. Precio > 0 (acepta coma o punto).
- **Stock bajo** = 1 hasta el **stock mínimo** del producto (`stockMinimo`, 0 a 100000); si no tiene (o la copia es anterior al campo), 1 a 3 unidades (`STOCK_BAJO`). Con mínimo 0 solo se avisa al agotarse. **Agotado** = 0.
- **Fecha de vencimiento** opcional (`fechaVencimiento`, `AAAA-MM-DD`; se acepta una fecha pasada). Los días se cuentan en el celular contra la fecha del calendario (no la hora UTC): negativo = "Vencido", 0 = "Vence hoy", 1 a 7 = "Vence mañana" / "Vence en N días" (ámbar), más = "Vence el DD/MM/AAAA". **Por vencer** = con stock y que vence en 7 días o menos (o ya venció), igual que el aviso diario del servidor (`DIAS_AVISO_VENCIMIENTO`).
- El conteo por sacudida reemplaza el stock del producto elegido por las unidades contadas.
- Sumar stock usa `POST /productos/:id/reposicion`, restar usa `POST /productos/:id/salida` (una sola operación, 409 si no alcanza) y el conteo usa `POST /productos/:id/conteo`.
- Los ids de producto son enteros en el servidor; la app los maneja como texto y los convierte al enviar.
- La foto del producto se sube con `POST /productos/:id/imagen` (multipart) después de crearlo; si falla, el producto queda creado sin foto y se avisa. Se muestra `imagenUrl` como URL absoluta.

### 2.5 Limitaciones conocidas

- Sin conexión se ve la última copia y se pueden armar solicitudes nuevas, que se envían al volver la red. Todo lo demás (editar, cancelar, comprobantes, administración) exige conexión.
- El plan gratuito de Render se duerme tras 15 minutos sin uso y tarda 30–60 s en despertar; la app lo explica ("Despertando el servidor…").
- La app no tiene recuperación de clave (sí permite cambiarla desde Cuenta conociendo la actual).
- El calendario del sistema para la fecha de vencimiento solo existe en Android; en web (e iOS) se escribe DD/MM/AAAA.
- El gráfico de Inicio no se guarda en la copia local: sin conexión ofrece Reintentar (o muestra lo último leído en la sesión).
- En **web** la sesión y el perfil viven en memoria: al recargar la página hay que entrar de nuevo. El backend Laravel acepta cualquier origen por CORS (`config/cors.php`).
- Cerrar sesión sin red deja la revocación pendiente: el token sigue válido en el servidor hasta que la app vuelve a tener conexión, o hasta que vence (7 días) si no se vuelve a abrir.
- Probar en un dispositivo el registro push y la sesión persistente requiere una development build o un APK, no Expo Go. Se comprobaron en un emulador Android 16 con servicios de Google; falta un celular físico.
- El cliente sube comprobantes solo como imagen (galería o cámara); un PDF no tiene vista previa: **Abrir PDF** lo descarga con la sesión y lo abre con el visor del sistema (Android: hace falta una app que lea PDF; web: otra pestaña).
- No se puede vincular a mano una cuenta con un cliente de mostrador: la vinculación la hace el servidor al registrarse con el mismo teléfono.
- No hay código QR.

---

## 3. Visión: versión 2 — dos roles y crédito ("fiado")

> Los **dos roles**, el ciclo de vida de la solicitud, el **backend compartido** y las pantallas de clientes de mostrador, deuda y comprobantes ya existen (secciones 2.2 y 2.4). Falta: QR de retiro, hora de retiro en el carrito y el resumen de lo cobrado en Inicio.

### 3.1 Problema de negocio

En las tiendas de barrio es habitual **vender fiado**: el cliente se lleva productos y paga después. Hoy eso se lleva en un cuaderno, sin historial confiable ni forma de que el cliente sepa cuánto debe. Mano Poderosa debe resolverlo.

### 3.2 Roles

| Rol | Quién es | Qué puede hacer |
|---|---|---|
| **Administrador** | Dueño o empleado de la tienda | Gestionar productos e inventario; ver y entregar reservas; **registrar clientes** (aunque no usen la app); **anotar deudas** manualmente; **ver la deuda** de cada cliente; **aprobar o rechazar comprobantes** de pago. |
| **Cliente** | Comprador de la tienda | Ver catálogo; **reservar** productos; ver **su** deuda y su historial; **subir un comprobante** (captura de transferencia u otro método de pago). |

Decisiones ya tomadas por el dueño:

- **El administrador NO crea reservas para luego confirmarlas.** Las reservas las hace el cliente desde su app. Si el administrador vende fiado en mostrador, lo registra como un **cargo directo** en la cuenta del cliente.
- El administrador puede **registrar un cliente** sin que ese cliente tenga cuenta en la app ("cliente de mostrador").
- Si el cliente usa la app, reserva y ve su deuda por sí mismo.
- **Solo retiro en el local; sin delivery** (al menos por ahora).
- Reservar **no exige pagar por adelantado**: el pago se registra al retirar.

### 3.2.1 Ciclo de vida de un pedido (reserva para retirar)

```
Cliente reserva
      │  (push al administrador: "Nuevo pedido")
      ▼
 Pendiente ──► En preparación ──► Listo para retirar ──► Entregada
      │               │                   │     (push al cliente:      (cliente dice su código
      │               │                   │      "Tu pedido está        o muestra su QR; se
      │               │                   │       listo")               registra el pago)
      └───────────────┴───────────────────┴──► Cancelada / Vencida (el stock vuelve)
```

| Estado | Quién lo cambia | Qué significa |
|---|---|---|
| **Pendiente** | Se crea cuando el cliente reserva | El stock queda apartado. Llega una **notificación push al administrador**. |
| **En preparación** | Administrador | Está armando el pedido. |
| **Listo para retirar** | Administrador | El pedido está armado. Llega una **notificación push al cliente**. |
| **Entregada** | Administrador, al validar el código o QR | El cliente retiró. Se registra cómo pagó (ver abajo). |
| **Cancelada** | Cliente (antes de que esté listo) o administrador | Se devuelve el stock. |
| **Vencida** | Sistema, si no retira a tiempo | Se devuelve el stock; no genera cargo. |

**Código de retiro:** cada reserva genera un **código corto (por ejemplo, 4 dígitos) y un QR** con el mismo valor. El cliente lo ve en su app; el administrador lo escanea o lo escribe para confirmar la entrega. Sin código válido no se entrega.

**Pago al retirar** (lo elige el administrador al entregar):

| Forma de pago | Efecto en la cuenta del cliente |
|---|---|
| Efectivo | Se registra cargo y pago por el mismo monto: la deuda no cambia. |
| Transferencia | Igual que efectivo; opcionalmente se adjunta la captura del comprobante. |
| Crédito (fiado) | Se registra solo el **cargo**: la deuda aumenta. El cliente paga después subiendo su comprobante (flujo 3.4). |
| Pago parcial | Cargo por el total y pago por lo entregado: la diferencia queda como deuda. |

### 3.3 Modelo de la deuda: libro de movimientos (no un número)

La deuda **nunca se guarda como un valor que se sobrescribe**. Se registra cada movimiento y la deuda se **calcula**:

```
deuda del cliente = Σ cargos − Σ pagos aprobados
```

| Fecha | Cliente | Tipo | Origen | Monto |
|---|---|---|---|---|
| 20/10 | Ana | Cargo | Reserva #12 entregada | +6.30 |
| 22/10 | Ana | Cargo | Anotado por el administrador | +4.00 |
| 24/10 | Ana | Pago | Comprobante aprobado | −10.30 |

Ventajas: historial y auditoría ("¿por qué debo esto?"), **pagos parciales** naturales, y nada se pierde por un error de edición. Las correcciones se hacen con un movimiento de ajuste, no borrando.

### 3.4 Flujos

| # | Actor | Acción | Resultado |
|---|---|---|---|
| 1 | Cliente | Reserva productos | Se descuenta stock; reserva **Pendiente**; se genera código y QR de retiro; push al administrador. |
| 1b | Administrador | Prepara el pedido | **En preparación** → **Listo para retirar**; push al cliente. |
| 2 | Administrador | Entrega validando código o QR | Reserva **Entregada**; se genera el **cargo** y, si pagó en el momento (efectivo o transferencia), el **pago** correspondiente (ver 3.2.1). |
| 3 | Cliente | Sube captura del comprobante | Se crea un pago **Por aprobar**; la deuda todavía no cambia. |
| 4 | Administrador | Aprueba el comprobante | El pago pasa a **Aprobado** y resta de la deuda. Push al cliente: "Tu pago fue aprobado". |
| 4b | Administrador | Rechaza el comprobante | El pago pasa a **Rechazado** con motivo. Push al cliente con el motivo. |
| 5 | Administrador | Registra un cliente de mostrador | Cliente con nombre y teléfono, sin cuenta en la app. |
| 6 | Administrador | Anota un cargo directo (venta fiada en mostrador) | Cargo en la cuenta del cliente, sin reserva. |
| 7 | Cliente de mostrador | Se descarga la app más adelante | Se **vincula por número de teléfono** a la cuenta creada por el administrador y ve su historial. |
| 8 | Sistema | Reserva no retirada a tiempo | La reserva **vence**, se libera el stock y no genera cargo. |

Estados de un pago: `Por aprobar → Aprobado | Rechazado`.

### 3.5 Reglas propuestas

- **Un comprobante no es un pago** hasta que el administrador lo aprueba (una captura se puede falsificar).
- **Pagos parciales permitidos**: la deuda queda en cero solo si se paga todo.
- **Límite de crédito por cliente**: si la deuda supera el límite, el cliente no puede hacer nuevas reservas hasta pagar.
- **Las reservas vencen** tras un plazo configurable y devuelven el stock.
- **Cada cliente ve solo su propia información.** Esto se hace cumplir en el servidor, no ocultando botones.

### 3.6 Decisiones pendientes (preguntar antes de implementar)

| Id | Pregunta | Recomendación actual |
|---|---|---|
| A | ¿La deuda se genera **al reservar** o **al entregar**? | **Resuelta (26/10/2026): al entregar.** El pago se registra al retirar en el local; solo queda deuda si el cliente se lleva el pedido sin pagar todo. Una reserva que vence o se cancela no genera cargo. |
| A2 | ¿Cuánto tiempo tiene el cliente para retirar antes de que venza? ¿Se puede extender? | Por definir. |
| A3 | ¿El cliente puede cancelar cuando el pedido ya está "En preparación"? | Recomendación: sí hasta "Listo para retirar"; después solo el administrador. |
| B | ¿Qué backend usar? | **Resuelta: backend propio en Laravel con PostgreSQL**, como exige la guía del proyecto final. Hubo una primera versión en Node.js + Express; se reemplazó por Laravel con el mismo contrato HTTP (diferencias en `docs/API.md` del backend). Publicación prevista: Render (API) y Neon (PostgreSQL). No se usan servicios ya armados como Supabase o Firebase para base de datos, autenticación ni almacenamiento; Firebase Cloud Messaging solo entrega las push de Expo en Android. |
| C | ¿Monto del límite de crédito y si es igual para todos? | Configurable por cliente, con un valor por defecto. |
| D | ¿Plazo de vencimiento de reservas? | Configurable (por ejemplo, 24 h). |
| E | ¿Métodos de pago aceptados además de transferencia? | Por definir. |
| F | ¿Puede haber más de un administrador o empleado? | Por definir. |

### 3.7 Implicaciones técnicas

La versión 2 **requiere backend**: cliente y administrador usan celulares distintos y deben ver los mismos datos. El backend es propio, no un servicio ya armado (decisión B); cada necesidad de esta tabla se implementa en el propio servidor. Mínimo necesario:

| Necesidad | Para qué |
|---|---|
| Autenticación con roles | Saber quién es administrador y quién cliente. |
| Base de datos compartida | Productos, reservas, clientes, movimientos, pagos. |
| Almacenamiento de archivos | Capturas de comprobantes (son datos personales: acceso restringido). |
| Reglas de seguridad en el servidor | Que un cliente solo lea y escriba lo suyo. |
| Push desde el servidor | Avisar aprobación o rechazo de pagos, pedido listo, recordatorio de deuda. Reutiliza la integración Expo + FCM existente; los tokens se guardan por usuario en el backend. |

Las claves privadas (cuenta de servicio de Firebase, claves de servidor) **nunca** van dentro de la app ni en el repositorio.

Entidades orientativas: `usuarios` (rol), `clientes` (nombre, teléfono, límite, usuario vinculado opcional), `productos`, `reservas` + `reserva_items`, `movimientos` (cargo / pago / ajuste, monto, origen), `pagos` (comprobante, estado, motivo de rechazo), `push_tokens`, `movimientos_stock`.

### 3.8 Pantallas de la versión 2 (aprobadas el 10/12/2026)

| Rol | Pantalla | Propósito | Estado |
|---|---|---|---|
| Cliente | Catálogo (reutiliza el actual) | Reservar con carrito y hora de retiro. | **Hecha** (sin hora de retiro). |
| Cliente | Mis reservas | Estado de sus reservas y código de retiro. | **Hecha** (Mis solicitudes; sin QR). |
| Cliente | Mi cuenta | Deuda actual, historial de movimientos, subir comprobante. | **Hecha** (`MiCuentaScreen`, pestaña "Mi cuenta"). |
| Cliente | Crear cuenta | Registro con vinculación por teléfono. | **Hecha** (modo dentro de `LoginScreen`). |
| Administrador | Clientes | Lista con deuda de cada uno, registrar cliente, anotar cargo. | **Hecha** (`ClientesAdminScreen`, chip Clientes). |
| Administrador | Detalle de cliente | Historial, límite de crédito, vincular cuenta. | **Hecha** dentro de la pestaña Clientes (`DetalleCliente`); vincular cuenta lo hace el servidor al registrarse. |
| Administrador | Comprobantes por aprobar | Ver captura, aprobar o rechazar con motivo. | **Hecha** (chip Comprobantes, `RevisionComprobantes`). |
| Administrador | Inicio / Resumen del día | Por entregar, cobrado, comprobantes pendientes, stock bajo. | **Hecha**: comprobantes pendientes, por vencer y gráfico de 7 días con lo vendido por día. Falta "cobrado" (lo vendido incluye fiado y pagos parciales). |

---

## 4. Otras mejoras identificadas (sin pantalla nueva salvo indicación)

| # | Mejora | Problema que resuelve | Prioridad |
|---|---|---|---|
| 1 | ~~Persistencia local~~ (hecho: SQLite con copia, cola y carrito) | Se perdía todo al cerrar | Crítica |
| 2 | Cliente, teléfono y hora de retiro en la reserva | No se sabe a quién entregar | Crítica |
| 3 | Varias unidades y productos por reserva (carrito) | Un pedido real tiene varios productos | Alta |
| 4 | ~~Vencimiento de reservas con aviso previo~~ (hecho: aviso `reserva_por_vencer` del servidor) | Stock retenido por clientes que no vienen | Alta |
| 5 | Notificación local de stock bajo | Reposición tardía | Alta |
| 6 | ~~Editar y eliminar productos~~ (hecho) | Errores de carga sin corrección | Alta |
| 7 | Historial de movimientos de stock | Sin trazabilidad ni control | Media |
| 8 | ~~Integrar Sensores como modo "Contar" dentro de Inventario~~ (hecho) | Pestaña técnica sin sentido para el usuario | Media |
| 9 | Código de retiro por reserva | Entregas al cliente equivocado | Media |
| 10 | Categorías de productos | Listas largas difíciles de recorrer | Media |
| 11 | ~~Escáner de código de barras~~ (hecho, con Open Food Facts) | Carga manual lenta y con errores | Alta |
| 12 | Detalle de producto (pantalla nueva) | Editar, historial, ubicación | Media |
| 13 | Íconos en menú (hecho) y botones (`@expo/vector-icons`) | Pestañas de solo texto difíciles de reconocer | Media |

Existe un lienzo de diseño con maquetas de varias de estas pantallas en el estilo actual de la app (privado; pedir el enlace al dueño del proyecto).

---

## 5. Plan por fases sugerido

1. **Backend + login con roles**, migrando productos, reservas e inventario actuales. **Hecho:** la app usa el backend Laravel (probado en local; publicación pendiente).
2. **Clientes y libro de movimientos** del lado del administrador (útil aunque ningún cliente use la app). **Hecho (10/12/2026).**
3. **App del cliente**: reservar y ver su deuda. **Hecho (10/12/2026).**
4. **Comprobantes y aprobación** con notificaciones push desde el servidor. **Hecho (10/12/2026)**; las push las envía el backend.
5. Mejoras de la sección 4 que no se hayan cubierto.

Cada fase se implementa y verifica antes de empezar la siguiente.

---

## 6. Instrucciones para la IA que trabaje en este proyecto

1. Lee este documento, `DOCUMENTACION.md` y `AGENTS.md` antes de proponer cambios.
2. Respeta las convenciones de la sección 2.3 (tokens, componentes compartidos, español, sin `Alert.alert`, solo npm).
3. **No agregues pantallas sin aprobación** del dueño; propón cuál y por qué.
4. Resuelve las **decisiones pendientes** (3.6) preguntando, no asumiendo.
5. Expo cambia entre versiones: consulta la documentación de la versión de `expo` indicada en `package.json` antes de usar cualquier API.
6. Cambios nativos (nuevas librerías nativas, `plugins` o `android` en `app.json`) requieren una nueva development build con EAS.
7. Nunca incluyas claves privadas, tokens completos ni archivos de credenciales en el código, la documentación o los commits.
8. Al cambiar la lógica de negocio, actualiza este documento.
