# Mano Dura — Lógica de negocio, estado actual y visión

> **Para cualquier persona o IA que abra este proyecto:** este documento es la fuente de verdad sobre **qué es la app, qué hace hoy, qué reglas de negocio sigue y hacia dónde queremos llevarla**. Léelo completo antes de proponer o escribir código. Las decisiones marcadas como **pendientes** NO están tomadas: pregunta al dueño del proyecto antes de asumirlas.
>
> Última actualización: 10 de diciembre de 2026 (perfil local, token de laboratorio, sensores y pruebas Jest).

---

## 1. Qué es Mano Dura

**Mano Dura** es una aplicación móvil híbrida (Android, iOS y web con el mismo código) para gestionar una **tienda pequeña de barrio**. Hoy tiene **dos roles** (administrador y cliente) que se usan en el mismo celular, con datos guardados en una base **SQLite local**:

- el **cliente** arma un carrito, envía una **solicitud** de pedido, la edita mientras está Pendiente y ve su estado y su código de retiro,
- el **administrador** ve las solicitudes de todos, las avanza por su ciclo de vida y entrega validando el código,
- el administrador gestiona el **inventario** (alta de productos con foto y ubicación del depósito, reposición de stock, conteo por sacudidas),
- ambos reciben **notificaciones** locales (y push de prueba).

**Modelo de negocio: solicitar y retirar en el local ("pick-up").** Mano Dura **no es una app de delivery** y no lo será por ahora. El cliente envía una solicitud para que la tienda **le tenga el pedido listo**; luego va al local, dice su **código** de retiro, recibe el pedido y paga ahí (efectivo o transferencia) o queda debiendo (crédito, solo en la visión v2). No hay envíos, direcciones de entrega ni repartidores.

Nació como proyecto académico (materia de aplicaciones híbridas: prácticas de cámara, GPS, sensores y notificaciones push), pero la intención es convertirla en una herramienta **útil de verdad** para el negocio.

---

## 2. Estado actual (versión 1)

### 2.1 Stack

| Pieza | Detalle |
|---|---|
| Framework | React Native + **Expo SDK 57** (JavaScript, sin TypeScript) |
| Navegación | Manual por estado (`pantallaActual` en `App.js`) + `MenuInferior`. No usa Expo Router todavía. |
| Estado | `App.js` ("levantar el estado") mantiene en memoria lo que se muestra, pero **la fuente de verdad es SQLite local** (`mano_dura.db`): productos, solicitudes e ítems persisten al cerrar la app. Tras cada operación `App.js` recarga desde la base (`recargar`). |
| Módulos nativos | `expo-image-picker`, `expo-location`, `expo-sensors`, `expo-notifications`, `expo-device`, `expo-constants`, `expo-dev-client`, `expo-sqlite` (base local; el indicador de sincronización es solo una bandera, no hay servidor), `expo-secure-store` (token de laboratorio), `@expo/vector-icons` (íconos del menú) |
| Pruebas | Jest + `jest-expo`. Comando: `npm test` (`jest --runInBand`). |
| Build | EAS Build, perfil `development` (APK de distribución interna). Push vía Expo Push Service + Firebase Cloud Messaging (FCM V1). |
| Gestor de paquetes | **Solo npm** (`package-lock.json`). Instalar siempre con `npx expo install <paquete>`. |
| Paquete Android | `com.manodura.tienda` |

### 2.2 Roles, cuentas de prueba y pantallas

No hay servidor ni autenticación real: el login compara contra `src/data/usuarios.js`. Todas las cuentas usan la clave `123456`.

| Cuenta | Correo | Rol |
|---|---|---|
| Administrador | `admin@mitienda.com` | admin |
| Ana | `ana@mitienda.com` | cliente |
| Luis | `luis@mitienda.com` | cliente |

La pantalla de login incluye un bloque **"Acceso rápido (solo pruebas)"** con tres botones (Admin, Ana, Luis) que **solo rellenan** los campos; hay que presionar Ingresar. Es temporal: está marcado con `// TODO(remove): acceso rápido solo pruebas` en `LoginScreen.jsx` y **debe borrarse antes de entregar o publicar**.

El menú inferior depende del rol (`MenuInferior` es genérico: recibe `opciones`, `actual`, `onCambiar`; los íconos son Ionicons de `@expo/vector-icons`).

