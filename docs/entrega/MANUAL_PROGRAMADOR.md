# Manual del programador — Mano Poderosa

Guía técnica para entender, modificar y mantener la app y el backend. Condensa `DOCUMENTACION.md`, `docs/LOGICA_DE_NEGOCIO.md`, `AGENTS.md` y el README y `docs/API.md` del backend; cuando haga falta más detalle, esos archivos son la referencia.

## 1. Arquitectura general

El sistema tiene tres capas: la app móvil híbrida (React Native con Expo), una API REST propia (Laravel) y PostgreSQL. Las notificaciones push salen del backend hacia Expo Push Service, que las entrega por Firebase Cloud Messaging. La app consulta además Open Food Facts para sugerir productos por código de barras.

<figure><img src="informe/arquitectura.svg" alt="Arquitectura de Mano Poderosa" width="640"></figure>
<p class="leyenda">Arquitectura: de la pantalla a PostgreSQL</p>

Principios:

- **El servidor es la fuente de verdad.** La app guarda una copia para mostrar sin conexión, pero toda regla de negocio (stock, deuda, estados, permisos) la decide el backend dentro de transacciones.
- **Las reglas críticas también viven en la base:** `CHECK (stock >= 0)`, precios positivos, índices únicos (código de barras activo, código de retiro activo, clave de idempotencia por cliente) y un disparador que impide modificar el libro de movimientos.
- **Capas delgadas y con una responsabilidad:** pantallas que solo muestran, hooks que guardan el estado, servicios que hablan con el exterior; en el backend, controladores delgados y servicios con las reglas.

## 2. Estructura de carpetas

### 2.1 App (repositorio `Mano-Dura`)

```
App.js                  Decide entre carga, login y tienda abierta
app.json / app.config.js  Configuración de Expo; app.config.js agrega Firebase y http según el perfil
eas.json                Perfiles de compilación (development, preview, demo, production)
src/
  navegacion/           TiendaAbierta, NavegadorAdmin, NavegadorCliente, MarcoPrincipal,
                        useHistorial, useBotonAtras, useToqueDeAviso, useConfirmarSalida
  estado/               Hooks con el estado y las acciones de cada tema
  screens/              Pantallas (reciben datos y funciones por props)
  components/           Piezas de pantalla (FilaCatalogo, FormularioProducto, EscanerCodigo…)
    ui/                 Componentes básicos (Boton, CampoTexto, Tarjeta, Chips, Confirmacion…)
  services/             api, sesion, tienda, mapeos, baseDatos, sincronizacion, notificaciones,
                        openFoodFacts, ubicacion, archivos, conexion, errores
  utils/                Reglas puras sin interfaz (stock, codigoBarras, cuenta, vencimiento…)
  pruebas/              Pruebas de flujos completos, sin conexión y de rendimiento
  theme.js              Tokens de color, tipografía, espacios y tamaños
scripts/                Capturas, informe y documentos PDF, datos de la entrega, push de prueba
docs/                   Lógica de negocio, entrega (informe, manuales, evidencias, capturas)
```

### 2.2 Backend (repositorio `mano-poderosa-api`)

```
routes/api.php          Rutas /api/v1 con sus middleware
routes/salud.php        GET /salud (fuera del prefijo)
routes/console.php      Tareas programadas
bootstrap/app.php       Middleware globales, formato único de errores, proxies
app/Http/Controllers/Api  Un controlador por recurso (Auth, Producto, Reserva, Cliente, Pago…)
app/Http/Requests       Form Requests: validación de cada entrada
app/Http/Resources      Forma JSON de cada respuesta
app/Http/Middleware     ExigirRol (rol:admin, rol:cliente), ValidarCuerpoJson, RechazarNulos
app/Services            Reglas de negocio y transacciones (Reservas, Stock, Cuentas, Pagos, Avisos…)
app/Models              Modelos Eloquent
app/Support             Dinero, Fecha, Telefono, TokenExpo, ReglasReserva, ErrorBaseDatos
app/Console/Commands    VencerReservas, AvisarProductosPorVencer
config/manodura.php     Parámetros del negocio leídos de variables de entorno
database/migrations     Esquema; database/seeders: DatabaseSeeder y DemoSeeder
docker/, Dockerfile, render.yaml  Imagen de producción y Blueprint de Render
docs/API.md, docs/postman/  Contrato de la API y colección de Postman
tests/                  PHPUnit contra PostgreSQL real
```

