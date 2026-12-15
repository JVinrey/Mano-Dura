# Plan de pruebas — Mano Poderosa

Qué se probó, cómo y con qué resultado. Las cifras salen de [`datos.json`](datos.json) y las salidas completas están en [`evidencias/`](evidencias/).

## 1. Cómo se comprobó cada caso

| Forma | Qué significa | Entorno |
|---|---|---|
| **Automática** | Prueba que corre sola y falla si algo cambia | Jest + React Native Testing Library (app); PHPUnit con PostgreSQL real (backend); Newman (colección de Postman) |
| **Emulador** | El APK instalado en un emulador Android, contra Laravel y PostgreSQL locales (comprobando cada acción en la base) o contra el servidor publicado | <!--d:estado.emulador-->emulador Android (AVD) con Android 16 (API 36) y servicios de Google, x86_64, pantalla de 1080 × 2400 y GPU por software (SwiftShader)<!--/d-->. Siete rondas; la última con la app `f69565a` y el backend `ca640bf`. La ronda 5 usó el servidor publicado |
| **Navegador** | Recorrido real de la versión web contra Laravel y PostgreSQL, con los datos ficticios de `DemoSeeder` | Microsoft Edge sin ventana, 390 × 844. Repetible con `scripts/capturas.js`. Solo para lo que no se repitió en el emulador |
| **Servidor publicado** | El APK o `curl` contra https://mano-dura-api-laravel.onrender.com (Render y Neon) | Ronda 5 sin credenciales. <!--d:estado.rondaRender-->Hecha. El APK final (main 52ecb89, solo https) se instaló limpio en el emulador y arranca contra el servidor publicado (arranque en frío 2,09 s, sin errores de TLS, cierres ni ANR; el APK solo contiene la dirección de Render), y la API publicada respondió con la cuenta demo de una clienta (login, productos con fechas de vencimiento, pedidos y cierre de sesión con 204). El recorrido completo en la app lo hizo el equipo en un celular físico con el APK de EAS (perfil preview) en diciembre de 2026: el flujo principal de cliente y administrador funcionó.<!--/d--> |
| **Celular físico** | El APK de EAS (perfil preview) en un celular Android, contra el servidor publicado | Prueba del equipo en diciembre de 2026: el flujo principal de cliente y administrador funcionó ([sección 8](#8-lista-de-comprobación-en-el-celular)) |

**APK probado:** <!--d:estado.apkPrueba-->APK universal de 106.814.543 bytes (arm64-v8a, armeabi-v7a, x86 y x86_64), targetSdk 36, minSdk 24, versionCode 1, compilado con Gradle en 10 min 2 s desde f69565a (ronda 7). La ronda 5 usó uno de 106.012.071 bytes desde 698ac6c, apuntado al servidor publicado y sin tráfico http://<!--/d-->. Salvo el de la ronda 5, es el perfil `demo` (acepta `http://`); todos llevan firma de depuración: no es el APK de EAS que se entregará.

**Lo que el emulador no reemplaza:** la cámara muestra una escena virtual (pero el escáner leyó un código real dentro de ella), el GPS y las sacudidas se simularon con las herramientas del emulador, y la red se cortó apagando Wi-Fi y datos. Por eso el equipo hizo además la prueba en un celular físico (sección 8). Las capturas de este plan son del emulador; en el celular no se midieron rendimiento ni batería.

**Ronda 4** (APK de `d45061e`): se verificaron en el emulador los commits integrados después de la ronda 3 (la lista se relee sola al llegar una push con la app abierta, `7be718e`; Avisos muestra el permiso ya concedido, `d6fbd72`) y el cierre de sesión sin red pendiente; además, la primera push al cliente, aprobar y rechazar comprobantes (uno en PDF) y una prueba de humo, con logcat sin `FATAL EXCEPTION` ni ANR. Su único hallazgo, que Avisos decía "Aún no disponible" con el token push ya registrado, se corrigió después (`d097b41`) y está probado en Jest, **no en el emulador**.

**Ronda 5** (APK de `698ac6c` contra el servidor publicado, sin credenciales del equipo): el APK no admite `http://` y solo contiene la dirección de Render. Arranque en frío 2,46 s. Validaciones del registro, "Correo o contraseña incorrectos" con un 401 del servidor y "No hay conexión con el servidor" sin red (capturas 45 y 46). El primer pedido tras unos 15 minutos sin uso tardó ~9 s y mostró "Conectando… la primera vez puede tardar hasta un minuto"; un login inválido desde la PC tardó 4,9 s (lentitud del plan gratuito, no de la app). Logcat sin cierres, ANR ni errores de TLS.

**Rondas 6 y 7** (mejoras: app `777822b` y luego `f69565a`; backend `da051a8` y luego `ca640bf`, servidor local): vencimientos, stock mínimo, gráfico de 7 días, avisos de vencimiento, PDF, cambio de contraseña, servidor dormido y la pantalla Avisos nueva (sección 4, "Mejoras"). La ronda 6 encontró dos fallos y un detalle visual; la 7 verificó sus arreglos ([INCIDENCIAS.md](INCIDENCIAS.md), sección 2, AN15 a AN19).

**Ronda 8** (APK final contra el servidor publicado con una cuenta demo): <!--d:estado.rondaRender-->Hecha. El APK final (main 52ecb89, solo https) se instaló limpio en el emulador y arranca contra el servidor publicado (arranque en frío 2,09 s, sin errores de TLS, cierres ni ANR; el APK solo contiene la dirección de Render), y la API publicada respondió con la cuenta demo de una clienta (login, productos con fechas de vencimiento, pedidos y cierre de sesión con 204). El recorrido completo en la app lo hizo el equipo en un celular físico con el APK de EAS (perfil preview) en diciembre de 2026: el flujo principal de cliente y administrador funcionó.<!--/d-->

## 2. Resumen de resultados

Corridas del <!--d:cifras.fechaCorridas-->14 de diciembre de 2026<!--/d--> sobre la rama `main` de los dos repositorios (app `52ecb89`, backend `ca640bf`).

| Conjunto | Resultado | Evidencia |
|---|---|---|
| App, `npm test` | <!--d:cifras.pruebasApp-->496<!--/d--> pruebas en <!--d:cifras.suitesApp-->35<!--/d--> archivos, todas correctas | [`jest-2026-12-14.txt`](evidencias/jest-2026-12-14.txt) |
| App, `npm run lint` | Sin errores | Ídem |
| Backend, `php artisan test` | <!--d:cifras.pruebasBackend-->691<!--/d--> pruebas y <!--d:cifras.comprobacionesBackend-->3876<!--/d--> comprobaciones en <!--d:cifras.archivosPruebaBackend-->28<!--/d--> archivos, 0 fallas | [`phpunit-2026-12-14.txt`](evidencias/phpunit-2026-12-14.txt) |
| Postman con Newman | <!--d:cifras.newmanPeticiones-->57<!--/d--> peticiones, <!--d:cifras.newmanComprobaciones-->104<!--/d--> comprobaciones, <!--d:cifras.newmanFallas-->0<!--/d--> fallas (40 endpoints) | [`newman-2026-12-14.txt`](evidencias/newman-2026-12-14.txt) |
| Concurrencia con 5 servidores | Los dos casos correctos | [`concurrencia-2026-12-13.txt`](evidencias/concurrencia-2026-12-13.txt) |
| Emulador Android | Siete rondas; <!--d:cifras.capturasEmulador-->119<!--/d--> capturas; logcat sin cierres (`FATAL EXCEPTION`) ni ANR de la app. Diecinueve hallazgos que solo aparecieron en Android: dieciocho corregidos (diecisiete verificados en el emulador y uno solo en Jest) y uno que es un límite de la prueba ([INCIDENCIAS.md](INCIDENCIAS.md), sección 2) | [`capturas/android/`](capturas/android/) (<!--d:cifras.capturasAndroid-->46<!--/d--> elegidas) |
| Recorrido en el navegador | <!--d:cifras.capturas-->37<!--/d--> capturas sin errores de la página (antes de las correcciones de Android) | [`capturas/`](capturas/) |
| Servidor publicado | `/salud` responde; ronda 5 correcta. Ronda 8: hecha | Sección 1 |
| Celular físico | **Hecho** por el equipo con el APK de EAS contra Render: el flujo principal de cliente y administrador funcionó | [Sección 8](#8-lista-de-comprobación-en-el-celular) |

## 3. Pruebas unitarias y de integración

### App (Jest)

| Archivo | Tipo | Qué cubre |
|---|---|---|
| `src/utils/*.test.js` | Unitaria | Stock bajo y agotado, estados y totales de solicitudes, códigos de barras (EAN-8, EAN-13, UPC-A, UPC-E, dígito verificador), validaciones de cuenta y producto |
| `src/services/api.test.js` | Unitaria | Token Bearer, errores del servidor, sin red, tiempo agotado, 401 tardío de otra cuenta, respuesta que no es JSON |
| `src/services/mapeos.test.js`, `tienda.test.js`, `sesion.test.js` | Unitaria con `fetch` simulado | Conversión de datos, cada operación contra el servidor, sesión guardada, cierre de sesión en el servidor, cierre pendiente sin red (reintento con el token viejo, 401, 5xx, sin envíos dobles, vencido, otra cuenta), registro push |
| `src/services/ubicacion.test.js`, `archivos.test.js` | Unitaria | GPS cuando se rechaza la precisión de Google; lectura de la foto que se sube |
| `src/services/openFoodFacts.test.js` | Unitaria | Producto encontrado, no encontrado, sin nombre, HTML en vez de JSON, tiempo agotado, límite de consultas, códigos internos |
| `src/services/baseDatos.test.js` | Integración con SQLite de Node | Copia, cola, carrito y perfil por cuenta; la misma batería para la versión nativa y la web |
| `src/services/sincronizacion.test.js` | Integración | Envío de la cola de a una, reintentos con espera creciente, rechazos, respuesta perdida |
| `src/pruebas/sinConexion.test.js` | Integración de la app completa | Pedir sin red, reconexión, respuesta perdida, cierre a mitad del envío, 401, dos cuentas en el mismo celular |
| `App.test.js`, `src/pruebas/inventario.test.js`, `src/screens/LoginScreen.test.js` | Interfaz (React Native Testing Library) | Entrar y salir, enviar, editar, entregar, CRUD de productos, escáner con cada permiso, botón Atrás, deslizar para actualizar, doble toque, lista que se relee al llegar un aviso |
| `src/pruebas/pantalla.test.js`, `src/components/permisosYReintentos.test.js` | Interfaz | Márgenes de las barras del sistema y del teclado; Abrir ajustes con permisos bloqueados; encabezados de la imagen de un comprobante |
| `src/pruebas/vencimiento.test.js`, `estadisticas.test.js`, `clave.test.js`, `src/estado/useHoy.test.js`, `src/components/ui/CampoFecha.test.js`, `src/screens/AvisosScreen.test.js` | Interfaz y unitaria | Fecha de vencimiento y stock mínimo, Por vencer y Por reponer, cambio de día, gráfico de 7 días y su relectura, cambio de contraseña, pantalla Avisos; las de fechas corren fuera de UTC y con una fecha fija |
| `app.config.test.js` | Configuración | Perfil `demo` con `http://`, aviso sin `google-services.json`, sin copia de seguridad |
| `src/pruebas/rendimiento.test.js` | Rendimiento | Cuenta los redibujos de las filas (sección 7) |

Ninguna prueba de la app sale a internet: el servidor y Open Food Facts se simulan.

### Backend (PHPUnit)

Todas usan PostgreSQL real en una base aparte que se vacía en cada corrida. Destacan:

| Archivo | Qué cubre |
|---|---|
| `AuthTest` | Registro, login, cierre de sesión, roles, límite de intentos por correo e IP, mismo costo con correo inexistente |
| `ProductosTest`, `CodigoBarrasTest` | CRUD, reposición, salida y conteo de stock, stock que no baja de 0, código único entre productos activos |
| `ReservasTest`, `EntregasTest` | Ciclo de vida, código de retiro, formas de pago, deuda que cuadra con los movimientos |
| `ReservasIdempotentesTest` | La misma `claveIdempotencia` devuelve la reserva original y descuenta una vez |
| `ReservasConcurrenciaTest`, `PagosConcurrenciaTest`, `ReservasIdempotentesConcurrenciaTest` | Bloqueo de filas con transacciones simultáneas |
| `ArchivosTest`, `PagosTest` | Tipos y tamaños permitidos, archivos privados, aprobar y rechazar |
| `PushTest` | Registro y baja de tokens, avisos por el canal `default` |
| `ErroresBaseDatosTest`, `InfraestructuraTest`, `EsquemaTest` | Registros sin datos personales, CORS, restricciones de la base |
| `ProductosVencimientoTest`, `AvisoProductosPorVencerTest`, `AvisoReservaPorVencerTest`, `AvisosVencimientoConcurrenciaTest` | Vencimientos, stock mínimo, aviso diario al administrador y aviso al cliente, sin repetir ni marcar avisos sin destinatarios, también con dos conexiones a la vez |
| `CambiarClaveTest`, `AuthConcurrenciaTest`, `LoginRendimientoTest`, `EstadisticasTest` | Cambio de contraseña y cierre de las demás sesiones, login simultáneo con un cambio de clave, costo del login, estadísticas de 7 días |
| `PostmanTest` | La colección cubre las mismas rutas que `route:list` |

## 4. Casos de prueba funcionales

"Obtenido" es el resultado en el emulador, salvo donde dice otra cosa. "Captura" remite a [`capturas/android/`](capturas/android/); "captura web" a [`capturas/`](capturas/).

### Sesión y registro

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| S1 | Login correcto | Correo y clave de una cuenta demo, Ingresar | Entra al menú de su rol | Correcto, cliente y administrador (capturas 01, 04 y 12) | Emulador, Automática |
| S2 | Clave incorrecta | Correo válido, clave equivocada | "Correo o contraseña incorrectos", sigue en el login | Correcto (captura web 02) | Navegador, Automática (Newman 401) |
| S3 | Registro con datos inválidos | Claves distintas; correo sin dominio, teléfono corto | Un mensaje bajo cada campo, nada se envía | Correcto: "Las contraseñas no coinciden" (captura 02); el resto en captura web 04 | Emulador, Navegador, Automática |
| S4 | Registro correcto | Datos válidos, Crear cuenta | Entra como cliente sin solicitudes | Correcto: cuenta ficticia creada y catálogo abierto (capturas 03 y 04) | Emulador |
| S5 | Sesión guardada | Cerrar la app a la fuerza y abrirla | Entra sin pedir la clave | Correcto tras 5 cierres forzados (SecureStore) | Emulador, Automática |
| S6 | Cerrar sesión | Salir | Vuelve al login; el token se borra del celular y del servidor | Correcto: el token desaparece de `personal_access_tokens`; el administrador queda con 0 tokens de sesión y 0 `push_tokens` | Emulador + consulta a la base |
| S7 | Cerrar sesión sin red | Salir con Wi-Fi y datos apagados; después volver a encender la red | Sale en el celular; la revocación queda pendiente y se envía con el token viejo al volver la red | Antes del arreglo, el token **seguía válido en el servidor** (AN13). Con el arreglo se revoca ~1 s después de volver la red, ~2 s después de reabrir la app con red y al entrar con otra cuenta (la sesión nueva sigue): <!--d:estado.cierrePendiente-->probado en Jest y en el emulador (ronda 4)<!--/d--> | Jest; emulador + consulta a la base |
| S8 | Salir con perfil guardado | Salir con datos en Cuenta | Avisa y borra el perfil local | Correcto: pregunta, borra el perfil y revoca el token | Emulador |
| S9 | Rol sin permiso | Un cliente intenta crear un producto | 403 `PROHIBIDO` | Correcto | Automática (Newman, PHPUnit) |

### Cliente

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| C1 | Catálogo | Entrar como cliente; buscar "cafe" | Productos con foto, precio y disponibles; búsqueda sin tildes | Correcto: "cafe" encuentra "Café molido" (captura 04) | Emulador |
| C2 | Enviar solicitud | Agregar productos, nota con el teclado abierto, Enviar | Pendiente con código; stock descontado; aviso local | Correcto: una reserva nueva en PostgreSQL, aviso "Solicitud registrada" que abre Mis solicitudes (capturas 05 a 07) | Emulador + consulta a la base |
| C3 | Editar y cancelar | Editar una Pendiente; cancelar | Stock ajustado o devuelto | Correcto | Automática (Jest, PHPUnit, Newman) |
| C4 | Límite de crédito | Cliente con deuda mayor al límite pide | 409 `LIMITE_CREDITO_SUPERADO`, mensaje en el carrito | Correcto | Automática |
| C5 | Mi cuenta | Abrir Mi cuenta como María | Deuda $36.70 de $40, comprobantes y movimientos | Correcto (captura 08) | Emulador |
| C6 | Subir comprobante | Galería o cámara, monto, Enviar | Queda "Por aprobar"; la deuda no cambia | Correcto con la galería y con la cámara: fila en `pagos` y archivo privado (JPEG de 52.476 bytes) | Emulador + consulta a la base |
| C7 | Permiso de cámara negado | Negar dos veces en Mi cuenta | Mensaje; luego "bloqueado" con Abrir ajustes | Correcto: Abrir ajustes abre la ficha de la app | Emulador |

### Administrador

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| A1 | Inicio | Entrar como administrador | Contadores, comprobantes por aprobar, valor del inventario, stock bajo | Correcto (captura 12) | Emulador |
| A2 | Avanzar y entregar | Pendiente → En preparación → Lista; código incorrecto; correcto con pago parcial | 409 `CODIGO_INCORRECTO`; luego Entregada, cargo y pago registrados | Correcto: una entrega en efectivo y otra parcial (1.00 y el resto a crédito); reservas y movimientos correctos (capturas 13 y 14) | Emulador + consulta a la base, Automática |
| A3 | Crear producto con datos inválidos | Dígito verificador malo, sin nombre, precio 0 | Mensaje en cada campo | Correcto (captura web 22) | Navegador, Automática |
| A4 | Crear producto | Nombre, precio, stock, foto y ubicación | Producto con foto y coordenadas | Correcto: foto JPEG de 71.755 bytes, pública, y coordenadas; el teclado no tapa los campos (captura 16) | Emulador + consulta a la base |
| A5 | Editar producto | Cambiar el precio; Atrás con cambios | Un PATCH con el precio; pregunta antes de perder cambios | Correcto (precio 5.25 en la base) | Emulador + consulta a la base |
| A6 | Eliminar producto | Eliminar, confirmar | Baja lógica: `activo = false` | Correcto (captura 17) | Emulador + consulta a la base |
| A7 | Código repetido | Crear otro producto con un código en uso | 409 `CODIGO_BARRAS_EN_USO` en el campo | Correcto | Automática (Newman, PHPUnit, Jest) |
| A8 | Clientes, límite y cargo | Cambiar el límite a 45; anotar un cargo de 2.25 | Límite guardado; la deuda sube; aviso de cambios sin guardar | Correcto: límite 40 → 45; deuda 39.25 → 41.50 en PostgreSQL | Emulador + consulta a la base |
| A9 | Revisar comprobantes | Ver PNG, foto de cámara y PDF; aprobar uno; rechazar otro con motivo | Imagen visible; aprobado baja la deuda; rechazado guarda el motivo | Correcto: PNG y JPEG visibles, PDF como etiqueta; pago de 15.00 aprobado; "Captura borrosa" guardado (captura 23) | Emulador + consulta a la base |
| A10 | Stock con − y + | Sumar y restar | Movimientos de stock correctos | Correcto en `movimientos_stock`; dos toques rápidos, en Jest | Emulador, Automática |
| A11 | Administrador sin conexión | Cortar la red y tratar de guardar | Consulta todo; las escrituras avisan y no cambian nada | Correcto: sin cambios en PostgreSQL; la banda se retira sola al volver la red (captura 26) | Emulador + consulta a la base |

### Capacidades nativas y API de terceros

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| N1 | Escáner con cámara | Leer un EAN-13 | Abre el producto o el alta con el código | Correcto: el código 2000000000107, puesto en la escena virtual de la cámara, abrió "Café molido 200 g" (capturas 18 y 19) | Emulador |
| N2 | Permiso de cámara del escáner | Abrir el escáner sin permiso | Lo pide; si se niega, Abrir ajustes o escribir el código | Correcto | Emulador, Automática |
| N3 | Escribir el código a mano | Teclado abierto; cerrarlo con Atrás | Campo y botón visibles; al cerrar vuelve la cámara | Correcto tras la corrección (incidencia AN4) | Emulador |
| N4 | Open Food Facts encuentra el producto | Código 3017620422003 | Propone nombre y foto | Correcto: "Nutella 400 g"; la primera vez la foto superó los 8 s y la app avisó sin romperse; al reintentar la trajo (captura 20) | Emulador, servicio real |
| N5 | Open Food Facts sin el producto, sin red o lento | Código inexistente; sin red; más de 8 s | Mensaje claro; el alta sigue a mano | Correcto | Automática |
| N6 | GPS | Producto > Registrar ubicación | Latitud, longitud y precisión | Correcto con una posición simulada de Quito (−0.1807, −78.4678, unos 12 m), también tras rechazar la precisión de Google (captura 22). El modo Sensores se quitó después (mejoras) | Emulador |
| N7 | Permiso de ubicación bloqueado | Negar dos veces | Mensaje y Abrir ajustes | Correcto | Emulador |
| N8 | Acelerómetro | Contar sacudiendo y Actualizar stock | Una unidad por sacudida | Correcto: 3 sacudidas simuladas = 3; el producto pasa de 10 a 3 en PostgreSQL, sin el permiso `ACTIVITY_RECOGNITION` (captura 21) | Emulador (sensor virtual) |
| N9 | Notificación local | Enviar una solicitud | Aparece con banner | Correcto, en el canal `default` de la app (captura 07) | Emulador |
| N10 | Push real | Un cliente pide; el administrador recibe "Nuevo pedido" | Llega con la app abierta, en segundo plano y cerrada; tocarla abre Solicitudes | Correcto en los tres casos, canal `default`, con banner (capturas 24 y 25) | Emulador (Laravel → Expo → Firebase) |
| N11 | Push con la lista abierta | Llega un aviso con Solicitudes abierta | La lista se relee sola | Correcto: el pedido nuevo aparece solo en ~1 s (`7be718e`, ronda 4, captura 30) | Emulador + Jest |
| N12 | Avisos con el permiso ya concedido | Abrir Avisos después de entrar | Muestra el permiso concedido | Correcto en la ronda 4 (`d6fbd72`). La pantalla se rediseñó después: hoy dice "En este celular · Activos", sin token visible (ronda 6, captura 29) | Emulador + Jest |
| N13 | Push al cliente | El administrador marca lista una solicitud con Mis solicitudes abierta | Llega "Tu pedido está listo" y el estado cambia solo | Correcto en ~1 s, canal `default` (ronda 4, captura 31) | Emulador (Laravel → Expo → Firebase) |

### Mejoras (rondas 6 y 7)

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| M1 | Fecha de vencimiento y stock mínimo | Crear un producto con fecha del calendario de Android y stock mínimo 15 | Se guardan; la lista dice "Vence hoy" y "Quedan 12" | Correcto: `2026-12-13` y 15 en PostgreSQL; entra en Por vencer y Por reponer (captura 34) | Emulador + base |
| M2 | Fecha inválida o pasada | Escribir 31/02/2027; luego 01/12/2026; luego "Sin fecha" | "Esa fecha no existe"; "Vencido" y se guarda; `null` | Correcto (captura 37) | Emulador + base |
| M3 | Por reponer | Filtro Por reponer | Productos con stock menor o igual a su mínimo | Correcto: Panela (6 ≤ 8) y Papel (0) (captura 36) | Emulador |
| M4 | Aviso diario al administrador | Primer ingreso del día de un administrador | Push "Productos por vencer"; tocarla abre Inventario con Por vencer | Correcto en el mismo ingreso, una sola vez (ronda 7, capturas 38 y 35). En la ronda 6 se perdía (AN15) | Emulador + base, PHPUnit |
| M5 | Aviso al cliente antes de vencer | Reserva a 2 h de vencer; `reservas:vencer` | Push "Tu pedido está por vencer"; tocarla abre Mis solicitudes; no se repite | Correcto; sin token del cliente no marca y avisa al registrarlo (ronda 7, captura 39) | Emulador + base, PHPUnit |
| M6 | Gráfico de 7 días | Inicio del administrador; tocar un día; entregar un pedido | Vendido y pedidos por día; se actualiza tras cada cambio | Correcto: "$27.60 vendido · 7 pedidos · 3 entregados"; se relee al entregar, avanzar y cancelar (ronda 7, captura 32). En la ronda 6 no se releía (AN16) | Emulador + registro del servidor |
| M7 | Inicio sin conexión | Cortar la red en Inicio | Banda y el último gráfico leído | Correcto | Emulador |
| M8 | Comprobante en PDF | Abrir PDF desde Comprobantes | Se abre en el visor del sistema; Atrás vuelve | Correcto con el visor de PDF de Google (capturas 40 y 41) | Emulador |
| M9 | Cambiar contraseña | Campos vacíos; actual incorrecta; confirmación distinta; correcta | Error en cada campo; con éxito se cierran las demás sesiones | Correcto: queda solo el token de este celular, la clave vieja da 401 y otro dispositivo deja de recibir avisos (capturas 42 y 43) | Emulador + base |
| M10 | Servidor dormido | Abrir la app con un servidor que no responde | "Conectando…" y luego "Despertando el servidor…" | Correcto (simulado con un puerto que no responde; captura 44). Con Render real: ronda 5, ~9 s | Emulador |
| M11 | Pantalla Avisos | Abrirla y recibir avisos con ella abierta | Estado del permiso, qué se avisa y lo recibido; tocar abre su pantalla | Correcto (captura 29) | Emulador |
| M12 | Cambio de día | Cruzar la medianoche con Por vencer abierto | Las etiquetas pasan al día siguiente | Al volver la app a primer plano, correcto. Con un salto del reloj del emulador el temporizador no se dispara (límite de la prueba; en Jest, correcto) | Emulador + Jest |

### Sin conexión y errores

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| O1 | Abrir sin red | Apagar Wi-Fi y datos con la sesión abierta | Banda "Sin conexión · datos del …" y la última copia | Correcto (captura 09) | Emulador |
| O2 | Pedir sin red | Armar un pedido y enviarlo sin red | Queda "Por enviar" con su total estimado | Correcto (captura 10) | Emulador |
| O3 | Cerrar la app sin red | Forzar el cierre y abrirla sin red | Conserva la sesión y la cola | Correcto | Emulador |
| O4 | Vuelve la red | Encender Wi-Fi | Se envía sola, una sola reserva, stock descontado una vez | Correcto: 16 → 17 reservas, 2 s después de volver la red (captura 11) | Emulador + consulta a la base |
| O5 | Rechazo al sincronizar | El producto se agota antes de que vuelva la red | "No aceptada" con el motivo | Correcto (captura web 15) | Navegador |
| O6 | Respuesta perdida | El servidor guarda pero la respuesta no llega | Una sola reserva | Correcto: tres envíos, una reserva (proxy que cortaba la respuesta) | Navegador, Automática |
| O7 | Servidor caído al entrar | Login correcto, lecturas rechazadas | Mensaje con Reintentar y Salir | Correcto (captura web 17) | Navegador |
| O8 | Dos cuentas en el mismo celular | Salir con pedidos en cola y entrar con otra cuenta | La otra cuenta no ve ni envía la cola ajena | Correcto en Jest | Automática; **pendiente en Android** |

### Interfaz

| ID | Caso | Esperado | Obtenido | Cómo |
|---|---|---|---|---|
| U1 | Estado vacío | Mensaje y qué hacer | Correcto (captura web 16) | Navegador |
| U2 | Pantalla ancha (820 px) | Columna centrada de 680 px | Correcto (capturas web 36 y 37) | Navegador |
| U3 | 320 y 768 px | Sin desbordes; controles de 44 px o más | Correcto, medido por script | Navegador |
| U4 | Botón Atrás de Android | Cierra el teclado, vuelve, pregunta si hay cambios; desde la pantalla inicial sale | Correcto; un segundo Atrás sobre la pregunta responde "no" | Emulador |
| U5 | Barras del sistema y teclado | Nada debajo de la barra ni del teclado, con gestos y con tres botones | Correcto en login, registro, nota, código de retiro, producto y límite (capturas 03, 05, 16) | Emulador |
| U6 | Textos cortados | Botones completos | Correcto tras acortar "Pasar a En preparación" a "Preparar" (captura 13) | Emulador |

## 5. Concurrencia

Dos usuarios que tocan lo mismo a la vez no deben dejar el stock negativo ni duplicar pedidos.

- **PHPUnit:** `ReservasConcurrenciaTest`, `PagosConcurrenciaTest` y `ReservasIdempotentesConcurrenciaTest` abren transacciones simultáneas sobre PostgreSQL y comprueban el bloqueo de filas (`SELECT … FOR UPDATE`).
- **Procesos reales:** `scripts/prueba-concurrencia.php` del backend, con cinco servidores de PHP sobre la misma base. Salida del <!--d:cifras.fechaCorridas-->14 de diciembre de 2026<!--/d-->:

```
Caso 1: la última unidad, 5 clientes
  Petición 1: 201 reserva 11
  Peticiones 2 a 5: 409 STOCK_INSUFICIENTE
  Stock final: 0
  CORRECTO
Caso 2: la misma claveIdempotencia, 5 veces
  Petición 1: 201 reserva 16
  Peticiones 2 a 5: 200 reserva 16
  Stock final: 9
  CORRECTO
```

Salida completa: [`concurrencia-2026-12-13.txt`](evidencias/concurrencia-2026-12-13.txt). El script tiene ahora un tercer caso (reservas y salidas de stock a la vez, stock final 0); su salida no se guardó en esta carpeta. Al quitar el índice único, el caso 2 creó 4 reservas para la misma clave: la prueba detecta el error.

## 6. Postman y Newman

La colección `docs/postman/ManoDura.postman_collection.json` del backend recorre los 40 endpoints: registra un cliente ficticio, crea un producto con fecha de vencimiento y stock mínimo, hace pedidos, entrega, cobra, cambia la contraseña, cierra la sesión y limpia. Incluye errores esperados (401, 403, 404, 409).

```bash
npx newman@6 run docs/postman/ManoDura.postman_collection.json --working-dir docs/postman \
  --env-var baseUrl=http://localhost:8000 \
  --env-var "adminCorreo=$ADMIN_CORREO" --env-var "adminClave=$ADMIN_CLAVE"
```

Resultado: <!--d:cifras.newmanPeticiones-->57<!--/d--> peticiones, <!--d:cifras.newmanComprobaciones-->104<!--/d--> comprobaciones, <!--d:cifras.newmanFallas-->0<!--/d--> fallas. No se importó en la aplicación de escritorio de Postman: solo se ejecutó con Newman. Los reportes `json` y `html` de Newman incluyen tokens y no se usan como evidencia.

## 7. Rendimiento

### En Jest: redibujos

`src/pruebas/rendimiento.test.js` (`MEDIR=1` imprime los valores), con 100 productos:

| Acción | Antes | Después |
|---|---|---|
| Agregar al carrito | 10 | 1 |
| Escribir 3 letras en el alta de producto | 30 | 0 |
| Sumar 1 al stock, con recarga | 10 | 1 |
| Escribir un código de 4 dígitos | 40 | 4 |

Lo logran las filas con `memo`, las funciones estables y `mantenerIguales`, que conserva los objetos que no cambiaron.

### En el emulador: arranque y memoria

| Medida | Resultado | Cómo |
|---|---|---|
| Arranque en frío (5 veces) | 674, 825, 672, 710 y 922 ms; **mediana 710 ms** | Con `adb`, con la app cerrada a la fuerza antes de cada vez (ronda 3) |
| Memoria (PSS) en el Catálogo | 119.550 KB | Con `adb` (ronda 3) |
| Memoria tras desplazar el Catálogo | 132.017 KB | Ídem |
| Arranque en frío del APK contra Render | 2,46 s (primer arranque tras instalar) | Ronda 5 |

### Servidor publicado

| Medida | Resultado |
|---|---|
| `/salud` despierto | ~0,7–1,2 s desde la PC |
| Login con el servidor despierto | ~4 s en frío; un login inválido, 4,9 s (ronda 5) |
| Primera petición tras 15 minutos sin uso | ~9 s hasta ver "Conectando…"; hasta un minuto según Render |

El backend mide 1,7 s por login con 0,1 CPU y 50 ms de latencia hasta la base (antes 5,1 s), gracias a `BCRYPT_ROUNDS=10` y a consultas de una sola ida y vuelta (README del backend). Render (Oregón) y Neon (Ohio) están en regiones distintas: el README recomienda la misma región, que bajaría ese tiempo.

Son cifras de un emulador x86_64 con GPU por software (SwiftShader) en una PC: sirven para comparar versiones, no representan un celular. No se informa la fluidez de los cuadros porque con GPU por software no es representativa. Batería y tiempos en un celular físico: **sin medir**.

## 8. Lista de comprobación en el celular

En diciembre de 2026 el equipo usó esta lista como guía para probar la app en un celular Android físico con el APK de EAS (perfil preview) contra el servidor publicado en Render: el flujo principal de cliente y administrador funcionó. Las capturas de la documentación son del emulador. Entre paréntesis, lo que se vio en el emulador.

- El APK se instala, muestra el ícono "MP" y abre sin errores (emulador: sí).
- Ajustes > Apps > Mano Poderosa muestra la versión <!--d:versiones.app-->1.0.0<!--/d-->.
- Registro de una cuenta nueva; login; Salir (emulador: sí).
- Cerrar la app desde recientes y abrirla: entra sin pedir la clave (emulador: sí).
- Los menús y botones no quedan debajo de la barra del sistema; el teclado no tapa los campos (emulador: sí, con gestos y con tres botones).
- Botón Atrás: vuelve; en un formulario con cambios pregunta antes de salir (emulador: sí).
- Cliente: pedido con nota; aparece en el administrador (emulador: sí).
- Modo avión: banda "Sin conexión", pedido "Por enviar"; al quitarlo se envía solo, sin duplicarse (emulador: sí, apagando Wi-Fi y datos).
- Administrador: avanzar y entregar con código y pago parcial (emulador: sí).
- Alta de producto con foto de la cámara: la foto se ve en el catálogo del cliente (emulador: sí).
- Escáner: leer el código de un producto real impreso; si existe en Open Food Facts, propone nombre y foto (emulador: código en escena virtual y escrito a mano).
- Registrar ubicación con GPS real y Ver en mapa (emulador: posición simulada).
- Contar sacudiendo el celular de verdad (emulador: sacudidas simuladas).
- Cliente: subir comprobante; el administrador lo ve y lo aprueba (emulador: sí).
- Aviso de productos por vencer al primer ingreso del administrador y aviso de pedido por vencer al cliente (emulador: sí, con el servidor local).
- Cambiar la contraseña y comprobar que otro celular con la misma cuenta deja de estar conectado (emulador: con una sesión por la API).
- Push con dos celulares: "Nuevo pedido" al administrador y "Tu pedido está listo" al cliente (emulador: los dos avisos, de a una cuenta por vez en un solo emulador).
- Con Solicitudes abierta, la lista se actualiza al llegar una push (emulador: sí).
- Dos cuentas en el mismo celular: la segunda no ve los datos de la primera (solo Jest).
- Permisos finales del APK de EAS iguales a los de [`FICHA_TIENDA.md`](FICHA_TIENDA.md), sección 4.
