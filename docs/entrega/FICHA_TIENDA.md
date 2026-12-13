# Ficha simulada de Google Play — Mano Poderosa

Publicación **simulada**: la app no se subió a Google Play ni a ninguna otra tienda. Esta ficha reúne lo que pediría Play Console, con datos tomados de la configuración real del proyecto (`app.json`, `app.config.js`, `eas.json` y los manifiestos de las librerías).

## 1. Datos de la ficha

| Campo | Valor |
|---|---|
| Nombre de la app (máx. 30) | Mano Poderosa (13 caracteres) |
| Descripción corta (máx. 80) | Pide en tu tienda de barrio, retira con un código y revisa tu cuenta al día. (76 caracteres) |
| Categoría | Compras |
| Etiquetas | Tienda, pedidos, inventario, fiado |
| Clasificación de contenido | Apta para todo público (estimada: no tiene violencia, contenido sexual, apuestas, compras dentro de la app ni chat entre usuarios). La clasificación real la asigna el cuestionario IARC de Play Console |
| Precio | Gratis, sin anuncios ni compras dentro de la app |
| Paquete | `com.manodura.tienda` |
| Versión | <!--d:versiones.app-->1.0.0<!--/d--> (código de versión: <!--d:versiones.versionCode-->[COMPLETAR: versionCode que asigne EAS al compilar]<!--/d-->) |
| Plataforma | Android. El mismo código corre en iOS y web, pero solo se prepara el APK de Android |
| Correo de contacto | [COMPLETAR: correo del equipo para la ficha] |
| Política de privacidad | Sección 5 de este documento; dirección pública: [COMPLETAR: dirección donde se publique] |
| APK | <!--d:estado.apk-->No. El APK todavía no existe: falta compilarlo con EAS (perfil preview), instalarlo y probarlo en un celular.<!--/d--> |

## 2. Descripción larga

> **Tu tienda de barrio, en el celular.**
>
> Mano Poderosa conecta a la tienda con sus clientes de siempre. Pides desde tu casa, la tienda te lo prepara y lo retiras en el local diciendo un código de 4 dígitos. Sin delivery y sin pagar por adelantado.
>
> **Para clientes**
> • Mira el catálogo con fotos, precios y disponibilidad.
> • Arma tu pedido, agrégale una nota y envíalo. Puedes editarlo o cancelarlo mientras esté pendiente.
> • ¿Sin señal? Arma el pedido igual: se envía solo cuando vuelva la conexión, sin duplicarse.
> • Revisa cuánto debes, tu límite de crédito y cada movimiento de tu cuenta.
> • Sube la foto de tu comprobante de pago para que la tienda lo apruebe.
>
> **Para la tienda**
> • Resumen del día: pedidos por preparar, listos para retirar y comprobantes por revisar.
> • Pedidos paso a paso: en preparación, listo y entregado, con el código del cliente y la forma de pago (efectivo, transferencia, crédito o pago parcial).
> • Inventario con foto, código de barras y ubicación en el depósito. Escanea un código y, si el producto está en Open Food Facts, la app te sugiere el nombre y la foto.
> • Cuenta el stock sacudiendo el celular, una sacudida por unidad.
> • Clientes de mostrador, ventas fiadas, ajustes y límite de crédito: la deuda se calcula con cada movimiento, nunca se sobrescribe.
>
> Datos de productos: Open Food Facts (ODbL); fotos de Open Food Facts con licencia CC BY-SA.

## 3. Recursos gráficos

| Recurso | Archivo | Formato |
|---|---|---|
| Ícono de la tienda | [`tienda/icono-512.png`](tienda/icono-512.png) | 512 × 512, PNG de 32 bits, sale de `assets/icon.png` |
| Gráfico destacado | [`tienda/grafico-destacado-1024x500.png`](tienda/grafico-destacado-1024x500.png) | 1024 × 500, PNG de 24 bits, con dos capturas reales |
| Capturas de teléfono | [`capturas/`](capturas/) (390 × 844 a escala 2: 780 × 1688) | Del navegador. Para la ficha conviene usar las del celular: [COMPLETAR: capturas tomadas en el celular] |
| Capturas de tableta | `capturas/36-tableta-catalogo.png`, `capturas/37-tableta-solicitudes.png` | 820 × 1180 a escala 1,5 |

Los dos gráficos se regeneran con `scripts/graficos-tienda.js`. El ícono de la app en Android es adaptable: fondo `#0A0A0A` con las letras "MP" (`assets/android-icon-*.png`).

## 4. Permisos de Android

Lista armada con `npx expo config --type introspect` y los manifiestos de las librerías instaladas. El manifiesto final solo se ve en el APK: al tenerlo, confirmarla con `aapt dump permissions <apk>` o con Ajustes > Apps > Mano Poderosa > Permisos.

### Los que pide al usuario

| Permiso | Para qué lo usa la app | Cuándo se pide |
|---|---|---|
| `CAMERA` | Fotografiar productos y comprobantes, y leer códigos de barras | Al tocar Tomar foto o Escanear. Si se niega, se puede elegir de la galería o escribir el código |
| `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` | Registrar en qué parte del depósito está un producto (solo el administrador) | Al tocar Registrar ubicación. Solo con la app abierta, nunca en segundo plano |
| `POST_NOTIFICATIONS` (Android 13 o posterior) | Avisos de pedido nuevo, pedido listo y comprobante revisado | Al iniciar sesión, si todavía no se decidió |
| Fotos (selector del sistema) | Elegir la foto de un producto o de un comprobante | Al tocar Galería. En Android 13 o posterior el selector no necesita permiso |

### Los que no pide al usuario

