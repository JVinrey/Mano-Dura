# Manual de usuario — Mano Poderosa

Guía para usar la aplicación **Mano Poderosa** en un celular Android, como **cliente** de la tienda o como **administrador**. Las capturas son de la versión final (APK en un emulador Android 16, con datos ficticios de demostración).

## 1. Qué es Mano Poderosa

Mano Poderosa es la aplicación de una tienda de barrio. Tiene dos tipos de usuario:

| Rol | Quién es | Qué hace en la app |
|---|---|---|
| **Cliente** | Persona que compra en la tienda | Ve el catálogo, arma un pedido y lo envía, consulta su código de retiro, edita o cancela el pedido, revisa su deuda y sube comprobantes de pago. |
| **Administrador** | Dueño o empleado de la tienda | Prepara y entrega los pedidos, administra productos y stock, registra clientes, anota ventas fiadas y ajustes, revisa comprobantes y recibe avisos. |

**Importante:** la tienda **no hace entregas a domicilio**. El cliente pide desde la app, la tienda prepara el pedido y el cliente lo **retira en el local** diciendo su código de 4 dígitos. El pago se hace al retirar (efectivo, transferencia, crédito o un pago parcial).

## 2. Requisitos básicos

| Requisito | Detalle |
|---|---|
| Celular | Android 7.0 o posterior (la app se compiló con `minSdk 24` y se probó en Android 16). |
| Espacio | Unos 110 MB libres para instalar el APK. |
| Internet | Wi-Fi o datos móviles. Sin conexión se puede consultar la última información guardada y armar pedidos, que se envían solos al volver la red. |
| Cuenta | Un correo y una contraseña. Los clientes crean su cuenta desde la app; la cuenta del administrador la crea la tienda. |
| Permisos (opcionales) | Notificaciones (avisos), cámara (fotos y escáner), ubicación (solo el administrador, para guardar dónde está un producto). La app los pide en el momento en que se usan. |

## 3. Instalación del APK

La app se distribuye como un archivo APK (no está publicada en Google Play).

1. En el celular, abre este enlace en el navegador: <!--d:enlaces.apk-->https://expo.dev/artifacts/eas/gGiGypZPfPitCNEwIMXlbAOKi0fF4VCPS3aHVXeVpPw.apk (EAS, perfil preview, versión 1.0.0, build 1, main 2c8a8f6)<!--/d-->
2. Descarga el archivo y tócalo en la barra de descargas.
3. Si Android lo pide, permite **Instalar apps desconocidas** para el navegador (Ajustes > Apps > el navegador > Instalar apps desconocidas). Es necesario porque el APK no viene de Google Play.
4. Toca **Instalar** y luego **Abrir**. El ícono es un cuadro negro con las letras **MP**.

Para desinstalarla: mantén presionado el ícono y elige **Desinstalar**. Al desinstalar se borran los datos guardados en el celular; la cuenta y los pedidos siguen en el servidor de la tienda.

## 4. Acceso: registro e inicio de sesión

### 4.1 Iniciar sesión

1. Abre la app. Aparece la pantalla **Mano Poderosa — Gestión simple para tu tienda**.
2. Escribe tu **correo** y tu **contraseña** (con **Mostrar** puedes ver lo que escribes).
3. Toca **Ingresar**. La app abre el menú que corresponde a tu rol.

La sesión queda guardada de forma cifrada en el celular: la próxima vez que abras la app entrarás directamente. Para salir, toca **Salir** en la barra superior.

### 4.2 Crear una cuenta (clientes)

1. En la pantalla de inicio de sesión toca **¿Eres cliente nuevo? Crear cuenta**.
2. Completa nombre, correo, teléfono, contraseña y la confirmación de la contraseña.
3. Toca **Crear cuenta**. Si todo es correcto, entras directamente al catálogo.

