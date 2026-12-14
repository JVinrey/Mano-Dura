# Evidencias del proceso — Mano Poderosa

Evidencias del desarrollo por unidad y del levantamiento de la necesidad. Todo lo que se afirma aquí se puede comprobar en el historial de Git de los dos repositorios, en sus pull requests y en los documentos citados.

> **Cómo se armó este documento.** Las fechas, autores y mensajes salen de `git log` de la app (<!--d:enlaces.repoApp-->https://github.com/JVinrey/Mano-Dura (rama main)<!--/d-->) y del backend (<!--d:enlaces.repoBackend-->https://github.com/Johan2418/mano-poderosa-api (público; rama main)<!--/d-->) y de la lista de pull requests de GitHub. El repositorio no guarda el calendario de la asignatura ni las observaciones escritas del docente: la correspondencia entre commits y unidades es una **reconstrucción** del equipo, y los campos de observaciones del docente quedan para completar.

## 1. Línea de tiempo

| Fecha | Hito | Evidencia |
|---|---|---|
| 25/10/2026 | Primera versión de la app ("Mano Dura") con notificaciones push, catálogo, inventario, reservas y sensores | App `74f769a` |
| 12/11/2026 | Lógica de negocio v2 (dos roles, fiado) y decisión de usar un backend propio | App `6196fa1` (`docs/LOGICA_DE_NEGOCIO.md`) |
| 04/12/2026 | Roles de administrador y cliente, carrito y SQLite; práctica de API pública; informe de Expo y Firebase | App `6effec8`, `b215b1c`, `c44c68f` |
| 10/12/2026 | Unificación de la app (PR #1), perfil local, sensores; conexión a un backend y pantallas v2 (deuda, comprobantes y clientes) | PR #1, app `7d47ad1`, `bd10850`, `c0042e8`, `3ddba31` |
| 11/12/2026 | Preparación de la compilación Android, permiso push y token en el servidor, nombre "Mano Poderosa" | App `ae2bcc9`, `2d27736`, `92c901f`, `0cac5f3` |
| 12–13/12/2026 | Backend en Laravel 13 y PostgreSQL (reemplaza a la primera versión en Node.js con el mismo contrato) | Backend `269221f` a `5e37086` |
| 13/12/2026 | Migración de la app a Laravel, modo sin conexión, CRUD de productos, escáner, Open Food Facts, pruebas en el emulador Android; PR #2 | PR #2 (`3d34de8`) |
| 13–14/12/2026 | Mejoras: vencimientos, stock mínimo, gráfico de 7 días, PDF, cambio de contraseña; backend publicado en Render y Neon; PR #3 y #4 | PR #3 (`52ecb89`), PR #4 (`fd038bb`), backend `ca640bf` |
| 14/12/2026 | APK de EAS, datos del equipo, cierre del informe y repositorio del backend público; PR #5 a #8 | PR #5 a #8 (`7cd8a7d`) |

Pull requests de la app (todos integrados en `main`):

| PR | Fecha | Autor (GitHub) | Título |
|---|---|---|---|
| #1 | 10/12/2026 | SparkRGT | feat: add lab token, local profile and raw sensors |
| #2 | 13/12/2026 | Johan2418 | feat: entrega final con backend Laravel, modo sin conexión y prueba en Android |
| #3 | 14/12/2026 | Johan2418 | feat: vencimientos, estadísticas, cambio de contraseña y limpieza de prácticas |
| #4 | 14/12/2026 | Johan2418 | docs: informe y documentos con el servidor publicado y las mejoras |
| #5 | 14/12/2026 | Johan2418 | docs(entrega): datos del Grupo 7 |
| #6 | 14/12/2026 | Johan2418 | docs(entrega): vigencia de la política y lienzo de diseño |
| #7 | 14/12/2026 | Johan2418 | docs(entrega): cierre del informe |
| #8 | 14/12/2026 | Johan2418 | docs(entrega): backend público |

Cuentas de GitHub que aparecen en el historial: `JVinrey` (Vinces Reyes Josué Alexander), `sparkRGT`/`SparkRGT` (Alonzo Vinces Joustin Joshue) y `Johan2418` (Choez Suárez Johan Franklin). El backend tiene 68 commits en `main`, todos de `Johan2418`.

## 2. Revisiones de avance por unidad

### Unidad 1 — Problema y propuesta

| | |
|---|---|
| **Fecha aproximada** | 25/10/2026 al 12/11/2026 |
| **Qué se entregó** | Una primera app de tienda ("Mano Dura") con catálogo, inventario, reservas, sensores y notificaciones push, y el documento de lógica de negocio con el problema (pedidos por llamada, stock a ojo, fiado en un cuaderno), la propuesta (pedir y retirar en el local con código; fiado como libro de movimientos; dos roles) y la decisión de usar un backend propio. |
| **Commits y archivos** | `74f769a` (25/10, app inicial con push), `bf51122` (09/11, `.env` fuera de Git), `6196fa1` (12/11, `docs/LOGICA_DE_NEGOCIO.md` v2), `119c8e1` (12/11, `docs/TALLER_NOTIFICACIONES.md` y material de estudio). Autor: `JVinrey`. |
| **Decisiones registradas** | En `docs/LOGICA_DE_NEGOCIO.md`, sección 3.6: la deuda se genera **al entregar**, no al reservar (resuelta el 26/10/2026); backend propio con Laravel y PostgreSQL. Solo retiro en el local, sin delivery. |
| **Observaciones del docente** | _Para completar por el equipo._ |

### Unidad 2 — Primera versión funcional

| | |
|---|---|
| **Fecha aproximada** | 04/12/2026 al 10/12/2026 |
| **Qué se entregó** | Roles de administrador y cliente con carrito y almacenamiento SQLite; pantalla de consumo de una API pública con estados de carga, éxito y error (práctica 3.3); informe de configuración de Expo con Firebase; perfil local, autenticación con token de laboratorio y lectura de sensores (PR #1). |
| **Commits y archivos** | `6effec8` (roles, carrito y `src/services/baseDatos.js`), `b215b1c` (`docs/practica-3.3/` con cuatro capturas y `explicacion.md`), `c44c68f` (`docs/practica-expo-firebase/Practica_Expo_Firebase.docx`), `7d47ad1` y PR #1 (`7152c01`), `bd10850` (integración con una API y pruebas). |
| **Observaciones incorporadas** | La app de un solo rol pasó a dos roles con datos persistentes, como pedía la lógica de negocio v2. |
| **Observaciones del docente** | _Para completar por el equipo._ |

### Unidad 3 — App conectada con la lógica de negocio

| | |
|---|---|
| **Fecha aproximada** | 10/12/2026 al 13/12/2026 |
| **Qué se entregó** | App conectada a un backend propio: login real con roles, productos y solicitudes del servidor, pantallas v2 (deuda, comprobantes, clientes). Backend definitivo en Laravel 13 y PostgreSQL con 38 y luego 40 endpoints, reservas transaccionales, entrega con forma de pago, comprobantes, fiado como libro de movimientos, push desde el servidor, idempotencia, límite de intentos y despliegue con Docker. En la app: hooks por tema, modo sin conexión con cola, CRUD de productos, escáner y Open Food Facts, y siete rondas de prueba con el APK en un emulador Android 16. |
| **Commits y archivos** | App: `c0042e8` (conectar la app al backend), `3ddba31` (pantallas v2), `2d27736` (token push en el servidor), `9ae9e66` (hooks y navegadores), `23102b5` (sin conexión), `ad6f563` (CRUD y escáner), PR #2 (`3d34de8`). Backend: `269221f` (base Laravel), `23a4261` (ciclo de vida de las reservas), `7591417` (comprobantes), `a423897` (Docker en Render), `2b8a842` (idempotencia), `5be38e7` (DemoSeeder). Primera versión del backend en Node.js: mencionada en `docs/LOGICA_DE_NEGOCIO.md` (decisión B); su repositorio no forma parte de la entrega. |
| **Observaciones incorporadas** | Revisión final independiente del 13/12/2026 (`docs/entrega/INCIDENCIAS.md`, sección 5): C1 backend sin publicar, C2 sin APK, I1 contenido bajo las barras del sistema, I2 teclado que tapaba campos, I3 sin plan B `http://`, I5 cierre de sesión sin revocar el token, I8 límite de intentos para un aula. Todas corregidas o con estado declarado; integradas en PR #2 y #3. Veinte fallos que solo aparecieron en Android (AN1 a AN20) se corrigieron y se volvieron a probar. |
| **Observaciones del docente** | _Para completar por el equipo._ |

### Unidad 4 — Producto final

| | |
|---|---|
| **Fecha aproximada** | 13/12/2026 al 14/12/2026 |
| **Qué se entregó** | Fecha de vencimiento y stock mínimo, avisos diarios de productos por vencer y aviso al cliente antes de que venza su pedido, gráfico de los últimos 7 días, comprobantes en PDF, cambio de contraseña, mensaje "Despertando el servidor…"; backend publicado en Render con PostgreSQL 17 en Neon; APK de EAS (perfil `preview`); informe final, plan de pruebas, incidencias, ficha de tienda, diseño de interfaz y guion de sustentación. |
| **Commits y archivos** | App: `ca31f74`, `32e9582`, `a1dad29`, `f720163`, `68d4950`, PR #3 (`52ecb89`), PR #4 a #8. Backend: `bd92a91` (vencimiento y stock mínimo), `89f5312` (aviso diario), `c255312` (estadísticas), `d11143a` (cambio de contraseña), `ca640bf` (versión publicada). Enlace del APK: <!--d:enlaces.apk-->https://expo.dev/artifacts/eas/gGiGypZPfPitCNEwIMXlbAOKi0fF4VCPS3aHVXeVpPw.apk (EAS, perfil preview, versión 1.0.0, build 1, main 2c8a8f6)<!--/d-->. |
| **Evidencia de pruebas** | `docs/entrega/evidencias/`: `jest-2026-12-14.txt` (<!--d:cifras.pruebasApp-->496<!--/d--> pruebas), `phpunit-2026-12-14.txt` (<!--d:cifras.pruebasBackend-->691<!--/d--> pruebas), `newman-2026-12-14.txt` (<!--d:cifras.newmanPeticiones-->57<!--/d--> peticiones, <!--d:cifras.newmanFallas-->0<!--/d--> fallas) y `concurrencia-2026-12-13.txt`. <!--d:cifras.capturasAndroid-->46<!--/d--> capturas del emulador en `docs/entrega/capturas/android/`. |
| **Observaciones incorporadas** | Rondas 5 a 7 en el emulador: AN15 y AN16 (el primer aviso de vencimiento se perdía si aún no había token registrado), AN17 (el gráfico no se releía tras entregar), AN18 ("Ventas" pasó a "Vendido"), AN19 y AN20. Prueba con TalkBack y letra grande (14/12/2026, `docs/entrega/DISENO_UI.md`). |
| **Observaciones del docente** | _Para completar por el equipo._ |

## 3. Levantamiento de la necesidad

### 3.1 Lo que dice la lógica de negocio

`docs/LOGICA_DE_NEGOCIO.md` es el documento donde el equipo registró la necesidad y las decisiones del negocio. En resumen:

- **El beneficiario** es una tienda pequeña de barrio. Según el equipo, es la tienda del integrante **Alonzo Vinces Joustin Joshue**, que planteó los requerimientos que la app implementa.
- **El problema:** en las tiendas de barrio es habitual vender fiado; la deuda se lleva en un cuaderno, sin historial confiable, y el cliente no sabe cuánto debe. Los pedidos llegan por llamada o mensaje y el stock se controla a ojo.
- **El modelo:** solicitar y retirar en el local ("pick-up"), sin delivery. El cliente pide, la tienda prepara, el cliente retira diciendo un código y paga en efectivo, por transferencia, a crédito o en parte.
- **Las reglas:** la deuda es un libro de movimientos (cargos, pagos y ajustes) y no un número que se sobrescribe; un comprobante no es un pago hasta que la tienda lo aprueba; límite de crédito por cliente; las reservas vencen y devuelven el stock; cada cliente ve solo lo suyo y eso se hace cumplir en el servidor.
- **Decisiones del dueño:** el administrador no crea reservas (los fiados de mostrador son cargos directos); puede registrar clientes sin cuenta en la app, que se vinculan después por teléfono; no se exige pago por adelantado.
- **Decisiones pendientes** que siguen abiertas (sección 3.6): plazo para retirar y si se puede extender, otros medios de pago y si habrá más de un empleado.

### 3.2 Entrevista de levantamiento

<div class="plantilla-titulo">Entrevista reconstruida por el equipo a partir de los requerimientos que planteó el dueño de la tienda; debe ser revisada y firmada por él.</div>

| | |
|---|---|
| **Beneficiario** | Alonzo Vinces Joustin Joshue, dueño de la tienda e integrante del Grupo 7 |
| **Negocio** | Tienda de barrio del integrante Joustin Alonzo |
| **Entrevistadores** | Equipo del Grupo 7 |
| **Base de la reconstrucción** | `docs/LOGICA_DE_NEGOCIO.md` y las funciones implementadas en la versión <!--d:versiones.app-->1.0.0<!--/d--> |
| **Fecha y lugar** | _Para completar_ |

**1. ¿Cómo le llegan hoy los pedidos de sus clientes?**

Por llamada o por mensaje. Tengo que anotarlos, ver si tengo lo que piden y separarlo. A veces el cliente no sabe si su pedido ya está listo y pregunta otra vez.

**2. ¿Necesita llevar los pedidos a domicilio?**

No. Quiero que el cliente pida, que yo le tenga el pedido listo y que venga a retirarlo al local. El pago se hace ahí.

**3. ¿Cómo sabe que entrega el pedido a la persona correcta?**

Necesito algo que lo confirme. Que cada pedido tenga un código corto que solo vea el cliente y que él me lo diga al retirar; si no coincide, no se entrega.

**4. ¿Cómo maneja hoy el fiado?**

En un cuaderno. Si me equivoco al anotar no queda rastro, y el cliente no sabe cuánto debe. Quiero que cada venta fiada, cada pago y cada corrección queden registrados, y que la deuda salga de sumar esos movimientos.

**5. ¿Cómo le pagan los clientes que deben?**

En efectivo en la tienda o por transferencia. Cuando es transferencia me mandan la captura. Quiero que puedan subir el comprobante desde la app y que yo lo apruebe o lo rechace con un motivo; la deuda solo debe bajar cuando yo lo apruebe.

**6. ¿Pone un límite a lo que fía?**

Sí. Cada cliente debe tener un límite; si su deuda lo supera, no debería poder hacer pedidos nuevos hasta pagar. Algunos clientes no usan celular: necesito registrarlos yo con su nombre y teléfono, y si después instalan la app, que vean su historial.

**7. ¿Qué formas de pago acepta al entregar?**

Efectivo, transferencia, crédito (fiado) y a veces pagan una parte y el resto queda como deuda.

**8. ¿Cómo controla el inventario?**

Contando a mano. Quiero cargar los productos con foto, precio y stock; que el stock baje solo cuando alguien pide y vuelva si se cancela; y poder contar rápido. Cargar productos a mano es lento: me ayudaría leer el código de barras con la cámara y que la app sugiera el nombre y la foto.

**9. ¿Le preocupa quedarse sin productos?**

Sí. Quiero indicar un stock mínimo por producto y ver cuáles tengo que reponer.

**10. ¿Tiene productos que vencen?**

Sí. Quiero registrar la fecha de vencimiento y que la app me avise de lo que está por vencer o ya venció, para venderlo o retirarlo a tiempo.

**11. ¿Cómo quiere enterarse de lo que pasa en la tienda?**

Con avisos en el celular: cuando llega un pedido nuevo o un comprobante. Y que al cliente le llegue un aviso cuando su pedido está listo, cuando está por vencer y cuando reviso su comprobante.

**12. ¿Qué pasa si se pierde la conexión?**

En el barrio la señal falla. Quiero ver la última información aunque no haya internet, y que el cliente pueda armar su pedido y que se envíe solo cuando vuelva la señal, sin que se duplique.

**13. ¿Qué información quiere ver al abrir la app?**

Un resumen del día: pedidos en preparación, listos y entregados, lo vendido en los últimos días, los comprobantes por revisar, lo que está por vencer y lo que tiene poco stock.

**14. ¿Quiénes van a usar la app?**

Yo como administrador y mis clientes, cada uno con su cuenta. Cada cliente solo debe ver sus pedidos y su deuda.

<div class="firmas">
<div>Alonzo Vinces Joustin Joshue<br>Dueño de la tienda (beneficiario)</div>
<div>Fecha de revisión</div>
</div>

### 3.3 Trazabilidad: necesidad, requisito e implementación

| Necesidad (entrevista) | Requisito | Dónde se implementa |
|---|---|---|
| Pedidos para retirar (1, 2) | Solicitud con carrito, nota y ciclo de vida | Catálogo, Solicitud, Mis solicitudes; `POST /reservas` |
| Entrega segura (3) | Código de 4 dígitos validado por el servidor | `POST /reservas/{id}/entregar` |
| Fiado (4, 7) | Libro de movimientos; cargo, pago y ajuste | Clientes > detalle; `movimientos` con disparador |
| Comprobantes (5) | Subir, aprobar y rechazar con motivo | Mi cuenta; Clientes > Comprobantes; `/pagos` |
| Límite y clientes de mostrador (6) | Límite por cliente; vinculación por teléfono | `PATCH /clientes/{id}/limite-credito`, `POST /clientes`, `POST /auth/registro` |
| Inventario (8) | CRUD, escáner, Open Food Facts, conteo | Inventario; `/productos` |
| Reposición (9) | Stock mínimo y filtro Por reponer | Inventario; campo `stock_minimo` |
| Vencimientos (10) | Fecha de vencimiento, filtro y aviso diario | Inventario > Por vencer; `AvisarProductosPorVencer` |
| Avisos (11) | Push al administrador y al cliente | Avisos; `AvisosServicio` |
| Sin conexión (12) | Copia local y cola idempotente | SQLite; `sincronizacion.js`; clave de idempotencia |
| Resumen (13) | Inicio con contadores y gráfico de 7 días | Inicio; `GET /estadisticas` |
| Roles (14) | Autenticación y autorización en el servidor | Sanctum; `rol:admin`, `rol:cliente` |

### 3.4 Lo que no hay en el repositorio

No hay fotos de la tienda, grabaciones ni actas firmadas del levantamiento. Este documento no las inventa: la entrevista anterior es una reconstrucción que el beneficiario debe revisar y firmar.