| Permiso | Origen | Justificación |
|---|---|---|
| `INTERNET` | App | Hablar con el backend, Open Food Facts y el servicio de avisos |
| `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE` | `expo-network` | Saber cuándo vuelve la red para enviar los pedidos en espera |
| `VIBRATE` | Plantilla de Expo, `expo-notifications` | Vibración de los avisos |
| `RECEIVE_BOOT_COMPLETED` | `expo-notifications` | Conservar los avisos programados tras reiniciar |
| `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` (solo hasta Android 12) | `expo-image-picker`, `expo-file-system` | Leer la foto elegida en versiones antiguas de Android |

### Revisar antes de publicar

| Permiso | Situación | Recomendación |
|---|---|---|
| `RECORD_AUDIO` | Bloqueado en `app.json` (`blockedPermissions`); el escáner no graba audio | Ninguna |
| `ACTIVITY_RECOGNITION` | Lo declara `expo-sensors` (podómetro); la app solo usa el acelerómetro, que no necesita permiso | Agregarlo a `blockedPermissions` |
| `SYSTEM_ALERT_WINDOW` | Aparece en la plantilla de manifiesto de Expo; la app no dibuja sobre otras apps | Agregarlo a `blockedPermissions` y confirmar en el APK |

## 5. Seguridad de los datos (formulario de Play Console)

| Pregunta | Respuesta |
|---|---|
| ¿Recopila o comparte datos? | Recopila. No los vende ni los comparte con fines publicitarios |
| ¿Datos cifrados en tránsito? | Sí: HTTPS con el backend publicado. Un APK de tipo release no permite `http://` |
| ¿Se puede pedir el borrado? | Sí, por correo a [COMPLETAR: correo de contacto]. La app no tiene un botón para borrar la cuenta |

| Tipo de dato | Qué | Obligatorio | Para qué |
|---|---|---|---|
| Información personal | Nombre, correo y teléfono de la cuenta | Sí | Cuenta, vínculo con el cliente de mostrador |
| Información financiera | Pedidos, deuda, pagos y montos de comprobantes | Sí | Funcionamiento de la tienda y del crédito |
| Fotos | Fotos de productos y de comprobantes que sube la persona | No | Catálogo y revisión de pagos |
| Ubicación precisa | Coordenadas del depósito de un producto (solo administrador) | No | Encontrar el producto |
| Identificadores del dispositivo | Token de notificaciones de Expo | No | Enviar avisos a ese celular |

Datos que **no salen del celular**: el perfil de la pantalla Cuenta (nombre, correo, teléfono, dirección, cédula y foto), la copia de los datos para usar sin conexión, el carrito y los pedidos en espera. El token de sesión se guarda cifrado con SecureStore.

## 6. Política de privacidad

**Mano Poderosa — Política de privacidad**
Vigente desde: [COMPLETAR: fecha de publicación]. Responsable: [COMPLETAR: nombre del equipo o de la tienda] — [COMPLETAR: correo de contacto].

**Qué datos usamos.** Para crear tu cuenta pedimos nombre, correo, teléfono y una clave. La clave se guarda en el servidor con un algoritmo de un solo sentido (bcrypt): nadie puede leerla. Con tu uso se registran tus pedidos, tu deuda, tus pagos y las fotos de comprobantes que subas. Si administras la tienda, también las fotos y la ubicación del depósito de los productos.

**Para qué.** Solo para que funcionen los pedidos, el retiro en el local y la cuenta de crédito con la tienda. No hay publicidad, perfiles comerciales ni venta de datos.

**Dónde se guardan.** En el servidor de la tienda (API en Render, región Oregón, Estados Unidos; base PostgreSQL en Neon, región [COMPLETAR: región elegida en Neon]) y, en parte, en tu celular:
- El token de sesión, cifrado con el almacén seguro del sistema.
- Una copia de tus datos, para verlos sin conexión, y los pedidos que esperan red. Al cerrar sesión se borra la copia; los pedidos en espera quedan en el celular hasta que vuelvas a entrar con tu cuenta.
- El perfil de la pantalla Cuenta (incluida la cédula, si la escribes) queda **solo en el celular** y nunca se envía al servidor. Borrarlo al cerrar sesión y excluirlo de las copias de seguridad de Android es una corrección <!--d:estado.correcciones-->en la rama fix/revision-final, todavía sin integrar<!--/d-->.

**Con quién se comparten.**
- **Expo y Firebase Cloud Messaging** (Google): reciben el token de tu celular y el texto de cada aviso, para entregarlo. El aviso de pedido nuevo incluye el nombre del cliente y el total.
- **Open Food Facts**: cuando el administrador escanea un código, la app envía **solo el número del código de barras**, sin la sesión ni datos personales.
- Nadie más, salvo obligación legal.

**Quién ve qué.** Cada cliente ve solo sus pedidos, su deuda y sus comprobantes; lo controla el servidor. La tienda ve los datos de todos sus clientes. Las fotos de comprobantes son privadas.

**Cuánto tiempo.** La sesión vence a los 7 días. Los movimientos de la cuenta no se borran ni se modifican, porque son el historial de la deuda: si hay un error se corrige con un ajuste. La app no tiene una opción para borrar la cuenta: si lo pides, el equipo lo hace a mano en el servidor. Se quitan tus datos personales y se conservan los movimientos sin identificarte, salvo que la ley pida otra cosa.

**Tus derechos.** Puedes pedir una copia de tus datos, corregirlos o borrarlos escribiendo a [COMPLETAR: correo de contacto]. Respondemos en un plazo de [COMPLETAR: plazo, por ejemplo 15 días].

**Menores.** La app no está dirigida a menores de 13 años.

**Cambios.** Si esta política cambia, lo avisaremos en la app antes de que rija.