## 3. Módulos, componentes y capas

### 3.1 App

| Capa | Responsabilidad | Ejemplos |
|---|---|---|
| Pantallas (`src/screens`) | Mostrar datos y capturar acciones; no llaman al servidor | `CatalogoScreen`, `InventarioScreen`, `SolicitudesAdminScreen` |
| Navegación (`src/navegacion`) | Unir hooks y pantallas por rol; historial y botón Atrás | `NavegadorCliente`, `NavegadorAdmin`, `useHistorial` |
| Estado (`src/estado`) | Estado en memoria y acciones de cada tema | `useSesion`, `useDatosTienda`, `useEscritura`, `useCola`, `useCarrito` |
| Servicios (`src/services`) | Todo lo que sale de la app: API, SQLite, SecureStore, notificaciones, APIs externas | `api.js`, `tienda.js`, `baseDatos.js`, `sincronizacion.js` |
| Utilidades (`src/utils`) | Reglas puras, fáciles de probar | `codigoBarras.js` (dígito verificador), `vencimiento.js`, `stock.js` |
| Interfaz base (`src/components/ui`, `theme.js`) | Componentes y tokens compartidos | `Boton`, `CampoTexto`, `Confirmacion`, `ZonaSegura` |

### 3.2 Backend

Cada petición recorre: **ruta → middleware (`auth:sanctum`, `rol:…`, `throttle:auth`) → Form Request → controlador → servicio (transacción) → modelos → PostgreSQL**, y responde con un Resource. Los errores de negocio se lanzan como `ErrorApp` con un código (`STOCK_INSUFICIENTE`, `CODIGO_INCORRECTO`, `LIMITE_CREDITO_SUPERADO`…) y `bootstrap/app.php` los convierte siempre al formato `{ "error": { "codigo", "mensaje", "detalles" } }`. La validación falla con 400 `VALIDACION` y el detalle por campo.

## 4. Flujo de datos y gestión de estado

### 4.1 Hooks por tema, props hacia abajo

No se usa Redux ni Context: entre el navegador y cada pantalla hay un solo nivel, así que pasar props es directo. Al cambiar de cuenta, `TiendaAbierta` se monta con otra `key` y React descarta todo el estado anterior.

| Hook | Qué hace |
|---|---|
| `useSesion` | Restaurar, entrar, salir y sesión vencida |
| `useDatosTienda` | Lee productos, solicitudes y, según el rol, cuenta, clientes y comprobantes. Muestra la copia local en el acto y pide la nueva a la vez; las recargas se numeran y una respuesta vieja no pisa a una nueva |
| `useEscritura` | Camino de toda escritura: bloquear, llamar, avisar y recargar. Distingue "no se guardó" de "se guardó, pero no se pudo actualizar la lista" |
| `useCola`, `useCarrito` | Pedidos por enviar y pedido en armado, en SQLite por cuenta |
| `useInventario`, `useSolicitudesAdmin`, `useCuentaClientes`, `useDetalleCliente` | Acciones del administrador; los cambios de stock van en fila |
| `useEstadisticas`, `useHoy`, `useCambiarClave`, `useAbrirPdf`, `useUbicacion`, `usePermisoCamara` | Gráfico de 7 días, fecha que cambia a medianoche, contraseña, PDF, GPS, cámara |

### 4.2 Datos en el celular

| Dónde | Qué guarda |
|---|---|
| SecureStore (`expo-secure-store`) | El token de sesión y las revocaciones pendientes. Nunca en SQLite ni en `localStorage` |
| SQLite (`src/services/baseDatos.js`, base `mano_dura.db`) | `cache` (última respuesta correcta, con fecha), `cola` (pedidos por enviar con su clave de idempotencia y estado), `borradores` (carrito) y `perfiles` (perfil local). Todo separado por cuenta; versión del esquema en `PRAGMA user_version` |
| Web (`baseDatos.web.js`) | La misma interfaz sobre `localStorage` y memoria |

### 4.3 Cola sin conexión (`src/services/sincronizacion.js`)