Si la tienda ya te había registrado como cliente con tu número de teléfono (por ejemplo, porque compras fiado en el mostrador), la cuenta nueva queda **vinculada** a ese registro y verás tu historial. La app lo avisa con "Tu cuenta quedó vinculada…".

<div class="capturas">
<figure><img src="capturas/android/01-login.png" alt="Inicio de sesión" width="200"><div class="pie">a) Inicio de sesión</div></figure>
<figure><img src="capturas/android/02-registro-error-clave.png" alt="Registro con error" width="200"><div class="pie">b) Crear cuenta: las contraseñas no coinciden</div></figure>
<figure><img src="capturas/android/03-registro-teclado.png" alt="Registro con teclado" width="200"><div class="pie">c) Con el teclado abierto el botón sigue visible</div></figure>
</div>
<p class="leyenda">Pantallas de acceso</p>

### 4.3 Reglas de los campos

| Campo | Regla | Mensaje si no se cumple |
|---|---|---|
| Nombre | Al menos 2 letras | "Escribe tu nombre" |
| Correo | Formato de correo válido | "Escribe un correo válido" |
| Teléfono | Entre 7 y 15 dígitos | "Entre 7 y 15 dígitos" |
| Contraseña | Mínimo 6 caracteres | "Mínimo 6 caracteres" |
| Confirmación | Igual a la contraseña | "Las contraseñas no coinciden" |

Los mensajes aparecen en rojo debajo de cada campo y se borran al corregirlo. El servidor vuelve a validar los datos: si el correo o el teléfono ya están registrados, la app muestra el mensaje que devuelve.

### 4.4 Cambiar la contraseña

1. Toca **Cuenta** en la barra superior y luego **Cambiar contraseña**.
2. Escribe la actual, la nueva (mínimo 6 caracteres y distinta de la actual) y su confirmación.
3. Toca **Guardar contraseña**. Las sesiones abiertas en **otros** celulares se cierran; en este celular sigues conectado.

La app no tiene recuperación de contraseña: si la olvidas, pide ayuda al administrador de la tienda.

<div class="capturas">
<figure><img src="capturas/android/42-clave-actual-incorrecta.png" alt="Contraseña actual incorrecta" width="200"><div class="pie">a) La contraseña actual no coincide</div></figure>
<figure><img src="capturas/android/43-clave-cambiada.png" alt="Contraseña cambiada" width="200"><div class="pie">b) Contraseña cambiada</div></figure>
<figure><img src="capturas/android/44-login-despertando.png" alt="Servidor despertando" width="200"><div class="pie">c) "Despertando el servidor…" al ingresar</div></figure>
</div>
<p class="leyenda">Cambio de contraseña y espera del servidor</p>

## 5. Partes comunes de la pantalla

- **Barra superior:** nombre de la tienda, **Cuenta** (perfil y contraseña) y **Salir**.
- **Menú inferior:** una pestaña por sección. El número sobre un ícono indica algo pendiente (pedidos pendientes, comprobantes por aprobar, unidades en el carrito o pedidos por enviar).
- **Botón Atrás de Android:** vuelve a la pantalla anterior. Si hay un formulario con cambios sin guardar, la app pregunta antes de salir.
- **Deslizar hacia abajo** en una lista la actualiza.
- **Banda ámbar "Sin conexión · datos del …":** indica que se muestra la última copia guardada (ver sección 8).
- **Cuenta > Perfil:** nombre, correo, teléfono, dirección, cédula y foto. Este perfil se guarda **solo en el celular**, no se envía a la tienda y se borra al salir.

## 6. Guía del cliente

El menú del cliente tiene cuatro pestañas: **Catálogo**, **Solicitud**, **Mis solicitudes** y **Mi cuenta**.

### 6.1 Ver el catálogo

La pestaña **Catálogo** muestra los productos con foto, precio y disponibilidad. Puedes:

