# Plan de pruebas — Mano Poderosa

Qué se probó, cómo y con qué resultado. Las cifras salen de [`datos.json`](datos.json) y las salidas completas están en [`evidencias/`](evidencias/).

## 1. Cómo se comprobó cada caso

| Forma | Qué significa | Entorno |
|---|---|---|
| **Automática** | Prueba que corre sola y falla si algo cambia | Jest + React Native Testing Library (app); PHPUnit con PostgreSQL real (backend); Newman (colección de Postman) |
| **Navegador** | Recorrido real de la versión web de la app contra Laravel y PostgreSQL, con los datos ficticios de `DemoSeeder` | Microsoft Edge sin ventana, 390 × 844; servidor de PHP local y base propia. Repetible con `scripts/capturas.js` |
| **Pendiente en celular** | No se pudo comprobar sin un Android con el APK | Ver la [lista de comprobación](#8-lista-de-comprobación-en-el-celular) |

El navegador no reemplaza al celular: la cámara, el acelerómetro, SQLite nativo, SecureStore, el botón Atrás y las notificaciones solo existen en Android. En el navegador la app guarda en `localStorage` y la falta de red se simula con el modo sin conexión de Edge.

## 2. Resumen de resultados

Corridas del <!--d:cifras.fechaCorridas-->13 de diciembre de 2026<!--/d--> sobre la rama `feat/entrega-final` de los dos repositorios.

| Conjunto | Resultado | Evidencia |
|---|---|---|
| App, `npm test` | <!--d:cifras.pruebasApp-->327<!--/d--> pruebas en <!--d:cifras.suitesApp-->19<!--/d--> archivos, todas correctas | [`jest-2026-12-13.txt`](evidencias/jest-2026-12-13.txt) |
| App, `npm run lint` | Sin errores | — |
| Backend, `php artisan test` | <!--d:cifras.pruebasBackend-->561<!--/d--> pruebas y <!--d:cifras.comprobacionesBackend-->3105<!--/d--> comprobaciones en <!--d:cifras.archivosPruebaBackend-->20<!--/d--> archivos, 0 fallas | [`phpunit-2026-12-13.txt`](evidencias/phpunit-2026-12-13.txt) |
| Backend, Pint (estilo) | Sin errores | — |
| Postman con Newman | <!--d:cifras.newmanPeticiones-->47<!--/d--> peticiones, <!--d:cifras.newmanComprobaciones-->84<!--/d--> comprobaciones, <!--d:cifras.newmanFallas-->0<!--/d--> fallas | [`newman-2026-12-13.txt`](evidencias/newman-2026-12-13.txt) |
| Concurrencia con 5 servidores | Los dos casos correctos | [`concurrencia-2026-12-13.txt`](evidencias/concurrencia-2026-12-13.txt) |
| Recorrido en el navegador | <!--d:cifras.capturas-->37<!--/d--> capturas sin errores de la página | [`capturas/`](capturas/) |
| Celular Android | **Sin hacer**: no hay APK | [Lista de la sección 8](#8-lista-de-comprobación-en-el-celular) |

Las correcciones de la revisión final (cierre de sesión en el servidor, salida de stock, límite por correo e IP, márgenes y teclado en Android) están <!--d:estado.correcciones-->en la rama fix/revision-final, todavía sin integrar<!--/d-->. Las cifras de este documento son de antes de integrarlas.

## 3. Pruebas unitarias y de integración

### App (Jest)

| Archivo | Tipo | Qué cubre |
|---|---|---|
| `src/utils/*.test.js` | Unitaria | Stock bajo y agotado, estados y totales de solicitudes, códigos de barras (EAN-8, EAN-13, UPC-A, UPC-E, dígito verificador), validaciones de cuenta y producto |
| `src/services/api.test.js` | Unitaria | Token Bearer, errores del servidor, sin red, tiempo agotado, 401 tardío de otra cuenta, respuesta que no es JSON |
| `src/services/mapeos.test.js`, `tienda.test.js`, `sesion.test.js` | Unitaria con `fetch` simulado | Conversión de datos, cada operación contra el servidor, sesión guardada, registro push |
| `src/services/openFoodFacts.test.js` | Unitaria | Producto encontrado, no encontrado, sin nombre, HTML en vez de JSON, tiempo agotado, límite de consultas, códigos internos |
| `src/services/baseDatos.test.js` | Integración con SQLite de Node | Copia, cola, carrito y perfil por cuenta; la misma batería para la versión nativa y la web |
| `src/services/sincronizacion.test.js` | Integración | Envío de la cola de a una, reintentos con espera creciente, rechazos, respuesta perdida |
| `src/pruebas/sinConexion.test.js` | Integración de la app completa | Pedir sin red, reconexión, respuesta perdida, cierre a mitad del envío, 401, dos cuentas en el mismo celular |
| `App.test.js`, `src/pruebas/inventario.test.js`, `src/screens/LoginScreen.test.js` | Interfaz (React Native Testing Library) | Entrar y salir, enviar, editar, entregar, CRUD de productos, escáner con cada permiso, botón Atrás, deslizar para actualizar, doble toque |
| `src/pruebas/rendimiento.test.js` | Rendimiento | Cuenta los redibujos de las filas (sección 7) |

Ninguna prueba de la app sale a internet: el servidor y Open Food Facts se simulan.

### Backend (PHPUnit)

Todas usan PostgreSQL real en una base aparte que se vacía en cada corrida. Destacan:

| Archivo | Qué cubre |
|---|---|
| `AuthTest` | Registro, login, roles, límite de intentos, mismo costo con correo inexistente |
| `ProductosTest`, `CodigoBarrasTest` | CRUD, stock que no baja de 0, código único entre productos activos |
| `ReservasTest`, `EntregasTest` | Ciclo de vida, código de retiro, formas de pago, deuda que cuadra con los movimientos |
| `ReservasIdempotentesTest` | La misma `claveIdempotencia` devuelve la reserva original y descuenta una vez |
| `ReservasConcurrenciaTest`, `PagosConcurrenciaTest`, `ReservasIdempotentesConcurrenciaTest` | Bloqueo de filas con transacciones simultáneas |
| `ArchivosTest`, `PagosTest` | Tipos y tamaños permitidos, archivos privados, aprobar y rechazar |
| `ErroresBaseDatosTest`, `InfraestructuraTest`, `EsquemaTest` | Registros sin datos personales, CORS, restricciones de la base |
| `PostmanTest` | La colección cubre las mismas rutas que `route:list` |

## 4. Casos de prueba funcionales

Resultado obtenido el <!--d:cifras.fechaCorridas-->13 de diciembre de 2026<!--/d-->, salvo donde se indica otro informe. "Captura" remite a [`capturas/`](capturas/).

### Sesión y registro

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| S1 | Login correcto | Correo y clave de una cuenta demo, Ingresar | Entra al menú de su rol | Correcto (cliente y administrador) | Navegador, Automática |
| S2 | Clave incorrecta | Correo válido, clave equivocada | "Correo o contraseña incorrectos", sigue en el login | Correcto (captura 02) | Navegador, Automática (Newman 401) |
| S3 | Registro con datos inválidos | Correo sin dominio, teléfono de 3 dígitos, clave de 3, confirmación distinta | Un mensaje bajo cada campo, nada se envía | Correcto (captura 04) | Navegador, Automática |
| S4 | Registro correcto | Datos válidos, Crear cuenta | Entra como cliente sin solicitudes | Correcto (capturas 03 y 16) | Navegador |
| S5 | Sesión guardada | Cerrar y abrir la app | Entra sin pedir la clave, con la copia local | Correcto en Jest | Automática; **pendiente en celular** |
| S6 | Cerrar sesión | Salir | Vuelve al login y borra la copia de esa cuenta | Correcto en Jest | Automática; revocar el token en el servidor: <!--d:estado.correcciones-->en la rama fix/revision-final, todavía sin integrar<!--/d--> |
| S7 | Rol sin permiso | Un cliente intenta crear un producto | 403 `PROHIBIDO` | Correcto | Automática (Newman, PHPUnit) |

### Cliente

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| C1 | Catálogo | Entrar como cliente | 15 productos con foto, precio y disponibles | Correcto (captura 05) | Navegador |
| C2 | Enviar solicitud | Agregar 1 arroz y 2 atunes, nota, Enviar | Pendiente con código de 4 dígitos, total $5.30; stock descontado | Correcto: reserva 11 en PostgreSQL con su `clave_idempotencia` (capturas 06 y 07) | Navegador + consulta a la base |
| C3 | Editar y cancelar | Editar una Pendiente; cancelar | Stock ajustado o devuelto | Correcto | Automática (Jest, PHPUnit, Newman) |
| C4 | Límite de crédito | Cliente con deuda mayor al límite pide | 409 `LIMITE_CREDITO_SUPERADO`, mensaje en el carrito | Correcto | Automática |
| C5 | Mi cuenta | Abrir Mi cuenta como María | Deuda $36.70 de $40, comprobante por aprobar, movimientos | Correcto (capturas 08 y 09) | Navegador |
| C6 | Subir comprobante | Elegir foto, monto, Enviar | Queda "Por aprobar"; la deuda no cambia | Correcto por API | Automática (Newman, PHPUnit); **foto desde la galería: pendiente en celular** |

### Administrador

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| A1 | Inicio | Entrar como administrador | Contadores, comprobantes por aprobar, valor del inventario, stock bajo | Correcto (captura 18) | Navegador |
| A2 | Avanzar y entregar | Pendiente → En preparación → Lista; código incorrecto; código correcto con pago parcial | 409 `CODIGO_INCORRECTO`; luego Entregada, cargo y pago registrados | Correcto | Automática (Newman, PHPUnit); formulario en navegador (captura 20) |
| A3 | Crear producto con datos inválidos | Código con dígito verificador malo, sin nombre, precio 0 | Mensaje en cada campo | Correcto (captura 22) | Navegador |
| A4 | Crear producto | Código 5449000000996, nombre y foto sugeridos, precio 0.75, stock 24 | Producto con código y foto subida | Correcto: fila en `productos` con `imagen_url` en `/api/v1/archivos/…` (capturas 24 a 26) | Navegador + consulta a la base |
| A5 | Editar producto | Cambiar precio a 0.80 | Un solo PATCH con el precio | Correcto: precio 0.80 en la base (captura 27) | Navegador + consulta a la base |
| A6 | Eliminar producto | Eliminar, confirmar | Baja lógica: `activo = false`; las solicitudes lo conservan | Correcto (capturas 28 y 29) | Navegador + consulta a la base |
| A7 | Código repetido | Crear otro producto con un código en uso | 409 `CODIGO_BARRAS_EN_USO` en el campo | Correcto | Automática (Newman, PHPUnit, Jest); navegador en el informe A4 |
| A8 | Clientes y detalle | Abrir Clientes y a María | Deuda, límite, cargo y ajuste | Correcto (capturas 32 y 33) | Navegador |
| A9 | Aprobar y rechazar comprobantes | Aprobar uno; rechazar otro con motivo | Aprobado baja la deuda; rechazado guarda el motivo | Correcto | Automática (Newman, PHPUnit); pantalla en navegador (captura 34) |
| A10 | Stock con − y + | Tocar − dos veces rápido | Se aplican las dos | Correcto en Jest | Automática; **pendiente en celular** |

### Capacidades nativas y API de terceros

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| N1 | Escáner con cámara | Escanear un código real | Abre el producto o el alta con el código | Solo con cámara simulada en Jest. En el navegador la cámara estaba bloqueada y la app lo explicó (captura 23) | Automática; **pendiente en celular** |
| N2 | Permiso de cámara denegado | Negar el permiso | Explica y ofrece Abrir ajustes o escribir el código | Correcto en Jest | Automática; **pendiente en celular** |
| N3 | Open Food Facts encuentra el producto | Código 5449000000996 | Propone "Coca-Cola Original 330 ml" y su foto | Correcto, con el servicio real (captura 24) | Navegador |
| N4 | Open Food Facts sin el producto, sin red o lento | Código inexistente; sin red; más de 8 s | Mensaje claro; el alta sigue a mano | Correcto en Jest | Automática |
| N5 | GPS | Sensores > Obtener ubicación | Latitud, longitud y precisión | Correcto con una posición simulada de Quito (captura 31) | Navegador; **GPS real pendiente en celular** |
| N6 | Acelerómetro | Contar sacudiendo el celular | Suma una unidad por sacudida | Correcto en Jest; en el navegador pide el permiso (captura 30) | Automática; **pendiente en celular** |
| N7 | Notificación local | Avisos > Probar notificación local | Aparece en la barra del celular | No se puede en web (captura 35) | **Pendiente en celular** |
| N8 | Push real | Un cliente pide; el administrador recibe "Nuevo pedido" | Llega al celular del administrador | No probado | **Pendiente en celular** (necesita el APK con Firebase) |

### Sin conexión y errores

| ID | Caso | Pasos | Esperado | Obtenido | Cómo |
|---|---|---|---|---|---|
| O1 | Abrir sin red | Cortar la red con la sesión abierta | Banda "Sin conexión · datos del …" y la última copia | Correcto (captura 11) | Navegador |
| O2 | Pedir sin red | Armar un pedido y enviarlo sin red | Queda "Por enviar" con su total estimado | Correcto (capturas 12 y 13) | Navegador |
| O3 | Vuelve la red | Reconectar | Se envía sola, una sola reserva | Correcto: reserva 12 en la base con su clave (captura 14) | Navegador + consulta a la base |
| O4 | Rechazo al sincronizar | Pedir sin red un producto que la tienda agota antes de que vuelva la red | "No aceptada" con el motivo; Pasar al carrito o Descartar | Correcto (captura 15) | Navegador |
| O5 | Respuesta perdida | El servidor guarda pero la respuesta no llega; la app reintenta | Una sola reserva, stock descontado una vez | Correcto: tres envíos, una reserva (informe A3, con un proxy que cortaba la respuesta) | Navegador (informe A3), Automática |
| O6 | Servidor caído al entrar | Login correcto, lecturas rechazadas | Mensaje con Reintentar y Salir | Correcto (captura 17) | Navegador |
| O7 | Escribir sin conexión en el administrador | Editar o aprobar sin red | Explica que necesita conexión y conserva lo escrito | Correcto (informe A4) | Navegador (informe A4) |
| O8 | Dos cuentas en el mismo celular | Salir con pedidos en cola y entrar con otra cuenta | La otra cuenta no ve ni envía la cola ajena | Correcto en Jest | Automática; **pendiente en celular** |
| O9 | Modo avión real | Repetir O1 a O3 en un Android | Igual que en el navegador | No probado | **Pendiente en celular** |

### Interfaz

| ID | Caso | Esperado | Obtenido | Cómo |
|---|---|---|---|---|
| U1 | Estado vacío | Mensaje y qué hacer | Correcto (captura 16) | Navegador |
| U2 | Pantalla ancha (820 px) | Contenido en una columna centrada de 680 px | Correcto (capturas 36 y 37) | Navegador |
| U3 | 320 y 768 px | Sin desbordes; controles de 44 px o más | Correcto, medido por script (informe A4) | Navegador (informe A4) |
| U4 | Botón Atrás de Android | Vuelve a la pantalla anterior; pregunta si hay cambios sin guardar | Correcto en Jest | Automática; **pendiente en celular** |
| U5 | Barras del sistema y teclado en Android | Nada queda debajo de la barra ni del teclado | Corrección <!--d:estado.correcciones-->en la rama fix/revision-final, todavía sin integrar<!--/d--> | **Pendiente en celular** |

## 5. Concurrencia

Dos usuarios que tocan lo mismo a la vez no deben dejar el stock negativo ni duplicar pedidos.

- **PHPUnit:** `ReservasConcurrenciaTest`, `PagosConcurrenciaTest` y `ReservasIdempotentesConcurrenciaTest` abren transacciones simultáneas sobre PostgreSQL y comprueban el bloqueo de filas (`SELECT … FOR UPDATE`).
- **Procesos reales:** `scripts/prueba-concurrencia.php` del backend, con cinco servidores de PHP sobre la misma base. Salida del <!--d:cifras.fechaCorridas-->13 de diciembre de 2026<!--/d-->:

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

Salida completa: [`concurrencia-2026-12-13.txt`](evidencias/concurrencia-2026-12-13.txt). El informe del backend registra que, al quitar el índice único, el caso 2 creó 4 reservas para la misma clave: la prueba detecta el error.

## 6. Postman y Newman

La colección `docs/postman/ManoDura.postman_collection.json` del backend es un recorrido completo: registra un cliente ficticio, crea un producto, hace pedidos, entrega, cobra y limpia. Incluye errores esperados (401, 403, 404, 409).

```bash
npx newman@6 run docs/postman/ManoDura.postman_collection.json --working-dir docs/postman \
  --env-var baseUrl=http://localhost:8000 \
  --env-var "adminCorreo=$ADMIN_CORREO" --env-var "adminClave=$ADMIN_CLAVE"
```

Resultado: <!--d:cifras.newmanPeticiones-->47<!--/d--> peticiones, <!--d:cifras.newmanComprobaciones-->84<!--/d--> comprobaciones, <!--d:cifras.newmanFallas-->0<!--/d--> fallas. No se importó en la aplicación de escritorio de Postman: solo se ejecutó con Newman. Los reportes `json` y `html` de Newman incluyen tokens y no se usan como evidencia.

## 7. Rendimiento

Medido en Jest con `src/pruebas/rendimiento.test.js` (`MEDIR=1` imprime los valores): 100 productos, contando cuántas filas se vuelven a dibujar. Son redibujos en Jest, no tiempos en un celular.

| Acción | Antes | Después |
|---|---|---|
| Agregar al carrito | 10 | 1 |
| Escribir 3 letras en el alta de producto | 30 | 0 |
| Sumar 1 al stock, con recarga | 10 | 1 |
| Escribir un código de 4 dígitos | 40 | 4 |

Lo logran las filas con `memo`, las funciones estables y `mantenerIguales`, que conserva los objetos que no cambiaron. Otras optimizaciones: las capturas de esta carpeta bajaron de 3,4 MB a 1,4 MB con `scripts/optimizar-png.py`. Tiempos de arranque y consumo en un celular: **sin medir**.

## 8. Lista de comprobación en el celular

Con el APK instalado y el backend publicado y sembrado. Marcar y guardar una captura de cada punto en `capturas/celular/`.

- [ ] El APK se instala, muestra el ícono "MP" y abre sin errores.
- [ ] Ajustes > Apps > Mano Poderosa muestra la versión <!--d:versiones.app-->1.0.0<!--/d-->.
- [ ] Registro de una cuenta nueva; login; Salir.
- [ ] Cerrar la app desde recientes y abrirla: entra sin pedir la clave.
- [ ] Los menús y botones no quedan debajo de la barra del sistema; el teclado no tapa los campos (login, registro, código de retiro, nota).
- [ ] Botón Atrás: vuelve a la pantalla anterior; en el formulario con cambios pregunta antes de salir.
- [ ] Cliente: pedido con nota; aparece en el administrador.
- [ ] Modo avión: banda "Sin conexión", pedido "Por enviar"; al quitar el modo avión se envía solo, sin duplicarse.
- [ ] Administrador: avanzar y entregar con código y pago parcial; la deuda sube.
- [ ] Alta de producto con foto de la cámara: la foto se ve en el catálogo del cliente.
- [ ] Escáner: permiso pedido en español; leer el código de un producto real; si existe en Open Food Facts, propone nombre y foto.
- [ ] Escáner con el permiso negado: ofrece Abrir ajustes y escribir el código.
- [ ] Registrar ubicación de un producto (permiso de ubicación) y Ver en mapa.
- [ ] Contar sacudiendo: suma unidades y actualiza el stock.
- [ ] Cliente: subir comprobante desde la galería; el administrador lo ve y lo aprueba.
- [ ] Avisos: notificación local de prueba.
- [ ] Push: con dos celulares, un pedido del cliente avisa "Nuevo pedido" al administrador; "Pedido listo" llega al cliente.
- [ ] Dos cuentas en el mismo celular: la segunda no ve los datos de la primera.
- [ ] Anotar resultados y fallos en [`INCIDENCIAS.md`](INCIDENCIAS.md) y en [`PENDIENTES_EQUIPO.md`](PENDIENTES_EQUIPO.md).