1. Todo pedido, también con conexión, se guarda primero en `cola` con un UUID (`expo-crypto`) y después se envía.
2. Se envía de a uno, del más antiguo al más nuevo; un turno a nivel de módulo evita dos envíos a la vez.
3. Antes de cada intento se marca "incierta": si la app se cierra ahí, se sabe que la tienda pudo haberlo recibido.
4. 201 o 200 lo saca de la cola; un 4xx lo deja "No aceptada" con el motivo; sin red, 5xx, 429 o 401 lo dejan pendiente y se reintenta a los 5 s, 10 s, 20 s… hasta 5 minutos, y también al volver la red o la app.

### 4.4 Cliente HTTP (`src/services/api.js`)

Agrega el prefijo `/api/v1` y el `Authorization: Bearer`, espera como máximo 70 s (el servidor gratuito tarda en despertar), valida que la respuesta sea JSON de la tienda (`RESPUESTA_INVALIDA` si no) y convierte cada error en un `ErrorNegocio` con código; `errores.js` lo traduce a un texto en español. Un 401 cierra la sesión solo si el token usado es el actual.

## 5. Servicios y endpoints consumidos

Base: `https://mano-dura-api-laravel.onrender.com/api/v1` (salvo `/salud`). Tabla verificada contra `routes/api.php` y `routes/salud.php` de la rama `main` del backend: 39 rutas bajo `/api/v1` más `/salud`. En la app, `src/services/sesion.js` usa las de `auth`; `tienda.js`, las demás.

<!--d:tabla.endpoints-->
| N.º | Método | Ruta (`/api/v1`, salvo `/salud`) | Rol | Propósito |
|---|---|---|---|---|
| 1 | GET | `/salud` | Público | Estado del servicio y de la base |
| 2 | POST | `/auth/registro` | Público | Crear cuenta de cliente (vincula por teléfono) |
| 3 | POST | `/auth/login` | Público | Iniciar sesión y recibir el token |
| 4 | POST | `/auth/logout` | Autenticado | Revocar el token actual y el registro push |
| 5 | GET | `/auth/yo` | Autenticado | Usuario de la sesión |
| 6 | POST | `/auth/clave` | Autenticado | Cambiar la contraseña y cerrar las demás sesiones |
| 7 | GET | `/productos` | Autenticado | Catálogo (activos; admin puede ver todos) |
| 8 | GET | `/productos/{id}` | Autenticado | Detalle de un producto |
| 9 | POST | `/productos` | Admin | Crear producto |
| 10 | PATCH | `/productos/{id}` | Admin | Editar o reactivar producto |
| 11 | DELETE | `/productos/{id}` | Admin | Baja lógica |
| 12 | POST | `/productos/{id}/reposicion` | Admin | Sumar stock |
| 13 | POST | `/productos/{id}/salida` | Admin | Restar stock en una sola operación |
| 14 | POST | `/productos/{id}/conteo` | Admin | Fijar el stock contado |
| 15 | POST | `/productos/{id}/imagen` | Admin | Subir la foto |
| 16 | GET | `/productos/{id}/movimientos-stock` | Admin | Historial de stock |
| 17 | GET | `/reservas` | Autenticado | Solicitudes (cliente: las suyas) |
| 18 | GET | `/reservas/{id}` | Dueño o admin | Detalle de una solicitud |
| 19 | POST | `/reservas` | Cliente | Crear solicitud (idempotente) |
| 20 | PUT | `/reservas/{id}` | Cliente dueño | Editar solicitud Pendiente |
| 21 | POST | `/reservas/{id}/avanzar` | Admin | Pasar al estado siguiente |
| 22 | POST | `/reservas/{id}/cancelar` | Dueño o admin | Cancelar y devolver stock |
| 23 | POST | `/reservas/{id}/entregar` | Admin | Entregar con código y forma de pago |
| 24 | GET | `/estadisticas` | Admin | Pedidos y lo vendido en los últimos 7 días |
| 25 | GET | `/cuenta` | Cliente | Deuda, límite y movimientos propios |
| 26 | GET | `/clientes` | Admin | Clientes con su deuda |
| 27 | POST | `/clientes` | Admin | Registrar cliente de mostrador |
| 28 | GET | `/clientes/{id}` | Admin | Detalle e historial de un cliente |
| 29 | PATCH | `/clientes/{id}/limite-credito` | Admin | Cambiar el límite de crédito |
| 30 | POST | `/clientes/{id}/cargos` | Admin | Anotar venta fiada |
| 31 | POST | `/clientes/{id}/ajustes` | Admin | Corregir la deuda con signo |
| 32 | POST | `/pagos` | Cliente | Subir comprobante de pago |
| 33 | GET | `/pagos` | Autenticado | Comprobantes (cliente: los suyos) |
| 34 | GET | `/pagos/{id}` | Dueño o admin | Detalle de un comprobante |
| 35 | POST | `/pagos/{id}/aprobar` | Admin | Aprobar: baja la deuda |
| 36 | POST | `/pagos/{id}/rechazar` | Admin | Rechazar con motivo |
| 37 | POST | `/archivos` | Autenticado | Subir archivo privado |
| 38 | GET | `/archivos/{id}` | Según visibilidad | Descargar imagen o PDF |
| 39 | POST | `/push-tokens` | Autenticado | Registrar el celular para avisos |
| 40 | DELETE | `/push-tokens` | Autenticado | Dar de baja el celular |
<!--/d-->

