# Plan de pruebas — Mano Poderosa

Qué se probó, cómo y con qué resultado. Las cifras salen de [`datos.json`](datos.json) y las salidas completas están en [`evidencias/`](evidencias/).

## 1. Cómo se comprobó cada caso

| Forma | Qué significa | Entorno |
|---|---|---|
| **Automática** | Prueba que corre sola y falla si algo cambia | Jest + React Native Testing Library (app); PHPUnit con PostgreSQL real (backend); Newman (colección de Postman) |
| **Emulador** | El APK instalado en un emulador Android, contra Laravel y PostgreSQL locales, comprobando cada acción en la base | <!--d:estado.emulador-->emulador Android (AVD) con Android 16 (API 36) y servicios de Google, x86_64, pantalla de 1080 × 2400 y GPU por software (SwiftShader)<!--/d-->. Tres rondas; la última con la app `4611a95` y el backend `d6d21b4` |
| **Navegador** | Recorrido real de la versión web contra Laravel y PostgreSQL, con los datos ficticios de `DemoSeeder` | Microsoft Edge sin ventana, 390 × 844. Repetible con `scripts/capturas.js`. Solo para lo que no se repitió en el emulador |
| **Pendiente en celular** | Nada se probó todavía en un celular físico | Ver la [lista de comprobación](#8-lista-de-comprobación-en-el-celular) |

**APK probado:** <!--d:estado.apkPrueba-->APK universal de 106.814.543 bytes (arm64-v8a, armeabi-v7a, x86 y x86_64), targetSdk 36, minSdk 24, versionCode 1, compilado con Gradle en 10 min 2 s desde f69565a (ronda 7). La ronda 5 usó uno de 106.012.071 bytes desde 698ac6c, apuntado al servidor publicado y sin tráfico http://<!--/d-->. Es el perfil `demo` (acepta `http://`) con firma de depuración: no es el APK de EAS que se entregará.

**Lo que el emulador no reemplaza:** la cámara muestra una escena virtual (pero el escáner leyó un código real dentro de ella), el GPS y las sacudidas se simularon con las herramientas del emulador, y la red se cortó apagando Wi-Fi y datos. Rendimiento, batería y la recepción de push en un celular real quedan pendientes.

**Ronda 4** (APK de `d45061e`): se verificaron en el emulador los commits integrados después de la ronda 3 (la lista se relee sola al llegar una push con la app abierta, `7be718e`; Avisos muestra el permiso ya concedido, `d6fbd72`) y el cierre de sesión sin red pendiente; además, la primera push al cliente, aprobar y rechazar comprobantes (uno en PDF) y una prueba de humo, con logcat sin `FATAL EXCEPTION` ni ANR. Su único hallazgo, que Avisos decía "Aún no disponible" con el token push ya registrado, se corrigió después (`d097b41`) y está probado en Jest, **no en el emulador**.

## 2. Resumen de resultados

Corridas del <!--d:cifras.fechaCorridas-->14 de diciembre de 2026<!--/d--> sobre la rama `feat/entrega-final` de los dos repositorios.

| Conjunto | Resultado | Evidencia |
|---|---|---|
| App, `npm test` | <!--d:cifras.pruebasApp-->496<!--/d--> pruebas en <!--d:cifras.suitesApp-->35<!--/d--> archivos, todas correctas | [`jest-2026-12-14.txt`](evidencias/jest-2026-12-14.txt) |
| App, `npm run lint` | Sin errores | Ídem |
| Backend, `php artisan test` | <!--d:cifras.pruebasBackend-->691<!--/d--> pruebas y <!--d:cifras.comprobacionesBackend-->3876<!--/d--> comprobaciones en <!--d:cifras.archivosPruebaBackend-->28<!--/d--> archivos, 0 fallas | [`phpunit-2026-12-14.txt`](evidencias/phpunit-2026-12-14.txt) |
| Postman con Newman | <!--d:cifras.newmanPeticiones-->57<!--/d--> peticiones, <!--d:cifras.newmanComprobaciones-->104<!--/d--> comprobaciones, <!--d:cifras.newmanFallas-->0<!--/d--> fallas (38 endpoints) | [`newman-2026-12-14.txt`](evidencias/newman-2026-12-14.txt) |
| Concurrencia con 5 servidores | Los dos casos correctos | [`concurrencia-2026-12-13.txt`](evidencias/concurrencia-2026-12-13.txt) |
| Emulador Android | Cuatro rondas; <!--d:cifras.capturasEmulador-->119<!--/d--> capturas; logcat sin cierres (`FATAL EXCEPTION`) ni ANR de la app. Catorce hallazgos que solo aparecieron en Android: trece corregidos y verificados en el emulador y uno corregido y probado solo en Jest ([INCIDENCIAS.md](INCIDENCIAS.md), sección 2) | [`capturas/android/`](capturas/android/) (<!--d:cifras.capturasAndroid-->46<!--/d--> elegidas) |
| Recorrido en el navegador | <!--d:cifras.capturas-->37<!--/d--> capturas sin errores de la página (antes de las correcciones de Android) | [`capturas/`](capturas/) |
| Celular físico | **Sin hacer** | [Lista de la sección 8](#8-lista-de-comprobación-en-el-celular) |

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
| N6 | GPS | Registrar ubicación; Sensores > Obtener ubicación | Latitud, longitud y precisión | Correcto con una posición simulada de Quito (−0.1807, −78.4678, unos 12 m), también tras rechazar la precisión de Google (captura 22) | Emulador |
| N7 | Permiso de ubicación bloqueado | Negar dos veces | Mensaje y Abrir ajustes | Correcto | Emulador |
| N8 | Acelerómetro | Contar sacudiendo y Actualizar stock | Una unidad por sacudida | Correcto: 3 sacudidas simuladas = 3; el producto pasa de 10 a 3 en PostgreSQL, sin el permiso `ACTIVITY_RECOGNITION` (captura 21) | Emulador (sensor virtual) |
| N9 | Notificación local | Avisos > Probar; enviar una solicitud | Aparece con banner | Correcto, en el canal `default` de la app (captura 07) | Emulador |
| N10 | Push real | Un cliente pide; el administrador recibe "Nuevo pedido" | Llega con la app abierta, en segundo plano y cerrada; tocarla abre Solicitudes | Correcto en los tres casos, canal `default`, con banner (capturas 24 y 25) | Emulador (Laravel → Expo → Firebase) |
| N11 | Push con la lista abierta | Llega un aviso con Solicitudes abierta | La lista se relee sola | Correcto: el pedido nuevo aparece solo en ~1 s (`7be718e`, ronda 4, captura 30) | Emulador + Jest |
| N12 | Avisos con el permiso ya concedido | Abrir Avisos después de entrar | Muestra el permiso concedido | Correcto: "Activo · Los avisos están permitidos en este celular" (`d6fbd72`, ronda 4, captura 29). Mostrar el token ya registrado (`d097b41`): solo Jest | Emulador + Jest |
| N13 | Push al cliente | El administrador marca lista una solicitud con Mis solicitudes abierta | Llega "Tu pedido está listo" y el estado cambia solo | Correcto en ~1 s, canal `default` (ronda 4, captura 31) | Emulador (Laravel → Expo → Firebase) |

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

La colección `docs/postman/ManoDura.postman_collection.json` del backend recorre los 38 endpoints: registra un cliente ficticio, crea un producto, hace pedidos, entrega, cobra, cierra la sesión y limpia. Incluye errores esperados (401, 403, 404, 409).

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

Son cifras de un emulador x86_64 con GPU por software (SwiftShader) en una PC: sirven para comparar versiones, no representan un celular. No se informa la fluidez de los cuadros porque con GPU por software no es representativa. Batería y tiempos en un celular físico: **sin medir**.

## 8. Lista de comprobación en el celular

Con el APK de EAS instalado y el backend publicado y sembrado. Marcar y guardar una captura de cada punto en `capturas/celular/`. Entre paréntesis, lo que ya se vio en el emulador: en el celular falta todo.

- [ ] El APK se instala, muestra el ícono "MP" y abre sin errores (emulador: sí).
- [ ] Ajustes > Apps > Mano Poderosa muestra la versión <!--d:versiones.app-->1.0.0<!--/d-->.
- [ ] Registro de una cuenta nueva; login; Salir (emulador: sí).
- [ ] Cerrar la app desde recientes y abrirla: entra sin pedir la clave (emulador: sí).
- [ ] Los menús y botones no quedan debajo de la barra del sistema; el teclado no tapa los campos (emulador: sí, con gestos y con tres botones).
- [ ] Botón Atrás: vuelve; en un formulario con cambios pregunta antes de salir (emulador: sí).
- [ ] Cliente: pedido con nota; aparece en el administrador (emulador: sí).
- [ ] Modo avión: banda "Sin conexión", pedido "Por enviar"; al quitarlo se envía solo, sin duplicarse (emulador: sí, apagando Wi-Fi y datos).
- [ ] Administrador: avanzar y entregar con código y pago parcial (emulador: sí).
- [ ] Alta de producto con foto de la cámara: la foto se ve en el catálogo del cliente (emulador: sí).
- [ ] Escáner: leer el código de un producto real impreso; si existe en Open Food Facts, propone nombre y foto (emulador: código en escena virtual y escrito a mano).
- [ ] Registrar ubicación con GPS real y Ver en mapa (emulador: posición simulada).
- [ ] Contar sacudiendo el celular de verdad (emulador: sacudidas simuladas).
- [ ] Cliente: subir comprobante; el administrador lo ve y lo aprueba (emulador: sí).
- [ ] Push con dos celulares: "Nuevo pedido" al administrador y "Tu pedido está listo" al cliente (emulador: los dos avisos, de a una cuenta por vez en un solo emulador).
- [ ] Con Solicitudes abierta, la lista se actualiza al llegar una push (emulador: sí).
- [ ] Dos cuentas en el mismo celular: la segunda no ve los datos de la primera (solo Jest).
- [ ] Permisos finales del APK de EAS iguales a los de [`FICHA_TIENDA.md`](FICHA_TIENDA.md), sección 4.
- [ ] Anotar resultados y fallos en [`INCIDENCIAS.md`](INCIDENCIAS.md) y en [`PENDIENTES_EQUIPO.md`](PENDIENTES_EQUIPO.md).