- buscar por nombre (no importa si escribes con o sin tildes);
- filtrar con **Todos**, **Disponibles** o **Stock bajo**;
- tocar **Agregar** para sumar el producto a tu pedido. El botón se desactiva cuando ya agregaste todas las unidades disponibles. "Agotado" indica que no hay stock.

### 6.2 Hacer un pedido paso a paso

1. En **Catálogo**, toca **Agregar** en cada producto que quieras.
2. Abre la pestaña **Solicitud**. Ajusta las cantidades con **−** y **+**, o quita un producto.
3. Si quieres, escribe una **nota** para la tienda (por ejemplo, "lo retiro a las 6").
4. Revisa el total y toca **Enviar solicitud**.
5. La app abre **Mis solicitudes**: el pedido aparece como **Pendiente** con tu **código de retiro** de 4 dígitos. Si diste permiso de notificaciones, aparece el aviso "Solicitud registrada".

Al enviar, la tienda aparta el stock de todos los productos a la vez. Si alguno ya no alcanza, no se guarda nada y la app indica qué producto falta.

<div class="capturas">
<figure><img src="capturas/android/04-catalogo.png" alt="Catálogo" width="200"><div class="pie">a) Catálogo</div></figure>
<figure><img src="capturas/android/05-carrito-nota-teclado.png" alt="Solicitud con nota" width="200"><div class="pie">b) Solicitud con nota</div></figure>
<figure><img src="capturas/android/06-mis-solicitudes.png" alt="Mis solicitudes" width="200"><div class="pie">c) Mis solicitudes con el código</div></figure>
</div>
<p class="leyenda">Flujo principal del cliente</p>

### 6.3 Seguir, editar o cancelar un pedido

En **Mis solicitudes** cada pedido muestra su estado, el código de retiro, los productos y el total.

| Estado | Qué significa | Qué puedes hacer |
|---|---|---|
| Pendiente | La tienda recibió el pedido | **Editar** o **Cancelar** |
| En preparación | La tienda lo está armando | **Cancelar** |
| Lista para retirar | Ya puedes ir a la tienda (llega el aviso "Tu pedido está listo") | Ir al local y decir tu código |
| Entregada | Ya lo retiraste | — |
| Cancelada | Se canceló y el stock volvió a la tienda | — |
| Vencida | No se retiró a tiempo; el stock volvió | Hacer un pedido nuevo |

Antes de que venza un pedido listo, la tienda envía el aviso "Tu pedido está por vencer". Cancelar pide confirmación en pantalla.

### 6.4 Retirar el pedido en la tienda

1. Cuando recibas "Tu pedido está listo", ve a la tienda.
2. Dile tu **código de retiro** (lo ves en Mis solicitudes). El administrador no ve tu código: lo escribe y el servidor lo valida.
3. Paga en efectivo o por transferencia, o acuerda pagar después (crédito) o una parte (pago parcial). Lo que quede pendiente se suma a tu deuda.

### 6.5 Revisar tu deuda y subir un comprobante de pago

La pestaña **Mi cuenta** muestra tu **deuda**, tu **límite de crédito**, el crédito disponible, tus comprobantes y el historial de movimientos (cargos, pagos y ajustes).

Para pagar una deuda por transferencia:

1. En **Mi cuenta**, toca **Subir comprobante**.
2. Elige la captura de la transferencia desde la **galería** o toma una foto con la **cámara**.
3. Escribe el **monto** y, si quieres, una nota. Toca **Enviar comprobante**.
4. El comprobante queda **Por aprobar**. Tu deuda baja cuando la tienda lo **aprueba**; si lo **rechaza**, verás el motivo. En ambos casos llega un aviso.

Si tu deuda **supera** tu límite de crédito, no puedes enviar pedidos nuevos: la app lo explica en Solicitud con tu deuda y tu límite, y te invita a subir un comprobante.