Servicios externos que consume la app: **Open Food Facts** (`GET https://world.openfoodfacts.org/api/v3/product/{código}.json`, sin token de la tienda, 8 s máximo, 10 consultas por minuto) y, a través del backend, **Expo Push Service** (`https://exp.host/--/api/v2/push/send`).

## 6. Modelo de datos

<figure><img src="informe/er.svg" alt="Modelo entidad-relación" width="640"></figure>
<p class="leyenda">Modelo entidad-relación, a partir de las migraciones de Laravel</p>

| Tabla | Contenido y reglas principales |
|---|---|
| `usuarios` | Cuentas con rol `admin` o `cliente` (CHECK) y clave en bcrypt |
| `clientes` | Clientes con o sin cuenta (mostrador), teléfono único y límite de crédito opcional |
| `archivos` | Fotos y comprobantes en la base (`bytea`), hasta 5 MB, públicos o privados |
| `productos` | Precio > 0, stock ≥ 0, ubicación, baja lógica (`activo`), código de barras único entre activos, fecha de vencimiento y stock mínimo |
| `movimientos_stock` | Cada cambio de stock con su motivo |
| `reservas` | Solicitudes: estado, código de 4 dígitos único entre activas, vencimiento, forma de pago, clave de idempotencia única por cliente y marca del aviso de vencimiento |
| `reserva_items` | Productos de cada solicitud, con nombre y precio copiados |
| `pagos` | Comprobantes por aprobar, aprobados o rechazados (con motivo) |
| `movimientos` | Libro de la deuda: cargo, pago o ajuste. Un disparador impide modificar o borrar filas |
| `push_tokens` | Celulares registrados para avisos |
| `avisos_diarios` | Qué aviso diario ya salió, para no repetirlo |
| `personal_access_tokens`, `cache` | Tokens de Sanctum (hash SHA-256); límite de intentos y bloqueo de tareas |

## 7. Autenticación y seguridad

- **Tokens opacos de Sanctum:** `POST /auth/login` devuelve un texto opaco (no es un JWT); el servidor guarda solo su hash SHA-256 en `personal_access_tokens`. Vence a los 7 días y `sanctum:prune-expired` borra los vencidos a diario. La app lo guarda en SecureStore y lo envía como `Bearer`.
- **Roles:** middleware `ExigirRol` (`rol:admin`, `rol:cliente`). Ocultar botones no es seguridad: la API responde 403 a un rol incorrecto y 404 cuando un cliente pide un recurso ajeno, para no revelar que existe. El administrador no recibe el código de retiro (`ReservaResource`).
- **Contraseñas:** bcrypt (`BCRYPT_ROUNDS`, mínimo 10). Con un correo inexistente se compara contra un hash ficticio del mismo costo, para que el tiempo no revele qué cuentas existen.
- **Límite de intentos (`throttle:auth`):** login, registro y cambio de clave; 10 rechazos por correo e IP y 300 intentos por IP cada 15 minutos; responde 429 `DEMASIADOS_INTENTOS`.
- **Entrada:** Form Request en cada ruta, JSON de hasta 100 KB (`ValidarCuerpoJson`), rechazo del carácter nulo (`RechazarNulos`), archivos de hasta 5 MB de tipo JPEG, PNG, WebP o PDF con **firma verificada** (primeros bytes del contenido, en `ArchivosServicio::firmaValida`), no solo el tipo que declara el cliente.
- **Revocación:** `POST /auth/logout` borra el token y da de baja el token push del celular. `POST /auth/clave` exige la clave actual, cierra las demás sesiones y borra los tokens push de los otros dispositivos.
- **Cierre de sesión sin red:** la app sale igual (borra token, copia local y perfil) y deja la **revocación pendiente** en SecureStore; la reenvía con ese mismo token al volver la red, al abrirse o al entrar otra vez, hasta recibir 204 o 401 o hasta que pasen 7 días (el token ya venció).
- **Datos y despliegue:** comprobantes privados, `allowBackup: false` en Android, registros de error sin datos de las filas, PostgreSQL con `verify-full`, contenedor con el código de solo lectura, claves solo en variables de entorno.

