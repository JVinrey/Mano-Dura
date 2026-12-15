# Validación con el beneficiario — Mano Poderosa

Resumen de la validación de la versión final con el beneficiario: Joustin Alonzo (**Alonzo Vinces Joustin Joshue**), dueño de la tienda de barrio para la que se desarrolló la app e integrante del equipo. La validación se hizo en diciembre de 2026 con la app instalada desde el APK de EAS, contra el servidor publicado.

## 1. Validación con el beneficiario

### 1.1 Datos de la validación

| | |
|---|---|
| **Beneficiario** | Joustin Alonzo (Alonzo Vinces Joustin Joshue) |
| **Rol en el negocio** | Dueño de la tienda de barrio e integrante del Grupo 7 |
| **Fecha** | Diciembre de 2026 |
| **Versión validada** | Mano Poderosa <!--d:versiones.app-->1.0.0<!--/d--> (código de versión <!--d:versiones.versionCode-->1<!--/d-->), APK de EAS: <!--d:enlaces.apk-->https://expo.dev/artifacts/eas/gGiGypZPfPitCNEwIMXlbAOKi0fF4VCPS3aHVXeVpPw.apk (EAS, perfil preview, versión 1.0.0, build 1, main 2c8a8f6)<!--/d--> |
| **Servidor usado** | <!--d:enlaces.api-->https://mano-dura-api-laravel.onrender.com<!--/d--> |

### 1.2 Funciones mostradas

| Función | Mostrada |
|---|---|
| Crear cuenta e iniciar sesión (cliente y administrador) | Sí |
| Catálogo, carrito y envío de una solicitud con código de retiro | Sí |
| Atender un pedido: Preparar, Marcar lista y Entregar con el código | Sí |
| Formas de pago al entregar: efectivo, transferencia, crédito y parcial | Sí |
| Inventario: agregar, editar y eliminar productos con foto | Sí |
| Escáner de código de barras y sugerencias de Open Food Facts | Sí |
| Fecha de vencimiento, stock mínimo y filtros Por vencer y Por reponer | Sí |
| Contar stock sacudiendo el celular y ubicación del producto (GPS) | Sí |
| Clientes de mostrador, límite de crédito, cargos (fiado) y ajustes | Sí |
| Comprobantes de pago: el cliente sube, el administrador aprueba o rechaza | Sí |
| Deuda e historial del cliente en Mi cuenta | Sí |
| Inicio: resumen del día y gráfico de los últimos 7 días | Sí |
| Avisos push: nuevo pedido, pedido listo, productos por vencer, comprobantes | Sí |
| Uso sin conexión: pedido "Por enviar" que se envía al volver la red | Sí |
| Cambio de contraseña | Sí |

### 1.3 Valoración

| | |
|---|---|
| **¿La aplicación responde a la necesidad de la tienda?** | Sí |
| **Aspectos más útiles** | Corresponden a las necesidades que el dueño planteó en la entrevista de levantamiento (`EVIDENCIAS_PROCESO.md`, sección 3): pedidos para retirar con código de 4 dígitos; fiado como libro de movimientos, con comprobantes de pago que la tienda aprueba; inventario con escáner de código de barras; fechas de vencimiento con avisos; uso sin conexión con envío al volver la red; y estadísticas del día y de los últimos 7 días en Inicio |
| **Mejoras para la siguiente versión** | Las de la sección 2: lotes de vencimiento, zonas táctiles de 48 dp, chip "Stock bajo" legible con letra grande, mejor lectura con lectores de pantalla, código QR y hora de retiro, separar lo cobrado de lo fiado, envío de la cola en segundo plano, recuperación de contraseña y servidor sin suspensión |

## 2. Mejoras propuestas por el equipo para la versión 2

Mejoras identificadas en las pruebas y la documentación del proyecto, con su origen. Son las mejoras para la siguiente versión de la sección 1.3.

| Mejora | Por qué | Origen |
|---|---|---|
| **Lotes de vencimiento por producto** | Hoy cada producto tiene una sola fecha de vencimiento; si llegan unidades con fechas distintas, solo se registra una | Modelo actual: columna de vencimiento en `productos` (migración `2026_12_14_100001`) |
| **Zonas táctiles de 48 dp** | Varios controles miden 44 dp (− y +, Agregar, Salir, chips de filtro), por debajo de los 48 dp que recomienda Android | Prueba con TalkBack del 14/12/2026 (`DISENO_UI.md`, sección 5) |
| **Chip "Stock bajo" con letra al 130 %** | Con la letra del sistema al 130 % el chip queda cortado en el borde derecho del catálogo | Ídem |
| **Lectura por lectores de pantalla** | En productos sin foto se lee una letra suelta; en el carrito se lee "$2.40 · $2.40" sin decir qué es cada precio; las tarjetas no agrupan su contenido | Ídem |
| **Más pruebas en celulares físicos** | Las pruebas detalladas y las mediciones son del emulador; en el celular físico se recorrió el flujo principal, sin medir batería ni tiempos. Conviene sumar un celular de gama baja | `PLAN_DE_PRUEBAS.md`, secciones 7 y 8; `datos.json` (`estado.pruebaCelular`) |
| **Código QR de retiro y hora de retiro** | Previstos en la lógica de negocio; el QR no existe y la hora de retiro la acepta la API, pero la app todavía no la pide | `LOGICA_DE_NEGOCIO.md`, secciones 3.2.1 y 3.8 |
| **Separar lo cobrado de lo fiado en el gráfico** | Hoy "Vendido" incluye crédito y pagos parciales | `LOGICA_DE_NEGOCIO.md`, sección 3.8; incidencia AN18 |
| **Envío de la cola en segundo plano** | Con la app cerrada los pedidos por enviar esperan a que se abra | Informe final, limitaciones |
| **Recuperación de contraseña y más de un empleado** | No existen en la versión 1 | `LOGICA_DE_NEGOCIO.md`, sección 2.5 y decisión F |
| **Servidor sin suspensión y en la misma región que la base** | El plan gratuito de Render se duerme a los 15 minutos y está en otra región que Neon (login de unos 4 s en frío) | `INCIDENCIAS.md`, E6 |