<div class="capturas">
<figure><img src="capturas/android/08-mi-cuenta.png" alt="Mi cuenta" width="200"><div class="pie">a) Mi cuenta: deuda y límite</div></figure>
<figure><img src="capturas/android/07-aviso-local.png" alt="Aviso local" width="200"><div class="pie">b) Aviso "Solicitud registrada"</div></figure>
<figure><img src="capturas/android/31-cliente-lista-se-actualiza-sola.png" alt="Pedido listo" width="200"><div class="pie">c) Aviso "Tu pedido está listo"</div></figure>
</div>
<p class="leyenda">Cuenta del cliente y avisos</p>

## 7. Guía del administrador

El menú del administrador tiene cinco pestañas: **Inicio**, **Solicitudes**, **Inventario**, **Clientes** y **Avisos**.

### 7.1 Inicio (resumen del día)

Muestra los pedidos **En preparación**, **Listas para retirar** y **Entregadas hoy**; un **gráfico de los últimos 7 días** (con los botones Ventas y Pedidos; tocar un día muestra su detalle; "vendido" incluye lo fiado y los pagos parciales); los **comprobantes por aprobar** (botón **Revisar**); los productos **por vencer** (los tres más urgentes y **Ver todos**); el valor del inventario, el total por cobrar y los productos con stock bajo.

<div class="capturas">
<figure><img src="capturas/android/12-admin-inicio.png" alt="Inicio" width="200"><div class="pie">a) Inicio</div></figure>
<figure><img src="capturas/android/32-grafico-7-dias.png" alt="Gráfico" width="200"><div class="pie">b) Gráfico de 7 días</div></figure>
<figure><img src="capturas/android/33-inicio-por-vencer.png" alt="Por vencer" width="200"><div class="pie">c) Por vencer y stock bajo</div></figure>
</div>
<p class="leyenda">Pantalla de inicio del administrador</p>

### 7.2 Atender un pedido paso a paso

1. Abre **Solicitudes** (o toca el aviso "Nuevo pedido"). Puedes filtrar por estado.
2. En un pedido **Pendiente**, toca **Preparar**: pasa a **En preparación**.
3. Cuando esté armado, toca **Marcar lista**: pasa a **Lista para retirar** y el cliente recibe un aviso.
4. Cuando el cliente llegue, escribe el **código** que te dicta y elige la **forma de pago**: Efectivo, Transferencia, Crédito o **Parcial** (en Parcial escribe el monto pagado, que debe ser mayor que 0 y menor que el total).
5. Toca **Entregar**. Si el código no coincide, la app muestra "El código no coincide" y no entrega.

Los estados avanzan un paso a la vez; no se puede saltar ni retroceder. **Cancelar** (con confirmación) devuelve el stock.

<div class="capturas">
<figure><img src="capturas/android/13-admin-solicitudes.png" alt="Solicitudes" width="200"><div class="pie">a) Solicitudes</div></figure>
<figure><img src="capturas/android/14-entrega-pago-parcial.png" alt="Entrega" width="200"><div class="pie">b) Entrega con código y pago parcial</div></figure>
<figure><img src="capturas/android/24-push-segundo-plano.png" alt="Nuevo pedido" width="200"><div class="pie">c) Aviso "Nuevo pedido"</div></figure>
</div>
<p class="leyenda">Atención de pedidos</p>

### 7.3 Inventario: agregar, editar y eliminar productos

**Agregar un producto:**

1. En **Inventario**, toca **+ Nuevo**.
2. Opcional: toca **Escanear** y apunta la cámara al código de barras. Si el producto no está en la tienda, la app consulta **Open Food Facts** y propone nombre y foto; revisa la sugerencia antes de usarla. También puedes escribir el código a mano.
3. Completa nombre, **precio** (mayor que 0, con punto o coma), **stock** (entero), y si quieres la **fecha de vencimiento** (con el calendario) y el **stock mínimo**.
4. Opcional: agrega una **foto** (cámara o galería) y toca **Registrar ubicación** para guardar dónde está el producto en el depósito (usa el GPS; luego **Ver en mapa** lo abre).
5. Toca **Agregar**.