## 8. Funciones y procesos relevantes

### 8.1 Reservas con stock transaccional e idempotencia (`ReservasServicio`, `StockServicio`)

- Crear una reserva aparta el stock de todos sus productos en una transacción: todo o nada.
- El stock se cambia con un `UPDATE` condicional (`StockServicio::aplicarDelta`): `SET stock = stock + delta WHERE id = ? AND stock + delta >= 0`. PostgreSQL bloquea la fila; una segunda petición simultánea vuelve a evaluar la condición y no encuentra stock. Probado con cinco procesos: un 201, cuatro 409 y stock final 0.
- **Idempotencia:** cada pedido trae `claveIdempotencia` (UUID). Si ya existe una reserva de ese cliente con esa clave, responde 200 con la original sin apartar stock ni avisar; la primera vez responde 201. Lo garantiza el índice único `(cliente_id, clave_idempotencia)`: si dos envíos llegan a la vez, el segundo choca (`UniqueConstraintViolationException`), se revierte y devuelve la existente.
- Avanzar, cancelar, editar y entregar bloquean la reserva con `lockForUpdate` (siempre primero la reserva y luego los productos por id, para evitar bloqueos mutuos). El vencimiento usa `FOR UPDATE SKIP LOCKED`.
- Entregar exige el código correcto y el estado "Lista para retirar" al momento de guardar, y registra el estado, el cargo y el pago juntos.

### 8.2 Fiado como suma de movimientos (`CuentasServicio`)

La deuda nunca se guarda como un número: `deuda = Σ cargos − Σ pagos aprobados ± ajustes`, calculada desde `movimientos`. Las correcciones son ajustes, nunca ediciones. Un cliente con deuda **mayor** que su límite no puede crear reservas (`LIMITE_CREDITO_SUPERADO`). Un comprobante no cambia la deuda hasta que se aprueba.

### 8.3 Avisos de vencimiento diarios

- `AvisarProductosPorVencer` corre cada hora entre 08:00 y 20:00 (zona de la tienda) y también de forma perezosa al consultar productos; `avisos_diarios` evita repetir el aviso del día.
- Si no hay ningún celular registrado, o el envío falla, **no marca el día**: los avisos pendientes salen cuando se registra un token (incidencia AN15).
- Al cliente se le avisa una sola vez cuando a su reserva le faltan menos de `AVISO_RESERVA_HORAS_ANTES` horas para vencer.
- `VencerReservas` corre cada `INTERVALO_VENCIMIENTO_MINUTOS` y devuelve el stock de las reservas vencidas.

### 8.4 Push en lotes (`AvisosServicio`)

Arma un mensaje por dispositivo con `channelId: default` y los envía a Expo en lotes de hasta 100, con tiempos de conexión cortos. Un aviso cuenta como no entregado si no tiene destinatarios válidos o si ninguno de sus mensajes salió; los tokens que Expo informa como inválidos se dan de baja.

## 9. Dependencias principales y su propósito

| Dependencia | Propósito |
|---|---|
| Expo SDK <!--d:versiones.expo-->57.0.34<!--/d--> / React Native <!--d:versiones.reactNative-->0.86.3<!--/d--> | Base de la app para Android, iOS y web |
| `expo-sqlite`, `expo-secure-store` | Persistencia local y token cifrado |
| `expo-camera`, `expo-image-picker`, `expo-file-system` | Escáner, fotos y subida de archivos |
| `expo-location`, `expo-sensors` | GPS del depósito y conteo por acelerómetro |
| `expo-notifications` | Avisos locales y push |
| `expo-network`, `expo-crypto` | Detección de red y UUID |
| `@react-native-community/datetimepicker`, `expo-intent-launcher` | Calendario y visor de PDF |
| Jest, `jest-expo`, React Native Testing Library | Pruebas de la app |
| Laravel <!--d:versiones.laravel-->13.46.0<!--/d-->, Sanctum <!--d:versiones.sanctum-->4.5.0<!--/d--> | API y autenticación |
| PostgreSQL <!--d:versiones.postgresql-->17<!--/d--> (`pdo_pgsql`) | Base de datos |
| PHPUnit <!--d:versiones.phpunit-->12.5.48<!--/d-->, Pint, Newman | Pruebas, estilo y prueba de la API |

