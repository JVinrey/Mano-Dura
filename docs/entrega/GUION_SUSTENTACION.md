# Guion de la sustentación — Mano Poderosa

Preparación, demostración paso a paso, plan B y preguntas probables. La demostración cubre los diez puntos de la sección 6 de la guía, marcados como **[G1]** a **[G10]**.

## 1. Preparación

### Una semana antes

- [x] Backend publicado en Render con su base en Neon (pasos en el README del backend). Hoy: <!--d:estado.backendPublicado-->Sí. https://mano-dura-api-laravel.onrender.com (Render, plan gratuito, región Oregón) con PostgreSQL 17 en Neon (región us-east-2), desplegado desde main ca640bf. /salud responde y los datos de demostración se sembraron el 14/12/2026. El plan gratuito se duerme tras 15 minutos sin uso.<!--/d-->
- [x] APK compilado con `--profile preview`, con `EXPO_PUBLIC_API_URL` apuntando al backend publicado y la variable `GOOGLE_SERVICES_JSON` cargada en EAS. Hoy: <!--d:estado.apk-->Sí. APK de EAS (perfil preview) compilado el 14/12/2026 desde main 2c8a8f6: apunta solo al servidor publicado e incluye la configuración de Firebase. El equipo lo probó en un celular Android físico contra Render en diciembre de 2026. Antes, APK de prueba compilados localmente con Gradle se probaron en un emulador Android 16: contra el servidor local (rondas 1 a 4, 6 y 7) y contra el servidor publicado (ronda 5).<!--/d-->
- [ ] APK instalado en **dos celulares**: uno con la cuenta del administrador y otro con una cuenta de cliente (para mostrar las push).
- [ ] Dejar listo el **respaldo en el emulador** (sección 3): el APK del perfil `demo` instalado en un emulador Android 16 de la PC, con el backend local sembrado. Ya se probó así en seis rondas.
- [x] Probar en un celular físico con la [lista del celular](PLAN_DE_PRUEBAS.md#8-lista-de-comprobación-en-el-celular) como guía (hecho por el equipo en diciembre de 2026).
- [ ] Repartir las partes entre los integrantes (sección 5) y ensayar una vez con reloj.

### Dos o tres días antes: sembrar la demostración

Las solicitudes activas que crea `DemoSeeder` **vencen unos 8 días después de sembrar**. Si se siembra antes, el día de la presentación aparecerán como Vencidas. La base publicada se sembró el 14/12/2026 (15 productos, tres clientas demo y productos con fecha de vencimiento): si la presentación es después del 21/12, volver a sembrar.

```bash
# Desde una PC, con la cadena de conexión DIRECTA de Neon (el plan gratuito de Render no tiene consola)
DB_URL="<cadena de Neon sin ?sslmode>" DB_SSLMODE=verify-full DB_SSLROOTCERT=system \
DEMO_CLAVE="<clave de las cuentas demo>" APP_ENV=production \
php artisan db:seed --class=DemoSeeder --force
```

- En producción `DemoSeeder` exige que el administrador ya exista (lo crea el arranque del contenedor con `ADMIN_CORREO` y `ADMIN_CLAVE`).
- Es mejor una base solo para la demostración: en la publicada los movimientos de la cuenta no se pueden borrar.
- La clave de las cuentas demo no se escribe en diapositivas ni capturas.

### El día anterior

- [ ] Consultar el producto real que se va a escanear en Open Food Facts. El código usado en las pruebas es `5449000000996` (Coca-Cola Original 330 ml): llevar esa lata, comprobar que el código impreso coincide y abrir antes `https://world.openfoodfacts.org/api/v3/product/5449000000996.json`. Una vez tardó entre 6 y 9 s y la app espera 8 s como máximo; la segunda consulta es inmediata.
- [ ] Cargar los celulares, desactivar el ahorro de batería para la app y dejar el permiso de notificaciones concedido.
- [ ] Tener abierto el SQL de Neon (o `psql`) con las consultas de la sección 2.

### 15 minutos antes

- [ ] **Despertar Render:** abrir https://mano-dura-api-laravel.onrender.com/salud en el navegador **un minuto antes** de empezar, y otra vez si pasaron 15 minutos sin uso: el plan gratuito se duerme y tarda cerca de un minuto en volver. Si la app lo encuentra dormido dice "Despertando el servidor, puede tardar hasta un minuto…": no es un error. El primer login tarda unos 4 s.
- [ ] Entrar primero con el **administrador**: el primer ingreso del día dispara el aviso "Productos por vencer" (paso 11).
- [ ] Entrar en los dos celulares para que la primera carga ya esté hecha.
- [ ] Wi-Fi o datos móviles funcionando; saber cómo activar el modo avión rápido.

## 2. Demostración paso a paso (unos 17 minutos)

| # | Quién | Paso | Qué decir | Guía |
|---|---|---|---|---|
| 1 | Vinces Reyes Josué | Mostrar el APK instalado (ícono "MP") y abrirlo. Ajustes > Apps > Mano Poderosa: versión y permisos | "Es un APK de EAS, perfil preview. Los permisos se piden solo al usarlos" | G1, G10 |
| 2 | Alonzo Vinces Joustin | En el celular del cliente: Crear cuenta con un correo nuevo; mostrar un error de validación primero (correo sin @) | "La app valida antes de enviar, y Laravel vuelve a validar con Form Requests" | G2, G8 |
| 3 | | Salir y volver a entrar con la cuenta demo de María | "El token se guarda cifrado con SecureStore. Salir lo borra" | G2 |
| 4 | Pico Quijije Ruddy | Cliente: Catálogo, agregar productos, nota, Enviar. Ver Mis solicitudes con el código de 4 dígitos | "Al enviar, el servidor aparta el stock en una transacción" | G3, G4 |
| 5 | | En PostgreSQL: `select id, estado, codigo is not null from reservas order by id desc limit 3;` | "Esto es la base real, no datos en la app" | G4, G5 |
| 6 | Vinces Reyes Josué | Celular del administrador: llega el aviso push "Nuevo pedido"; tocarlo abre Solicitudes | "Laravel lo envía con la API de Expo, que lo entrega por Firebase. Ya lo demostramos de punta a punta en un emulador" | Bono |
| 7 | | Inicio (dashboard), Solicitudes: avanzar a En preparación y a Lista. El cliente recibe "Tu pedido está listo" | "El administrador no ve el código: se lo dicta el cliente" | G3 |
| 8 | | Entregar con un código incorrecto (error), luego el correcto con pago Parcial | "La deuda no se guarda como número: se suman los movimientos" | G4, G8 |
| 9 | Alonzo Vinces Joustin | Inventario > + Nuevo > Escanear la lata. Open Food Facts propone nombre y foto. Precio, stock, Registrar ubicación, Agregar | "Cámara y GPS con permisos en español. Si Open Food Facts falla, el alta sigue a mano" | G6, G8, G4 |
| 10 | | Editar el precio; después Eliminar con confirmación. Mostrar `select nombre, precio, activo from productos order by id desc limit 1;` | "Es una baja lógica: las solicitudes viejas conservan el producto" | G4 |
| 11 | Choez Suárez Johan | Celular del administrador: el aviso "Productos por vencer" que llegó al entrar; tocarlo abre Inventario > Por vencer (Vencido, Vence mañana, Vence en 3 días). Editar un producto: fecha con el calendario y stock mínimo; mostrar Por reponer | "Una vez por día el servidor avisa al administrador; si todavía no hay un celular registrado, el aviso espera a que se registre. A cada cliente le avisa una vez antes de que venza su pedido" | G3, G6 |
| 12 | | Inicio: gráfico de los últimos 7 días; tocar un día; entregar un pedido y volver a Inicio | "Vendido incluye lo fiado; el gráfico se relee después de cada cambio" | G3 |
| 13 | | Inventario > Contar stock: sacudir el celular tres veces y Actualizar stock | "Acelerómetro: fuerza mayor a 1,8 g suma una unidad" | G6 |
| 14 | Cobeña Naranjo Alan | Cliente: activar el modo avión. Banda "Sin conexión", armar un pedido: queda "Por enviar". Quitar el modo avión: se envía solo | "Se guarda en SQLite con una clave única; aunque se repita el envío, el servidor no lo duplica" | G7 |
| 15 | | Mostrar en el navegador la dirección de un endpoint protegido sin token: 401 en JSON | "Rutas protegidas con Sanctum y por rol" | G5, G8 |
| 16 | Choez Suárez Johan | Mostrar la colección de Postman o la salida de Newman y la tabla de endpoints del informe | "<!--d:derivados.endpointsIntegrados-->40<!--/d--> endpoints, cada uno con su comprobación" | G5, G9 |
| 17 | | Mostrar las pruebas: `npm test` y `php artisan test` (o su salida guardada) y una incidencia corregida | "<!--d:cifras.pruebasApp-->496<!--/d--> pruebas en la app y <!--d:cifras.pruebasBackend-->691<!--/d--> en el backend" | G9 |
| 18 | | Repositorio, README, informe PDF y ficha de la tienda | "Publicación simulada con permisos justificados y política de privacidad" | G10 |

## 3. Plan B

| Si falla | Hacer | Qué se pierde |
|---|---|---|
| Render no responde | Abrir `/salud` y esperar un minuto (el plan gratuito se duerme). Si sigue caído: backend en la PC (ver abajo), en la misma red Wi-Fi, con el APK del perfil `demo` (acepta `http://`) ya instalado | Nada, si se preparó antes |
| El APK no abre o no hay celular | **Emulador Android en la PC** con el APK del perfil `demo` y el backend local: es el entorno donde se hicieron las rondas de prueba. Proyectar la pantalla del emulador | El acelerómetro y el GPS se simulan; la cámara muestra una escena virtual |
| Tampoco hay emulador | Versión web en la PC contra el backend (`npx expo start --web`) y las capturas de Android del informe | Cámara, acelerómetro, push y criterio 9 |
| Open Food Facts tarda o no tiene el producto | Mostrar que la app lo explica y completar el alta a mano. Tener la captura 20 de Android como respaldo | Solo la sugerencia |
| La cámara no lee el código | Escribir el código en el campo "O escribe el código" | Nada: es el camino previsto |
| No llega la push | Mostrar el aviso local al enviar una solicitud, Avisos > Recibidos, la tabla `push_tokens` y las capturas 24, 38 y 39 del emulador | El bono de push, si no se demuestra en vivo |
| No hay internet en el aula | Datos móviles de un celular como punto de acceso. Sin nada: el modo sin conexión es parte de la demostración | Todo lo que usa el servidor |
| No llega "Productos por vencer" | Ya se envió ese día (llega una vez por día): mostrar Inicio > Por vencer y la captura 38 | Solo el aviso en vivo |
| Los datos quedaron desordenados | Base de demostración nueva y `DemoSeeder` (2 minutos); nunca `migrate:fresh` sobre la base publicada | Unos minutos |
| 429 "Demasiados intentos" | El límite es de 10 rechazos por correo e IP y 300 intentos por IP cada 15 minutos: probar con otra cuenta o esperar | Tiempo |

### Backend en la PC (plan B)

Probado en la PC con Windows durante las rondas en el emulador. Pasos completos en el README del backend, sección "Plan B en una PC".

1. **`php.ini`:** activar opcache (sin él cada petición tardaba 2,5 s y un registro superó los 30 s) e indicar `curl.cainfo` y `openssl.cafile` con un archivo de autoridades: sin ellos ninguna push sale ("cURL error 60").
2. **Sembrar** con las variables en la misma terminal, sin escribirlas en archivos: `ADMIN_CORREO`, `ADMIN_CLAVE` y `DEMO_CLAVE` (`DemoSeeder` falla si falta `DEMO_CLAVE`).
3. `php artisan config:cache` y `php artisan route:cache`; luego `php artisan serve --host 0.0.0.0`.
4. En el celular o el emulador, el APK `demo` compilado con `EXPO_PUBLIC_API_URL=http://<IP-de-la-PC>:8000` (en el emulador, `10.0.2.2` es la PC).

### Después de la entrega

- [ ] **Cambiar la contraseña de la base de Neon** y actualizar `DB_URL` en Render (la cadena de conexión se usó en varias PC para sembrar).
- [ ] **Cambiar la clave de las cuentas demo** (`DEMO_CLAVE`) y la del administrador, o dar de baja la base de demostración.
- Ninguna de esas claves está en los documentos ni en los repositorios: compartirlas solo en persona con quien presenta.

## 4. Preguntas probables

Cada respuesta indica dónde mirar. Todos los integrantes deberían poder contestar todas.

### Arquitectura

**¿Cómo está organizada la app?**
`App.js` solo decide entre carga, login y tienda. El estado vive en hooks por tema (`src/estado/`), los navegadores por rol los unen con las pantallas (`src/navegacion/`), las pantallas solo reciben props (`src/screens/`) y todo lo que habla con afuera está en `src/services/`. Las reglas puras están en `src/utils/` y se prueban sin interfaz.

**¿Y el backend?**
Rutas (`routes/api.php`) → middleware (`auth:sanctum`, `rol:admin`) → controladores (`app/Http/Controllers/Api`) → Form Requests (validación) → servicios (`app/Services`, reglas y transacciones) → modelos Eloquent → PostgreSQL. Las respuestas salen con Resources (`app/Http/Resources`) y los errores con un formato único `{ error: { codigo, mensaje, detalles } }` (`bootstrap/app.php`).

**¿Por qué no usaron Redux ni Context?**
Entre el navegador y cada pantalla hay un solo nivel: pasar props es directo y fácil de seguir. Un proveedor global agregaría indirección sin ahorrar código. Al cambiar de cuenta, `TiendaAbierta` se monta con otra `key` y React descarta todo el estado: ningún dato pasa de una cuenta a otra.

**¿Por qué no Expo Router?**
La navegación es pequeña (cuatro o cinco pestañas por rol) y necesitaba un historial propio para el botón Atrás de Android con formularios que preguntan antes de salir. Está en `useHistorial.js` y `useBotonAtras.js`.

### Sesión y Sanctum

**¿Cómo funciona el login?**
`POST /auth/login` compara la clave con su hash bcrypt (`AuthServicio::iniciarSesion`) y emite un token personal de Laravel Sanctum. El token es un texto opaco (`12|Xy…`), no un JWT: el servidor guarda solo su hash SHA-256 en `personal_access_tokens` y lo busca en cada petición. Vence a los 7 días (`config/sanctum.php`) y una tarea diaria borra los vencidos.

**¿Dónde guarda el token la app?**
En SecureStore (cifrado por el sistema), nunca en SQLite ni en `localStorage`. `api.js` lo envía como `Authorization: Bearer …`. Un 401 cierra la sesión y vuelve al login; si es la respuesta tardía de otra cuenta, se ignora (`api.js`, `pedir`).

**¿Qué pasa al cerrar sesión?**
La app llama a `POST /auth/logout`, que borra el token en el servidor y da de baja el celular para los avisos; después borra el token, la copia local y el perfil de esa cuenta. Se comprobó en la base desde el emulador. Si se sale sin red, la app sale igual y deja la revocación pendiente: la reenvía con ese token al volver la red, al abrirse o al entrar otra vez, hasta que el servidor responda 204 o 401 (como mucho 7 días, cuando el token vence). Estado: <!--d:estado.cierrePendiente-->probado en Jest y en el emulador (ronda 4)<!--/d-->.

**¿Por qué el login con un correo inexistente tarda lo mismo?**
Para no revelar qué correos tienen cuenta: con un correo inexistente igual se calcula un hash (`AuthServicio`). Una prueba cuenta las operaciones bcrypt.

### Roles y seguridad

**¿Cómo se protegen las rutas por rol?**
Con el middleware `ExigirRol` (`rol:admin` o `rol:cliente`) en `routes/api.php`. Ocultar botones en la app no es seguridad: aunque alguien llame a la API a mano, el servidor responde 403. Un cliente que pide algo de otro recibe 404, para no revelar que existe.

**¿El administrador ve el código de retiro?**
No. `ReservaResource` solo lo incluye para el cliente dueño. Así el código prueba que quien retira es el cliente.

**¿Dónde están las claves?**
En variables de entorno del servidor (`.env`, Render), nunca en el código. En la app solo hay `EXPO_PUBLIC_API_URL`, que no es secreta: todo lo `EXPO_PUBLIC_*` queda dentro del APK. `google-services.json` llega a EAS como variable secreta de tipo archivo. Una limitación conocida: ese archivo quedó en el historial de Git (incidencia A15).

**¿Qué más protege la API?**
Validación de cada entrada (Form Requests), límite de intentos de login y registro, rechazo de JSON mal formado y del carácter nulo, archivos de hasta 5 MB verificando su firma, comprobantes privados, registros de errores sin datos personales, y conexión a PostgreSQL con certificado verificado en producción.

### Transacciones y bloqueo de filas

**¿Qué pasa si dos clientes piden la última unidad a la vez?**
El stock se descuenta con un `UPDATE` condicional (`StockServicio::aplicarDelta`): `SET stock = stock + delta WHERE id = ? AND stock + delta >= 0`. PostgreSQL bloquea la fila mientras actualiza; el segundo espera, vuelve a evaluar la condición y no encuentra stock. Además la base tiene `CHECK (stock >= 0)`. Se probó con cinco procesos: un 201, cuatro 409 y stock final 0 (`scripts/prueba-concurrencia.php`).

**¿Para qué sirven las transacciones?**
Para que una operación quede completa o no quede nada. Crear una reserva aparta el stock de todos sus productos: si uno no alcanza, se revierte todo (`ReservasServicio::apartar`). Entregar registra el estado, el cargo y el pago juntos.

**¿Dónde usan `lockForUpdate`?**
Al avanzar, cancelar, editar y entregar una reserva (`obtenerAutorizada` con `bloquear: true`), al revisar un pago y al registrar con el teléfono de un cliente de mostrador. Así dos administradores no entregan dos veces la misma reserva. El orden de bloqueo es siempre el mismo (primero la reserva, después los productos por id) para evitar bloqueos mutuos. El vencimiento usa `FOR UPDATE SKIP LOCKED`: salta las reservas que otra petición tiene tomadas.

**¿Cómo se evita que dos reservas activas tengan el mismo código?**
Índice único parcial `idx_reservas_codigo_activo` solo sobre las activas; si choca, se reintenta con otro código.

**¿Por qué la deuda no es un número en la tabla clientes?**
Porque se calcula sumando el libro de `movimientos` (cargos, pagos y ajustes). Un disparador de PostgreSQL impide modificar o borrar movimientos: los errores se corrigen con un ajuste y queda el historial.

### Idempotencia y cola

**¿Qué es la clave de idempotencia?**
Un UUID que la app genera para cada pedido y guarda antes del primer envío. Si el servidor ya tiene una reserva de ese cliente con esa clave, responde 200 con la original, sin apartar stock ni avisar otra vez; la primera vez responde 201. Lo garantiza un índice único `(cliente_id, clave_idempotencia)`: si dos envíos llegan a la vez, el segundo choca con el índice, su transacción se revierte y recibe la reserva existente (`ReservasServicio::crear`).

**¿Por qué hace falta?**
Porque una respuesta puede perderse después de que el servidor guardó. Sin la clave, al reintentar se duplicaría el pedido. Se probó con un proxy que cortaba la respuesta: tres envíos, una reserva.

**¿Cómo funciona la cola?**
`src/services/sincronizacion.js`. Todo pedido, también con conexión, se guarda primero en la tabla `cola` de SQLite y después se envía. Se envía de a uno, del más antiguo al más nuevo; un turno a nivel de módulo evita dos envíos a la vez. Antes de cada intento se marca "incierta": si la app se cierra ahí, al abrirla se sabe que la tienda pudo haberlo recibido. Un 201 o 200 lo saca de la cola; un 4xx lo deja "No aceptada" con su motivo; sin red, 5xx, 429 o 401 lo dejan pendiente y se reintenta a los 5 s, 10 s, 20 s… hasta 5 minutos, y también al volver la red o la app.

### Offline-first

**¿Qué guarda el celular?**
SQLite (`src/services/baseDatos.js`): la última copia de lo que respondió el servidor (`cache`), los pedidos por enviar (`cola`), el carrito (`borradores`) y el perfil local (`perfiles`), todo separado por cuenta.

**¿Qué se puede hacer sin conexión?**
Ver la última copia con su fecha y armar pedidos nuevos. Lo demás (editar, cancelar, comprobantes, administrar) exige conexión y lo dice antes, sin perder lo escrito. El servidor sigue siendo la fuente de verdad: al volver la red, la app envía la cola y vuelve a leer.

**¿Y si cambian el precio o el stock mientras el pedido espera?**
El total de la cola es "estimado". El servidor decide al recibirlo: si ya no hay stock, el pedido queda "No aceptada" con el motivo, y se puede pasar al carrito para corregirlo.

**¿Dos personas en el mismo celular?**
Cada cuenta tiene su copia, su cola y su carrito. Al salir se borra la copia; la cola queda guardada para cuando esa persona vuelva a entrar, y nadie más la ve ni la envía.

### Hooks y estado

**¿Qué hace `useDatosTienda`?**
Lee productos, solicitudes y, según el rol, cuenta, clientes y comprobantes. Muestra la copia local en el acto y pide la nueva a la vez. Cada recarga lleva un número: si una respuesta vieja llega después de una nueva, se descarta.

**¿Y `useEscritura`?**
Es el camino de toda escritura: bloquea los botones, llama al servidor, avisa el resultado y recarga. Distingue "guardado" de "guardado, pero no se pudo actualizar la lista", para que nadie repita algo que sí se guardó.

**¿Cómo optimizaron las listas?**
`FlatList` con filas `memo`, funciones estables (`useFuncionEstable`) y `mantenerIguales`, que conserva los objetos que no cambiaron. Agregar al carrito pasó de 10 filas redibujadas a 1 (`src/pruebas/rendimiento.test.js`).

### Capacidades nativas y API de terceros

**¿Qué capacidades nativas usan y para qué?**
Cámara (fotos de productos y comprobantes, y lector de códigos con `expo-camera`), GPS (`expo-location`, ubicación del producto en el depósito), acelerómetro (`expo-sensors`, contar unidades sacudiendo el celular), notificaciones (`expo-notifications`), SQLite y SecureStore. Cada permiso se pide al usarlo y, si se niega, la app explica qué hacer.

**¿Por qué Open Food Facts?**
Porque cargar productos a mano es lento. Al escanear un código desconocido, la app consulta su API v3 (pública, sin clave) y propone nombre y foto; la persona revisa antes de guardar. Solo viaja el código de barras, nunca el token de la tienda (`openFoodFacts.js` no usa `api.js`). Tiene tiempo máximo de 8 s, un tope propio de 10 consultas por minuto y no consulta códigos internos de la tienda (empiezan con 2). La foto se descarga y se sube al servidor propio.

**¿Por qué no sirve Expo Go?**
Porque la app usa módulos nativos que Expo Go no trae y, desde el SDK 53, Expo Go para Android no recibe push remotas. Hace falta una development build o el APK.

### Pruebas

**¿Cómo probaron?**
App: <!--d:cifras.pruebasApp-->496<!--/d--> pruebas en Jest, incluidas pruebas de interfaz con React Native Testing Library y la app sin conexión sobre un SQLite real. Backend: <!--d:cifras.pruebasBackend-->691<!--/d--> pruebas en PHPUnit contra PostgreSQL, con pruebas de concurrencia. API: Newman con <!--d:cifras.newmanComprobaciones-->104<!--/d--> comprobaciones. Además, tres rondas con el APK en un emulador Android 16 contra Laravel y PostgreSQL, comprobando cada acción en la base, y recorridos en el navegador. Detalle: [PLAN_DE_PRUEBAS.md](PLAN_DE_PRUEBAS.md).

**¿Qué fallos aparecieron solo en Android?**
Veinte hallazgos que ni Jest ni el navegador mostraban ([INCIDENCIAS.md](INCIDENCIAS.md), sección 2). El más grave: el administrador no veía ninguna captura de comprobante porque `Image` de React Native 0.86 en Android ignora los encabezados si la fuente no es una lista; la imagen se pedía sin token y el servidor respondía 404. Otro: el GPS fallaba si se rechazaba la precisión de Google. Por eso la prueba en un dispositivo es imprescindible.

**¿Probaron en un celular?**
Sí. Las rondas detalladas se hicieron en un emulador Android 16 y, en diciembre de 2026, el equipo probó el APK de EAS (perfil preview) en un celular físico contra Render: el flujo principal de cliente y administrador funcionó. Las capturas de la documentación son del emulador.

**¿Cómo funcionan los avisos de vencimiento?**
Cada producto puede tener fecha de vencimiento y stock mínimo. Una vez por día el servidor avisa al administrador de lo que vence pronto o ya venció; se dispara al consultar productos y con una tarea programada. Si no hay ningún celular registrado no marca el día: el aviso sale cuando el celular se registra (era el fallo AN15, visto en el emulador). Al cliente le avisa una sola vez antes de que venza su pedido. Lo comprueban `AvisoProductosPorVencerTest`, `AvisoReservaPorVencerTest` y una prueba con dos conexiones a la vez.

**¿Está publicado el backend?**
Sí, en Render (plan gratuito) con PostgreSQL en Neon. El plan gratuito se duerme tras 15 minutos sin uso: por eso la app dice "Despertando el servidor…" y antes de presentar abrimos `/salud`. Render y Neon quedaron en regiones distintas, lo que suma tiempo al login (unos 4 s en frío).

**¿Qué error les costó más?**
Cada integrante explica uno de [INCIDENCIAS.md](INCIDENCIAS.md):

- Choez Suárez Johan: B4, la prueba de bloqueo que no probaba nada.
- Vinces Reyes Josué: A1, las fotos que no subían en Android, y AN1, el comprobante que el administrador no veía.
- Alonzo Vinces Joustin: A13, la respuesta 2xx que no era JSON (por ejemplo, la página de un Wi-Fi público).
- Cobeña Naranjo Alan: A3, los pedidos duplicados al reintentar.
- Pico Quijije Ruddy: A16, el contraste bajo de textos y placeholders.

## 5. Reparto entre integrantes

<!--d:tabla.aportes-->
| Integrante | Aporte |
|---|---|
| Alonzo Vinces Joustin Joshue | Primera integración de la app con la API y sus pruebas (src/services), perfil local del usuario, unificación de la app móvil (PR #1) e identidad de la app: nombre «Mano Poderosa», ícono y textos de presentación. |
| Choez Suárez Johan Franklin | Backend completo en Laravel 13 y PostgreSQL (repositorio mano-poderosa-api: migraciones, servicios, autenticación con Sanctum, pruebas PHPUnit y colección Newman), migración de la app al backend propio, reservas con comprobante, fiados, vencimientos y estadísticas, despliegue en Render con Neon y coordinación de la entrega final. |
| Cobeña Naranjo Alan Joel | Plan de pruebas funcionales (docs/entrega/PLAN_DE_PRUEBAS.md): casos por rol de clienta y administrador, verificación en emulador y celular, registro de capturas y seguimiento de los errores encontrados durante las rondas de prueba (docs/entrega/INCIDENCIAS.md). |
| Pico Quijije Ruddy Paul | Diseño de la experiencia de uso: flujo de pantallas de clienta y administrador, revisión de textos, colores y accesibilidad de la interfaz (docs/entrega/DISENO_UI.md), ficha de la app (FICHA_TIENDA.md) y guion de la sustentación (GUION_SUSTENTACION.md). |
| Vinces Reyes Josué Alexander | Base de la app con Expo y React Native, notificaciones push con Firebase, roles de administrador y clienta con carrito y almacenamiento SQLite, pantalla de consumo de API pública, documentación de configuración de Expo y Firebase, lógica de negocio inicial y configuración de la compilación Android. |
<!--/d-->

Cada integrante presenta los pasos de la sección 2 que corresponden a su aporte y prepara las preguntas de ese tema.