**Editar:** toca el producto, cambia lo necesario y guarda. **Eliminar:** dentro del producto toca **Eliminar producto** y confirma; es una baja lógica, los pedidos anteriores conservan el producto.

**Stock rápido:** en la lista, **−** y **+** restan o suman una unidad. **Filtros:** **Todos**, **Por vencer** (vence en 7 días o menos, o ya venció) y **Por reponer** (stock en o por debajo del mínimo). Las etiquetas dicen "Vencido", "Vence hoy" o "Vence en N días".

<div class="capturas">
<figure><img src="capturas/android/15-inventario.png" alt="Inventario" width="200"><div class="pie">a) Inventario</div></figure>
<figure><img src="capturas/android/16-producto-teclado.png" alt="Alta de producto" width="200"><div class="pie">b) Alta de producto</div></figure>
<figure><img src="capturas/android/17-eliminar-confirmacion.png" alt="Eliminar" width="200"><div class="pie">c) Confirmación al eliminar</div></figure>
</div>
<p class="leyenda">Productos</p>

<div class="capturas">
<figure><img src="capturas/android/18-escaner-camara.png" alt="Escáner" width="200"><div class="pie">a) Escáner de códigos</div></figure>
<figure><img src="capturas/android/20-open-food-facts.png" alt="Open Food Facts" width="200"><div class="pie">b) Sugerencia de Open Food Facts</div></figure>
<figure><img src="capturas/android/34-producto-vencimiento.png" alt="Vencimiento" width="200"><div class="pie">c) Vencimiento y stock mínimo</div></figure>
</div>
<p class="leyenda">Escáner, sugerencias y vencimiento</p>

<div class="capturas">
<figure><img src="capturas/android/35-filtro-por-vencer.png" alt="Por vencer" width="200"><div class="pie">a) Filtro Por vencer</div></figure>
<figure><img src="capturas/android/36-por-reponer.png" alt="Por reponer" width="200"><div class="pie">b) Filtro Por reponer</div></figure>
<figure><img src="capturas/android/22-ubicacion-producto.png" alt="Ubicación" width="200"><div class="pie">c) Ubicación en el depósito</div></figure>
</div>
<p class="leyenda">Filtros del inventario y ubicación</p>

### 7.4 Contar stock sacudiendo el celular

1. En **Inventario**, toca **Contar stock** y elige el producto.
2. Sacude el celular: cada sacudida fuerte suma una unidad (también puedes corregir el número a mano).
3. Toca **Actualizar stock**. El stock del producto se reemplaza por lo contado.

<div class="capturas">
<figure><img src="capturas/android/21-contar.png" alt="Contar stock" width="200"><div class="pie">a) Contar stock</div></figure>
<figure><img src="capturas/android/19-escaner-abre-producto.png" alt="Escáner abre producto" width="200"><div class="pie">b) Un código conocido abre su producto</div></figure>
<figure><img src="capturas/android/37-fecha-invalida.png" alt="Fecha inválida" width="200"><div class="pie">c) Validación de una fecha que no existe</div></figure>
</div>
<p class="leyenda">Conteo, escáner y validación de fecha</p>

### 7.5 Clientes, fiado y comprobantes

La pestaña **Clientes** tiene dos chips: **Clientes** y **Comprobantes**.

**Registrar un cliente de mostrador** (alguien que no usa la app): toca **Registrar cliente**, escribe nombre y teléfono (7 a 15 dígitos) y guarda.

**Anotar una venta fiada:**

1. Toca el cliente para abrir su detalle (deuda, límite e historial).
2. Toca **Anotar cargo**, escribe el monto (mayor que 0) y una descripción opcional, y confirma.