**Administrador**

| Pestaña | Archivo | Qué permite |
|---|---|---|
| Inicio | `src/screens/InicioScreen.jsx` | Contadores: En preparación, Lista para retirar y Entregadas hoy; lista de productos con stock bajo. |
| Solicitudes | `src/screens/SolicitudesAdminScreen.jsx` | Solicitudes de **todos** los clientes, filtro por estado, avanzar estado, validar código y Entregar, Cancelar con confirmación. El menú muestra el número de Pendientes. |
| Inventario | `src/screens/InventarioScreen.jsx` | Chips **Lista / Contar / Sensores**. Lista: alta de producto (foto, ubicación GPS, "Ver en mapa") y stock con − / +. Contar: conteo por sacudidas (`src/components/ConteoSacudidas.jsx`). Sensores: lectura cruda de GPS y acelerómetro (`src/components/LecturaSensores.jsx`); la suscripción se cancela al salir del chip. |
| Avisos | `src/screens/NotificacionesPush.jsx` | Permisos, ExpoPushToken (oculto por defecto), notificación local de prueba, último aviso recibido/tocado. |
| API | `src/screens/PublicacionesAPI.jsx` | Consulta una API pública de práctica con estados de carga, éxito y error (Práctica 3.3). |

**Cliente**

| Pestaña | Archivo | Qué permite |
|---|---|---|
| Catálogo | `src/screens/CatalogoScreen.jsx` | Buscar, filtrar (Todos / Disponibles / Stock bajo) y **Agregar** al carrito. Agregar se deshabilita cuando lo que hay en el carrito iguala al stock. |
| Solicitud | `src/screens/CarritoScreen.jsx` | Productos del carrito con cantidad (− / +) y quitar, nota opcional, total y **Enviar solicitud**. Al editar muestra Guardar cambios / Cancelar edición. El menú muestra el total de unidades en el carrito. |
| Mis solicitudes | `src/screens/SolicitudesLocales.jsx` | Solicitudes propias con estado, código de retiro, ítems y total; **Editar** y **Eliminar** solo mientras estén Pendientes. Subtítulo "Sincronización pendiente: N". |

Un cliente solo ve sus propias solicitudes (se filtra por `cliente = id del usuario`). En **web** los datos viven en memoria (`baseDatos.web.js`) y la barra superior muestra la etiqueta "Web: no se guarda".

La barra superior tiene, para los dos roles, el botón **Cuenta**. No agrega una sexta pestaña al menú (el administrador ya tiene cinco). Dentro hay chips **Perfil | Token**:

| Sección | Archivo | Qué permite |
|---|---|---|
| Perfil | `src/components/FormularioPerfil.jsx` | Nombre, correo, teléfono, dirección, cédula y foto (cámara o galería). Se guarda en SQLite, un registro por cuenta. En web no hay cámara: se elige un archivo y el perfil se pierde al recargar. |
| Token | `src/screens/AutenticacionToken.jsx` | Práctica aparte del login de la tienda. Entra a DummyJSON (`/auth/login`), guarda el Bearer token, consulta `/auth/me`, prueba un token inválido (401/403) y borra solo esa sesión de laboratorio. |

### 2.3 Arquitectura y convenciones

