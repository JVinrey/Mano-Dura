# Validación con el beneficiario — Mano Poderosa

Acta para registrar la validación de la versión final con el beneficiario: el dueño de la tienda de barrio para la que se desarrolló la app, el integrante **Alonzo Vinces Joustin Joshue**. Al cerrar este documento **la validación no se ha realizado ni registrado**: el acta es una plantilla que el beneficiario completa y firma. La sección 2 sí recoge mejoras reales, identificadas por el equipo en las pruebas.

## 1. Acta de validación con el beneficiario

<div class="plantilla-titulo">Plantilla para completar a mano y firmar. Los espacios en blanco no se deben llenar con datos supuestos.</div>

### 1.1 Datos de la validación

<table class="formulario">
<tr><th>Beneficiario</th><td>Alonzo Vinces Joustin Joshue</td></tr>
<tr><th>Rol en el negocio</th><td>Dueño de la tienda de barrio</td></tr>
<tr><th>Teléfono o correo de contacto</th><td class="medio"></td></tr>
<tr><th>Fecha y hora</th><td class="medio"></td></tr>
<tr><th>Lugar</th><td class="medio"></td></tr>
<tr><th>Integrantes del equipo presentes</th><td class="alto"></td></tr>
<tr><th>Versión mostrada</th><td>Mano Poderosa <!--d:versiones.app-->1.0.0<!--/d--> (código de versión <!--d:versiones.versionCode-->1<!--/d-->), APK de EAS: <!--d:enlaces.apk-->https://expo.dev/artifacts/eas/gGiGypZPfPitCNEwIMXlbAOKi0fF4VCPS3aHVXeVpPw.apk (EAS, perfil preview, versión 1.0.0, build 1, main 2c8a8f6)<!--/d--></td></tr>
<tr><th>Servidor usado</th><td><!--d:enlaces.api-->https://mano-dura-api-laravel.onrender.com<!--/d--> &nbsp;·&nbsp; <span class="casilla"></span>Sí &nbsp; <span class="casilla"></span>Otro: ____________</td></tr>
<tr><th>Celular usado (marca, modelo y versión de Android)</th><td class="medio"></td></tr>
</table>

### 1.2 Funciones mostradas

Marcar lo que se mostró y, en la última columna, si el beneficiario la considera útil para su tienda.

<table class="formulario">
<thead><tr><th>Función</th><th style="width:12%">Mostrada</th><th style="width:30%">¿Útil? Comentario</th></tr></thead>
<tr><td>Crear cuenta e iniciar sesión (cliente y administrador)</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Catálogo, carrito y envío de una solicitud con código de retiro</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Atender un pedido: Preparar, Marcar lista y Entregar con el código</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Formas de pago al entregar: efectivo, transferencia, crédito y parcial</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Inventario: agregar, editar y eliminar productos con foto</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Escáner de código de barras y sugerencias de Open Food Facts</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Fecha de vencimiento, stock mínimo y filtros Por vencer y Por reponer</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Contar stock sacudiendo el celular y ubicación del producto (GPS)</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Clientes de mostrador, límite de crédito, cargos (fiado) y ajustes</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Comprobantes de pago: el cliente sube, el administrador aprueba o rechaza</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Deuda e historial del cliente en Mi cuenta</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Inicio: resumen del día y gráfico de los últimos 7 días</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Avisos push: nuevo pedido, pedido listo, productos por vencer, comprobantes</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Uso sin conexión: pedido "Por enviar" que se envía al volver la red</td><td><span class="casilla"></span></td><td></td></tr>
<tr><td>Cambio de contraseña</td><td><span class="casilla"></span></td><td></td></tr>
</table>

### 1.3 Valoración del beneficiario

<table class="formulario">
<tr><th>¿La aplicación responde a la necesidad de la tienda?</th><td><span class="casilla"></span>Sí &nbsp;&nbsp; <span class="casilla"></span>En parte &nbsp;&nbsp; <span class="casilla"></span>No</td></tr>
<tr><th>¿Por qué?</th><td class="alto"></td></tr>
<tr><th>Aspectos más útiles</th><td class="alto"></td></tr>
<tr><th>Dificultades observadas durante el uso</th><td class="alto"></td></tr>
<tr><th>Mejoras sugeridas para una siguiente versión</th><td class="alto"></td></tr>
<tr><th>¿Usaría la aplicación en su tienda?</th><td><span class="casilla"></span>Sí &nbsp;&nbsp; <span class="casilla"></span>Con cambios &nbsp;&nbsp; <span class="casilla"></span>No</td></tr>
<tr><th>Observaciones adicionales</th><td class="alto"></td></tr>
</table>

### 1.4 Firmas

<div class="firmas">
<div>Alonzo Vinces Joustin Joshue<br>Beneficiario, dueño de la tienda</div>
<div>Representante del Grupo 7<br>Nombre: </div>
<div>Fecha</div>
<div>Lugar</div>
</div>

## 2. Mejoras propuestas por el equipo para la versión 2

Mejoras identificadas en las pruebas y la documentación del proyecto, con su origen. No dependen del acta: el beneficiario puede priorizarlas o sumar otras en la sección 1.3.

| Mejora | Por qué | Origen |
|---|---|---|
| **Lotes de vencimiento por producto** | Hoy cada producto tiene una sola fecha de vencimiento; si llegan unidades con fechas distintas, solo se registra una | Modelo actual: columna de vencimiento en `productos` (migración `2026_12_14_100001`) |
| **Zonas táctiles de 48 dp** | Varios controles miden 44 dp (− y +, Agregar, Salir, chips de filtro), por debajo de los 48 dp que recomienda Android | Prueba con TalkBack del 14/12/2026 (`DISENO_UI.md`, sección 5) |
| **Chip "Stock bajo" con letra al 130 %** | Con la letra del sistema al 130 % el chip queda cortado en el borde derecho del catálogo | Ídem |
| **Lectura por lectores de pantalla** | En productos sin foto se lee una letra suelta; en el carrito se lee "$2.40 · $2.40" sin decir qué es cada precio; las tarjetas no agrupan su contenido | Ídem |
| **Prueba en celulares físicos** | Todo se probó en un emulador Android 16, que simula el GPS, las sacudidas y la escena de la cámara; falta un celular real, incluidas las push desde el servidor publicado | `PLAN_DE_PRUEBAS.md`, sección 8; `datos.json` (`estado.pruebaCelular`) |
| **Código QR de retiro y hora de retiro** | Previstos en la lógica de negocio; el QR no existe y la hora de retiro la acepta la API, pero la app todavía no la pide | `LOGICA_DE_NEGOCIO.md`, secciones 3.2.1 y 3.8 |
| **Separar lo cobrado de lo fiado en el gráfico** | Hoy "Vendido" incluye crédito y pagos parciales | `LOGICA_DE_NEGOCIO.md`, sección 3.8; incidencia AN18 |
| **Envío de la cola en segundo plano** | Con la app cerrada los pedidos por enviar esperan a que se abra | Informe final, limitaciones |
| **Recuperación de contraseña y más de un empleado** | No existen en la versión 1 | `LOGICA_DE_NEGOCIO.md`, sección 2.5 y decisión F |
| **Servidor sin suspensión y en la misma región que la base** | El plan gratuito de Render se duerme a los 15 minutos y está en otra región que Neon (login de unos 4 s en frío) | `INCIDENCIAS.md`, E6 |