**Corregir la deuda:** **Ajuste**, con un monto positivo o negativo y una descripción obligatoria. La deuda nunca se borra ni se sobrescribe: cada cambio queda en el historial.

**Cambiar el límite de crédito:** edita el límite en el detalle y toca **Guardar límite**; si lo dejas vacío vuelve al valor por defecto de la tienda.

**Revisar comprobantes:**

1. En el chip **Comprobantes**, filtra **Por aprobar**.
2. Revisa la captura (un PDF se abre con **Abrir PDF** en el visor del celular).
3. Toca **Aprobar** (baja la deuda) o **Rechazar** escribiendo el motivo (mínimo 3 caracteres). El cliente recibe un aviso.

<div class="capturas">
<figure><img src="capturas/android/27-clientes.png" alt="Clientes" width="200"><div class="pie">a) Clientes con su deuda</div></figure>
<figure><img src="capturas/android/28-detalle-cliente.png" alt="Detalle" width="200"><div class="pie">b) Detalle: límite, cargo y ajuste</div></figure>
<figure><img src="capturas/android/23-admin-ve-comprobante.png" alt="Comprobante" width="200"><div class="pie">c) Revisión de un comprobante</div></figure>
</div>
<p class="leyenda">Clientes y crédito</p>

<div class="capturas dos">
<figure><img src="capturas/android/40-comprobante-pdf.png" alt="Comprobante PDF" width="200"><div class="pie">a) Comprobante en PDF</div></figure>
<figure><img src="capturas/android/41-pdf-en-visor.png" alt="PDF en visor" width="200"><div class="pie">b) El PDF en el visor del sistema</div></figure>
</div>
<p class="leyenda">Comprobantes en PDF</p>

### 7.6 Avisos

La pestaña **Avisos** indica si las notificaciones están activas en este celular (**Activar avisos** o **Abrir ajustes**), qué se avisa al administrador y los avisos recibidos en la sesión. Tocar un aviso abre su pantalla.

| Aviso | A quién | Cuándo |
|---|---|---|
| Nuevo pedido | Administrador | Un cliente envía una solicitud |
| Comprobante nuevo | Administrador | Un cliente sube un comprobante |
| Productos por vencer | Administrador | Una vez por día, si hay productos que vencen en 7 días o menos |
| Tu pedido está listo | Cliente | El pedido pasa a Lista para retirar |
| Tu pedido está por vencer | Cliente | Poco antes de que venza su pedido (una sola vez) |
| Comprobante aprobado o rechazado | Cliente | La tienda revisa su comprobante |

<div class="capturas">
<figure><img src="capturas/android/29-avisos.png" alt="Avisos" width="200"><div class="pie">a) Pestaña Avisos</div></figure>
<figure><img src="capturas/android/38-push-por-vencer.png" alt="Productos por vencer" width="200"><div class="pie">b) "Productos por vencer"</div></figure>
<figure><img src="capturas/android/39-push-pedido-por-vencer.png" alt="Pedido por vencer" width="200"><div class="pie">c) "Tu pedido está por vencer"</div></figure>
</div>
<p class="leyenda">Notificaciones</p>

## 8. Mensajes, validaciones y situaciones frecuentes

### 8.1 Sin conexión

- Se muestra una banda ámbar **"Sin conexión · datos del …"** con la fecha de la última copia guardada. Puedes seguir consultando.
- **Cliente:** puedes armar y enviar un pedido. Queda en **Por enviar** y se envía solo al volver la red (también con **Sincronizar ahora**). Aunque se reintente varias veces, la tienda lo recibe una sola vez. Si al llegar ya no hay stock o superaste tu límite, el pedido queda **No aceptada** con el motivo, y puedes pasarlo al carrito o descartarlo.
- **Editar, cancelar, subir comprobantes y todo lo del administrador necesita conexión.** La app lo dice antes y no pierde lo escrito.