- **Lógica de negocio en `App.js`**; las pantallas reciben datos y funciones por props y no modifican datos directamente.
- **Diseño minimalista monocromático**: tokens en `src/theme.js` (colores, tipografía, radios, espaciado, `STOCK_BAJO = 3`). Ningún color literal fuera de `theme.js`.
- **Componentes compartidos** en `src/components/ui/`: `Boton`, `Tarjeta`, `Encabezado`, `Miniatura`, `Etiqueta`, `Chips`, `CampoTexto`, `EstadoVacio`. Toda pantalla nueva se construye con ellos; no se duplican estilos.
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
```

- Las solicitudes las crea **solo el cliente**, con uno o varios productos (carrito) y una nota opcional. Al enviar se **descuenta el stock** de cada producto (apartado), todo en una sola transacción: si algún producto no alcanza, no se guarda nada y se muestra el error.
- No se puede pedir más que el stock disponible.
- Cada solicitud genera un **código de retiro de 4 dígitos**, único entre las solicitudes activas (índice único parcial). El cliente lo ve en Mis solicitudes.
- **Entregar** exige escribir el código correcto; con un código incorrecto no se entrega y se muestra el error. Solo se puede entregar desde "Lista para retirar".
- El administrador **avanza** Pendiente → En preparación → Lista para retirar, un paso por vez (no se puede saltar ni retroceder).
- **Cancelar** (administrador, con confirmación en pantalla) devuelve el stock. Entregada y Cancelada son estados finales: no admiten más cambios.
- **Editar** (cliente) solo mientras la solicitud está Pendiente. Se ajusta el stock por la diferencia entre lo anterior y lo nuevo; la actualización se condiciona a que siga Pendiente, así una edición no pisa un cambio del administrador.
- **Eliminar vs. cancelar:** **Eliminar** es del cliente, solo sobre una solicitud Pendiente, borra el registro y devuelve el stock (equivale a "nunca existió"). **Cancelar** es del administrador, deja la solicitud visible como Cancelada y devuelve el stock.
- Al registrar una solicitud se dispara una **notificación local** "Solicitud registrada" (solo si el permiso ya fue concedido; nunca si la operación falla). Tocarla abre Mis solicitudes únicamente si quien está en sesión es cliente.

**Bandera de sincronización:** cada solicitud tiene `sincronizado` (0 = pendiente, 1 = sincronizada). Hoy **no existe servidor**, así que todas quedan en 0 y Mis solicitudes muestra "Sincronización pendiente: N" (N = solicitudes locales sin sincronizar, igual a las visibles). Es la base para la v2.

**Tablas de SQLite** (`src/services/baseDatos.js`, base `mano_dura.db`; se crean una vez, controladas con `PRAGMA user_version`, y se siembran los 5 productos iniciales una sola vez):

| Tabla | Columnas principales |
|---|---|
| `productos` | `id` (texto, PK), `nombre`, `precio`, `stock` (`CHECK stock >= 0`), `imagen`, `latitud`, `longitud`, `precision`, `sincronizado` |
| `solicitudes` | `id` (autoincremental), `cliente`, `estado`, `codigo`, `nota`, `sincronizado` (default 0), `creada_en`, `actualizada_en` |
| `solicitud_items` | `id`, `solicitud_id` (FK con `ON DELETE CASCADE`), `producto_id`, `nombre`, `precio`, `cantidad` (`CHECK cantidad > 0`) |
| `perfiles` | `usuario_id` (texto, PK), `nombre`, `correo`, `telefono`, `direccion`, `cedula`, `imagen`, `actualizado_en` |

`PRAGMA user_version` vale **2**. Una base nueva se crea ya en la versión 2. Una base que estaba en la versión 1 solo recibe `CREATE TABLE IF NOT EXISTS perfiles`; no se borran `productos`, `solicitudes` ni `solicitud_items`. En web, `baseDatos.web.js` guarda el mismo perfil en memoria.

Índice único `idx_codigo_activo` sobre `solicitudes(codigo)` para las solicitudes que no están Entregadas ni Canceladas. El nombre y el precio del producto se copian a `solicitud_items` para conservar lo que se pidió.

**Inventario**

- Stock entero ≥ 0. Precio > 0 (acepta coma o punto).
- **Stock bajo** = 1 a 3 unidades (`STOCK_BAJO`); **agotado** = 0.
- El conteo por sacudida reemplaza el stock del producto elegido por las unidades contadas.
- El stock se guarda en SQLite y sobrevive al cierre de la app.

### 2.5 Limitaciones conocidas

- Sin backend: un solo dispositivo; "sincronización pendiente" es solo un contador local.
- Cuentas de prueba fijas en el código (`src/data/usuarios.js`), sin registro ni recuperación de clave; el "Acceso rápido" debe eliminarse antes de entregar.
- En **web** no hay persistencia (todo en memoria) y los datos se pierden al recargar la página. El token de laboratorio tampoco usa SecureStore: queda en memoria.
- `expo-secure-store` es un módulo nativo nuevo. La APK de desarrollo anterior no lo incluye: hay que generar otra con `eas build --profile development` antes de probar el token en un celular.
- Las notificaciones push por cambio de estado todavía no existen (solo la local de "Solicitud registrada").
- No se pueden editar ni eliminar productos.
- No hay historial de movimientos de stock ni deuda/crédito (ver visión v2).
- No hay vencimiento de solicitudes ni código QR.

---

## 3. Visión: versión 2 — dos roles y crédito ("fiado")

> Los **dos roles** y el ciclo de vida de la solicitud (secciones 2.2 y 2.4) ya existen en local. Lo que falta de la v2 es el backend compartido, los clientes de mostrador y la deuda.

### 3.1 Problema de negocio

En las tiendas de barrio es habitual **vender fiado**: el cliente se lleva productos y paga después. Hoy eso se lleva en un cuaderno, sin historial confiable ni forma de que el cliente sepa cuánto debe. Mano Dura debe resolverlo.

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
| B | ¿Qué backend usar? | **Resuelta (09/11/2026): backend propio con PostgreSQL en Neon**, exigido por el docente. No se usan servicios ya armados como Supabase o Firebase para base de datos, autenticación ni almacenamiento. Firebase Cloud Messaging (FCM) se mantiene solo como canal de entrega de las push de Expo en Android (confirmar con el docente). Servidor recomendado: **Node.js + Express**, igual que el repositorio del grupo (`SparkRGT/Mano-Poderosa`). Este backend se desarrolla aparte, con una base de datos propia, y se integra después con el del grupo. |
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

### 3.8 Pantallas que se proponen (requieren aprobación)

| Rol | Pantalla | Propósito |
|---|---|---|
| Cliente | Catálogo (reutiliza el actual) | Reservar con carrito y hora de retiro. |
| Cliente | Mis reservas | Estado de sus reservas y código de retiro. |
| Cliente | Mi cuenta | Deuda actual, historial de movimientos, subir comprobante. |
| Administrador | Clientes | Lista con deuda de cada uno, registrar cliente, anotar cargo. |
| Administrador | Detalle de cliente | Historial, límite de crédito, vincular cuenta. |
| Administrador | Comprobantes por aprobar | Ver captura, aprobar o rechazar con motivo. |
| Administrador | Inicio / Resumen del día | Por entregar, cobrado, comprobantes pendientes, stock bajo. |

---

## 4. Otras mejoras identificadas (sin pantalla nueva salvo indicación)

| # | Mejora | Problema que resuelve | Prioridad |
|---|---|---|---|
| 1 | Persistencia local (AsyncStorage) como paso previo al backend | Hoy se pierde todo al cerrar | Crítica |
| 2 | Cliente, teléfono y hora de retiro en la reserva | No se sabe a quién entregar | Crítica |
| 3 | Varias unidades y productos por reserva (carrito) | Un pedido real tiene varios productos | Alta |
| 4 | Vencimiento de reservas con aviso previo | Stock retenido por clientes que no vienen | Alta |
| 5 | Notificación local de stock bajo | Reposición tardía | Alta |
| 6 | Editar y eliminar productos | Errores de carga sin corrección | Alta |
| 7 | Historial de movimientos de stock | Sin trazabilidad ni control | Media |
| 8 | ~~Integrar Sensores como modo "Contar" dentro de Inventario~~ (hecho) | Pestaña técnica sin sentido para el usuario | Media |
| 9 | Código de retiro por reserva | Entregas al cliente equivocado | Media |
| 10 | Categorías de productos | Listas largas difíciles de recorrer | Media |
| 11 | Escáner de código de barras | Carga manual lenta y con errores | Alta |
| 12 | Detalle de producto (pantalla nueva) | Editar, historial, ubicación | Media |
| 13 | Íconos en menú (hecho) y botones (`@expo/vector-icons`) | Pestañas de solo texto difíciles de reconocer | Media |

Existe un lienzo de diseño con maquetas de varias de estas pantallas en el estilo actual de la app (privado; pedir el enlace al dueño del proyecto).

---

## 5. Plan por fases sugerido

1. **Backend + login con roles**, migrando productos, reservas e inventario actuales.
2. **Clientes y libro de movimientos** del lado del administrador (útil aunque ningún cliente use la app).
3. **App del cliente**: reservar y ver su deuda.
4. **Comprobantes y aprobación** con notificaciones push desde el servidor.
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