## 10. Cómo modificar, ampliar y mantener

### 10.1 Convenciones

- Identificadores, textos y comentarios en español neutro.
- Ningún color ni tamaño literal fuera de `src/theme.js`; toda pantalla usa los componentes de `src/components/ui`.
- No usar `Alert.alert` (no funciona en web): errores y confirmaciones en pantalla (`Confirmacion`).
- Solo npm; instalar con `npx expo install <paquete>`. Consultar la documentación de la versión de Expo de `package.json` antes de usar una API.
- Una librería nativa nueva o un cambio en `plugins` requiere una nueva development build.
- Nunca claves, tokens completos ni archivos de credenciales en el código o los commits.
- Al cambiar una regla de negocio, actualizar `docs/LOGICA_DE_NEGOCIO.md`.

### 10.2 Agregar un endpoint

1. **Ruta** en `routes/api.php`, dentro del grupo con el middleware que corresponda (`auth:sanctum`, `rol:admin`…).
2. **Form Request** en `app/Http/Requests` con las reglas de validación.
3. **Método del servicio** en `app/Services` con la regla de negocio en una transacción; errores con `ErrorApp` y un código propio.
4. **Controlador** delgado que llame al servicio y devuelva un **Resource**.
5. **Migración** si cambia el esquema (`php artisan make:migration`), con las restricciones en la base.
6. **Pruebas** en `tests/` (éxito, validación, rol incorrecto y recurso ajeno) y **petición** en la colección de Postman: `PostmanTest` comprueba que la colección cubre todas las rutas de `route:list`.
7. Documentar en `docs/API.md` y agregar la fila en `docs/entrega/datos.json` (`endpoints`); luego `node scripts/actualizar-datos.js`.
8. En la app: la función en `src/services/tienda.js` (y su mapeo en `mapeos.js`) y su prueba en `tienda.test.js`.

### 10.3 Agregar una pantalla

1. Proponerla al dueño del proyecto antes de crearla (regla de `docs/LOGICA_DE_NEGOCIO.md`).
2. Crear el componente en `src/screens`, que reciba datos y funciones por props y use los componentes de `ui/`, con estados de carga, vacío y error.
3. Si necesita estado nuevo, crear o ampliar un hook en `src/estado`.
4. Registrarla en el navegador del rol (`NavegadorAdmin` o `NavegadorCliente`) y, si es una pestaña, en las `opciones` de `MenuInferior` (máximo cinco por rol).
5. Probarla con React Native Testing Library (por ejemplo en `src/pruebas/pantalla.test.js`) y revisarla en Android (teclado, barras del sistema, Atrás).

### 10.4 Ejecutar las pruebas

| Comando | Qué prueba |
|---|---|
| `npm test` | Jest: utilidades, servicios, hooks, pantallas y flujos completos (<!--d:cifras.pruebasApp-->496<!--/d--> pruebas) |
| `npm run lint` | ESLint con la configuración de Expo |
| `php artisan test` | PHPUnit contra PostgreSQL real en `manodura_test` (<!--d:cifras.pruebasBackend-->691<!--/d--> pruebas) |
| `npx newman@6 run docs/postman/ManoDura.postman_collection.json --working-dir docs/postman --env-var baseUrl=… --env-var "adminCorreo=$ADMIN_CORREO" --env-var "adminClave=$ADMIN_CLAVE"` | Recorrido completo de la API (<!--d:cifras.newmanComprobaciones-->104<!--/d--> comprobaciones) |
| `php scripts/prueba-concurrencia.php` | Reservas y salidas simultáneas (ver README del backend) |

No usar los reportes `json` o `html` de Newman como evidencia sin revisarlos: incluyen tokens y claves.

### 10.5 Documentación de la entrega

Las cifras viven en `docs/entrega/datos.json`. Después de cambiarlas: `node scripts/actualizar-datos.js` (Markdown), `python scripts/generar-informe.py` (informe PDF) y `python scripts/generar-documentos.py` (manuales y anexos en PDF).