<div class="capturas">
<figure><img src="capturas/android/09-sin-conexion-carrito.png" alt="Sin conexión" width="200"><div class="pie">a) Banda sin conexión</div></figure>
<figure><img src="capturas/android/10-por-enviar.png" alt="Por enviar" width="200"><div class="pie">b) Pedido Por enviar</div></figure>
<figure><img src="capturas/android/11-sincronizada.png" alt="Sincronizada" width="200"><div class="pie">c) Enviado al volver la red</div></figure>
</div>
<p class="leyenda">Uso sin conexión</p>

### 8.2 Servidor dormido ("Despertando el servidor…")

El servidor de la tienda usa un plan gratuito que se **duerme tras 15 minutos sin uso**. La primera petición después de eso puede tardar hasta un minuto. Si al ingresar la espera pasa de 3 segundos, la app muestra **"Despertando el servidor, puede tardar hasta un minuto…"** (o "La conexión está lenta. Seguimos intentando…"). No es un error: espera sin cerrar la app. Al abrir la lista por primera vez puede verse "Conectando… la primera vez puede tardar hasta un minuto".

### 8.3 Mensajes frecuentes

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| Correo o contraseña incorrectos | Los datos no coinciden con ninguna cuenta | Revisa el correo y la contraseña |
| No hay conexión con el servidor. Revisa tu internet e intenta de nuevo | No hay red o el servidor no respondió | Revisa Wi-Fi o datos y reintenta |
| El servidor tardó demasiado en responder. Intenta de nuevo | Se agotó el tiempo de espera | Reintenta en unos segundos |
| La tienda tardó en responder y no sabemos si se guardó… | Una escritura pudo haberse guardado | **Actualiza la lista antes de repetir** para no duplicar |
| Tu sesión expiró. Inicia sesión de nuevo | La sesión venció (dura 7 días) o se cerró desde otro celular | Vuelve a ingresar |
| Demasiados intentos (429) | Se superó el límite de intentos de acceso (10 rechazos por correo cada 15 minutos) | Espera 15 minutos o revisa tus datos |
| El código no coincide | El código de retiro no es el del pedido | Pide al cliente que lo revise en Mis solicitudes |
| La solicitud cambió de estado. Actualiza e intenta de nuevo | Otro usuario la cambió antes | Desliza para actualizar |
| Tu deuda supera tu límite de crédito… | El cliente no puede hacer pedidos nuevos | Subir un comprobante en Mi cuenta |
| Ya no quedan unidades | El producto se agotó | Quitarlo del pedido |
| Esa fecha no existe | Fecha de vencimiento inválida | Elegirla con el calendario |

### 8.4 Permisos

| Permiso | Cuándo se pide | Si lo niegas |
|---|---|---|
| Notificaciones | Al iniciar sesión | La app funciona, pero sin avisos. Actívalos luego en **Avisos > Activar avisos** |
| Cámara | Al tomar una foto o escanear | Puedes elegir de la galería o escribir el código. Si el sistema ya no vuelve a preguntar, aparece **Abrir ajustes** |
| Ubicación | Al tocar **Registrar ubicación** (solo administrador) | El producto se guarda sin ubicación; **Abrir ajustes** permite concederlo después |

La app no pide micrófono, contactos ni ubicación en segundo plano.

### 8.5 Preguntas frecuentes

- **¿Puedo usar la app en dos celulares?** Sí, con la misma cuenta. Al cambiar la contraseña se cierran las sesiones de los otros celulares.
- **¿Qué pasa con mis datos al salir?** Se borran del celular la copia local, el perfil y la sesión. Los pedidos por enviar de esa cuenta se conservan para cuando vuelvas a entrar.
- **Toqué el grupo de avisos y solo se abrió la app.** Es el comportamiento de Android: toca el aviso individual para ir a su pantalla.
- **¿Se puede pedir a domicilio o pagar en línea?** No: los pedidos se retiran y se pagan en el local.
