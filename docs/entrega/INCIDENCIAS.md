# Registro de incidencias y optimizaciones

Errores reales encontrados durante el desarrollo, con su causa, la corrección y cómo se comprobó. Salen de los informes de cada etapa, de la revisión final independiente y de los commits de los dos repositorios. Los commits de la app son de este repositorio; los del backend, del repositorio Laravel.

**Columnas.** *Prueba* dice qué comprueba que no vuelva a pasar: "Jest" o "PHPUnit" (prueba automática que fallaba antes del arreglo), "Navegador" (recorrido real), "Docker" (imagen del contenedor), "Emulador" (APK en un emulador Android) o "—" (sin prueba específica).

## 1. App

| N.º | Problema | Causa | Corrección | Commit | Prueba |
|---|---|---|---|---|---|
| A1 | En Android no se podía subir ninguna foto de producto ni comprobante | El `fetch` del SDK 57 rechaza el objeto `{ uri, name, type }` dentro de un `FormData` | Se leen los bytes con `expo-file-system` y se envían como archivo | `8089616` | Jest con la función real de Expo; en el emulador se subieron fotos de producto y comprobantes |
| A2 | En el celular, un tiempo agotado se informaba como "sin conexión" | El `fetch` de Expo no rechaza con un `AbortError` | Se pregunta a la señal de cancelación, no al tipo de error | `8089616` | Jest |
| A3 | Si la respuesta de un pedido se perdía, reintentar podía duplicarlo | La petición no tenía forma de reconocerse al repetirse | Cada pedido lleva una `claveIdempotencia` (UUID) guardada antes del primer envío; el servidor devuelve el original | `cb737b5`, backend `2b8a842` | Jest, PHPUnit, Navegador (tres envíos, una reserva) |
| A4 | Una respuesta tardía de la cuenta anterior cerraba la sesión de la cuenta nueva | El 401 no comprobaba con qué token se había pedido | Solo cierra la sesión si el token es el actual | `cd31267` | Jest (`05013b0`) |
| A5 | El conteo de inventario decía "actualizado" aunque fallara, y se perdía lo contado | Se confirmaba antes de la respuesta del servidor | Se confirma solo cuando el servidor lo guardó | `d295e00` | Jest (`05013b0`) |
| A6 | Si el servidor guardaba pero fallaba la recarga, la app decía que había fallado; la persona repetía y duplicaba | Guardar y recargar se trataban como un solo paso | "Guardado, no se pudo actualizar" | `9ae9e66` | Jest (`775ba00`) |
| A7 | Una recarga vieja, o de otra cuenta, pisaba datos nuevos | Respuestas sin orden | Recargas numeradas; cada sesión con su `key` | `9ae9e66` | Jest (`775ba00`) |
| A8 | Dos toques rápidos en "−" leían el mismo stock y se perdía uno | Dos peticiones en paralelo | Los cambios de stock van en fila | `9ae9e66` | Jest |
| A9 | Dos toques muy rápidos en Ingresar, Crear cuenta o Agregar producto enviaban dos veces | El botón se apagaba después del segundo toque | Bloqueo inmediato con una referencia | `ad6f563`, `84fbcbb` | Jest |
| A10 | Un tiempo agotado en un cargo o un alta decía que había fallado | No se distinguía "falló" de "no se sabe" | Dice que no se sabe si se guardó y que se revise antes de repetir | `d908db8` | Jest |
| A11 | Si fallaba un envío pero no una lectura, no aparecía la banda "Sin conexión" | La banda solo miraba las lecturas | Un envío fallido también marca la falta de conexión | `a59f746` | Jest; hallado en el navegador |
| A12 | "Solo hay 0 unidades" | Texto armado sin el caso 0 | "Ya no quedan unidades" | `f151a0d` | Jest |
| A13 | Una respuesta 2xx que no era JSON (por ejemplo, la página de un Wi-Fi público) se tomaba como éxito | No se validaba el cuerpo | Error `RESPUESTA_INVALIDA` | `cb737b5` | Jest |
| A14 | La push de prueba abría una pantalla que no existe | Nombre de pantalla viejo en `scripts/enviar-push.js` | Apunta a Mis solicitudes | `02d8152` | — |
| A15 | `google-services.json` estaba versionado | Se subió al configurar Firebase | Fuera de Git; llega a EAS como variable de tipo archivo. **Sigue en el historial** | `bf867ab` | — |
| A16 | Contraste bajo: gris sobre relleno 4,31:1 y placeholders 2,29:1 | Colores elegidos a ojo | Ambos a 4,85:1 (AA) | `d98d7f4` | Medido por script (informe A4) |
| A17 | Controles de 32 a 40 px que dependían de `hitSlop`, que no funciona en web | Tamaños pequeños | Todo control mide 44 px o más | `d98d7f4` | Medido por script |
| A18 | En tableta el contenido se estiraba de borde a borde | Sin ancho máximo | Columna centrada de 680 px | `d98d7f4` | Navegador (capturas 36 y 37) |
| A19 | Los textos de Inicio se cortaban a mitad de palabra a 320 px | Filas sin ajuste | Textos que pasan de línea | `c3942d0` | Navegador, 320 px |

## 2. Fallos que solo aparecieron en Android

Encontrados en el emulador Android 16 con el APK de prueba (rondas 1 a 4, ver [PLAN_DE_PRUEBAS.md](PLAN_DE_PRUEBAS.md)). Ninguno se veía en Jest ni en el navegador: son la razón por la que la prueba en Android era imprescindible. Las capturas de antes y después están en [`capturas/android/incidencias/`](capturas/android/incidencias/) y [`capturas/android/`](capturas/android/).

| N.º | Problema | Causa | Corrección | Commit | Verificación |
|---|---|---|---|---|---|
| AN1 | **Grave.** El administrador nunca veía la captura de un comprobante: "No se pudo mostrar la captura"; Reintentar no ayudaba | `ImagenComprobante.jsx` pasaba `{ uri, headers }` como objeto, y `Image` de React Native 0.86.3 en Android solo copia los encabezados si la fuente es una lista. La imagen se pedía sin `Authorization` y el servidor respondía 404 (un `HEAD` con el token daba 200) | La fuente se pasa como lista: `[{ uri, headers }]` | `21badb8` | Emulador: la petición lleva el token (200) y se ven PNG y foto de cámara; Jest |
| AN2 | **Importante.** Con "Precisión de ubicación" de Google apagada, tras "No, gracias" la app decía "No se pudo obtener la ubicación actual" aunque el GPS y el permiso estuvieran bien | `getCurrentPositionAsync` pedía mostrar el diálogo de ajustes de Google y fallaba con `ERR_LOCATION_SETTINGS_UNSATISFIED` al rechazarlo. El mismo código estaba copiado en el alta de producto y en Sensores | Un servicio común (`src/services/ubicacion.js`) que no pide ese diálogo y reintenta; lo usan las dos pantallas | `d5ec7f0` | Emulador: ubicación obtenida en producto y en Sensores; Jest |
| AN3 | El teclado tapaba el botón Ingresar del login y campos del registro (hallazgo I2 de la revisión, confirmado en la ronda 1) | El contenido no se desplazaba al abrir el teclado y no respetaba las barras del sistema | Márgenes seguros y un contenedor común para el teclado; el login ya no pasa por detrás de la hora al desplazar | `fb467f6`, `a08ad57`, `8385a39` | Emulador con gestos y con tres botones; Jest (`pantalla.test.js`) |
| AN4 | En el escáner, al cerrar el teclado con Atrás la cámara no volvía; había que cerrar y reabrir | El campo conservaba el foco y la cámara solo volvía en `onBlur` | Se escucha el cierre del teclado y se quita el foco | `3a0c781` | Emulador |
| AN5 | Los avisos locales salían por el canal de respaldo de Expo, no por el canal "Avisos de Mano Poderosa" | La notificación inmediata (`trigger: null`) no indicaba `channelId` | Se publica en el canal `default` de la app | `a845011` | Emulador: canal `default` |
| AN6 | La push con la app en segundo plano llegaba sin banner | El servidor no indicaba el canal y Android usaba `fcm_fallback_notification_channel` | `channelId: default` en `AvisosServicio` | backend `d6d21b4` | Emulador: banner en segundo plano y con la app cerrada |
| AN7 | La app no pedía el permiso de notificaciones ni obtenía el token en un emulador, aunque tuviera servicios de Google | Un corte con `Device.isDevice` de `expo-device` | Se quitó el corte y la dependencia | `4611a95` | Emulador: token registrado en `push_tokens` y push recibida |
| AN8 | El botón "Pasar a En preparación" se cortaba ("Pasar a En prepara…") | Texto largo para el ancho del botón | Rótulos cortos: Preparar, Marcar lista | `825308a` | Emulador (captura 13) |
| AN9 | Mientras se enviaba un pedido, Solicitud mostraba "Tu solicitud está vacía" con el botón girando | El carrito se vaciaba antes de terminar el envío | Se vacía al terminar | `61b57af` | Emulador |
| AN10 | El APK declaraba permisos que la app no usa: `SYSTEM_ALERT_WINDOW`, `ACTIVITY_RECOGNITION`, `USE_BIOMETRIC`, `USE_FINGERPRINT` | Plantilla de Expo y librerías | `blockedPermissions` en `app.json` | `15bc2f6` | `aapt2 dump permissions` sobre el APK; el conteo por sacudidas sigue funcionando |
| AN11 | Con Solicitudes abierta, una push no actualizaba la lista: había que cambiar de pestaña | Solo se releía al volver a la pestaña o a la app | La lista se relee al llegar un aviso | `7be718e` | Emulador, ronda 4: aparece sola en ~1 s, para el administrador y para el cliente (capturas 30 y 31) |
| AN12 | Avisos decía "Todavía no se pidieron permisos" aunque el permiso ya se había concedido al entrar | El estado inicial de la pantalla no consultaba el permiso | Se consulta al abrir la pantalla | `d6fbd72` | Emulador, ronda 4 (captura 29) |
| AN13 | Salir sin red cierra la sesión en el celular, pero el token sigue válido en el servidor | `POST /auth/logout` no llega y no se reintenta | La revocación queda pendiente en SecureStore y se reenvía con ese token al volver la red, al abrir la app y al entrar; 204 o 401 la resuelven; se descarta a los 7 días | `52054be`, `8d76ac8`, `52cbe97` | Jest y emulador, ronda 4 + consulta a la base: se revoca ~1 s después de volver la red, ~2 s después de reabrir la app, y al entrar con otra cuenta (la sesión nueva sigue) |
| AN14 | Avisos decía "Aún no disponible" en el token push aunque ya se había registrado al entrar | La pantalla solo mostraba el token obtenido con su propio botón | Muestra, oculto, el token registrado al entrar | `d097b41` | **Solo Jest**: no se repitió en el emulador |
| AN15 | **Importante (ronda 6).** El primer aviso "Productos por vencer" del día se perdía: el administrador entraba y no le llegaba nada | Al entrar, la app pide `GET /productos` antes de registrar el token push; el servidor marcaba el día como avisado aunque no hubiera ningún dispositivo. Pasaba en cada primer ingreso tras salir (salir borra el token) o en una instalación nueva. Si el envío a Expo fallaba, el día también quedaba marcado | No se marca el día si no hay destinatarios ni si el envío falla, y los avisos pendientes salen al registrar el token | backend `f5023f0`, `822703e`, `d5cce19` | Emulador (ronda 7): token registrado y aviso en el mismo ingreso, una sola vez; PHPUnit, también con dos conexiones |
| AN16 | El mismo fallo en el aviso "Tu pedido está por vencer": sin token del cliente se marcaba como avisado | Misma causa que AN15 | Misma corrección | backend `f5023f0`, `822703e` | Emulador (ronda 7): no marca sin token y avisa al entrar la clienta |
| AN17 | Tras entregar un pedido, "Entregadas hoy" subía pero el gráfico de 7 días seguía en 0 hasta deslizar | Las estadísticas solo se releían al reconectar, al llegar un push o al deslizar; una escritura propia no las pedía | Entregar, avanzar y cancelar las releen, y también volver a Inicio; nunca dos lecturas a la vez | `12144e6` | Emulador (ronda 7): el servidor registró cada relectura |
| AN18 | El gráfico decía "Ventas" aunque sumaba lo fiado | Rótulo impreciso: el total incluye crédito y pagos parciales | "Vendido" en el chip, el total, el detalle y para lectores de pantalla | `dbd46c2` | Emulador (ronda 7) |
| AN19 | Las etiquetas "Vence mañana" no cambiaban al pasar la medianoche con la app abierta | Las filas con `memo` no recibían la fecha del día | `useHoy` da la fecha y cambia a medianoche o al volver a primer plano | `6415389` | Emulador: correcto al volver a primer plano. Con un salto del reloj el temporizador no se dispara: límite de la prueba, verificado en Jest |
| AN20 | Cosmético: el botón "Sin fecha" quedaba más abajo que la etiqueta de vencimiento | La etiqueta se pegaba arriba de la fila | Etiqueta centrada | `f69565a` | Emulador (ronda 7) |

Además, tocar el **grupo** de avisos de Android solo abre la app (comportamiento del sistema); tocar un aviso individual abre su pantalla.

### Antes y después

| Fallo | Antes | Después |
|---|---|---|
| AN1 Comprobante | `incidencias/comprobante-antes.png` | `incidencias/comprobante-despues.png` |
| AN2 GPS | `incidencias/gps-antes.png` | `incidencias/gps-despues.png` |
| AN3 Teclado en el login | `incidencias/i2-antes-login-teclado.png` | `incidencias/i2-despues-login-teclado.png` |
| AN4 Escáner | `incidencias/escaner-antes.png` | `incidencias/escaner-despues.png` |
| AN6 Canal de la push | `incidencias/push-canal-antes.png` (sin banner) | `24-push-segundo-plano.png` |
| AN17 Gráfico tras entregar | `incidencias/grafico-antes.png` | `incidencias/grafico-despues.png` |
| AN20 Sin fecha | `incidencias/sin-fecha-antes.png` | `incidencias/sin-fecha-despues.png` |

## 3. Backend

| N.º | Problema | Causa | Corrección | Commit | Prueba |
|---|---|---|---|---|---|
| B1 | Con un correo inexistente el login tardaba el doble: permitía saber qué correos tienen cuenta | Se calculaba un hash de relleno además de la comprobación | Una sola operación bcrypt por camino | `b810cb1` | PHPUnit (cuenta las operaciones) |
| B2 | `telefono` como arreglo en el registro respondía 500 | Faltaba validar el tipo | Validación de tipos | `b810cb1` | PHPUnit |
| B3 | Un texto con el carácter nulo daba 500 o 401 según el caso | PostgreSQL no acepta `\0` | Se rechaza de forma central con 400 | `213d991` | PHPUnit |
| B4 | Las pruebas de bloqueo pasaban aun sin `lockForUpdate` | Las pruebas no forzaban el cruce | Entregar solo si la reserva sigue "Lista" al guardar, y prueba que demuestra el bloqueo | `369d76d`, `c6254fb` | PHPUnit |
| B5 | Los registros de errores de la base incluían el hash de la clave y archivos completos (un archivo de 1,1 MB dejaba 2,97 MB de registro) | PostgreSQL agrega el detalle de la fila al mensaje | Se deja solo la primera línea del mensaje del servidor | `19e87e0` | PHPUnit; Docker: un archivo de 4 MB deja 17 KB de registro |
| B6 | El primer intento mostraba `ADMIN_CLAVE` en la traza de un error | La clave viajaba como parámetro | `#[SensitiveParameter]` | `a423897` | Docker: 0 apariciones de la clave |
| B7 | En el contenedor, la carpeta del código quedaba escribible | La imagen base la deja en 1777 | Permisos solo de lectura salvo `storage` y `bootstrap/cache` | `3136824` | Docker |
| B8 | Un POST con barra final se convertía en GET | Redirección 301 del `.htaccess` | Se quitó la redirección | `a423897` | Docker |
| B9 | Los rechazos tempranos (JSON mal formado, cuerpo grande) y `/salud` no llevaban la cabecera CORS | El middleware de validación corría antes que CORS | Va justo después de `HandleCors` | `28ec263` | PHPUnit |
| B10 | El sembrado podía convertir en administrador una cuenta de cliente | No miraba el rol | Falla con un mensaje claro | `f3f926f` | PHPUnit |
| B11 | Con un `.env.testing` distinto fallaban 19 pruebas | Las pruebas dependían del `.env` local | `phpunit.xml` fija 12 valores | `65488eb` | PHPUnit |
| B12 | La conexión a PostgreSQL en producción cifraba pero no verificaba el certificado | `sslmode=require` | `verify-full` con las autoridades del sistema | `1fa184f` | Docker, 6 combinaciones |
| B13 | Los decimales perdían cifras al convertirse a JSON en el contenedor | `serialize_precision` del `php.ini` | `precision` y `serialize_precision` en -1 | `ee5c2c6` | Docker |
| B14 | El README decía que la app debía incluir `/api/v1` en la dirección | Error de documentación | Corregido | `30482ee` | — |

### Revisiones de las mejoras (backend)

| N.º | Problema | Causa | Corrección | Commit | Prueba |
|---|---|---|---|---|---|
| B15 | El login tardaba 5,1 s con la CPU del plan gratuito de Render | bcrypt con 12 rondas (2,0 s con 0,1 CPU) y varias idas y vueltas por consulta a PostgreSQL | `BCRYPT_ROUNDS=10` (mínimo aceptado; la clave se rehace al entrar) y cada consulta en una sola ida y vuelta: 1,7 s medido con 0,1 CPU y 50 ms de latencia | `096e0cd`, `94b74cd` | `LoginRendimientoTest`; medición con Docker |
| B16 | Con el costo configurable, un correo inexistente podía tardar distinto que uno real; y un login simultáneo a un cambio de clave podía emitir una sesión con la clave vieja | Con un correo inexistente se calculaba un hash nuevo en lugar de comprobar uno del mismo costo; la sesión se emitía sin volver a mirar la clave guardada | Hash ficticio del mismo costo; no se emite la sesión si la clave cambió a la vez | `524a60b` | `AuthTest`, `AuthConcurrenciaTest` |
| B17 | Al cambiar la contraseña, los otros celulares seguían recibiendo los avisos de esa cuenta | Se cerraban las sesiones pero no se borraban sus tokens push | Se borran los tokens push de los demás dispositivos; la app envía el de este celular | `b81971e`, app `c92152a` | `CambiarClaveTest`; emulador (ronda 7) |
| B18 | Las rutas de avisos aceptaban como token push cualquier texto | Se validaba solo la longitud; el formato se miraba recién al enviar | Solo el formato `ExponentPushToken[…]` | `ca640bf` | `PushTest` |
| B19 | Con la base lenta, el envío de los avisos de vencimiento podía demorarse | Avisos enviados de a uno y consultas sin tiempo máximo | Avisos enviados juntos y tiempos cortos en las consultas | `d5cce19` | `AvisosVencimientoConcurrenciaTest` |

## 4. Al preparar la entrega

| N.º | Problema | Causa | Corrección | Prueba |
|---|---|---|---|---|
| E1 | La versión web exportada seguía apuntando a otro servidor | Metro reutilizó su caché con el valor anterior de `EXPO_PUBLIC_API_URL` | Exportar con una caché limpia (`--clear`); anotado en `scripts/capturas.js` | Se buscó la dirección en el paquete exportado |
| E2 | La dirección por defecto de la app (`mano-dura-api-laravel.onrender.com`) respondía 404 | El backend no estaba publicado | **Corregido**: publicado en Render y Neon el 14/12/2026 desde `ca640bf` | `/salud` responde; ronda 5 |
| E6 | El primer login en el servidor publicado tarda ~4 s y la primera petición tras 15 minutos sin uso, ~9 s o más | Plan gratuito de Render (0,1 CPU, se duerme) y Render (Oregón) y Neon (Ohio) en regiones distintas | La app explica la espera ("Despertando el servidor…"); abrir `/salud` un minuto antes de la demostración. Mover Render a Ohio bajaría el tiempo: **decisión del equipo** | Ronda 5; medición desde la PC |
| E3 | Con `php artisan serve` en Windows cada petición tardaba 2,5 s y un registro superó los 30 s de PHP (500 "Ocurrió un error inesperado") | Entorno: PHP sin opcache | Activar opcache y ejecutar `config:cache` y `route:cache`: unos 0,1 s por petición. Anotado en el README del backend (plan B en la PC) | Emulador |
| E4 | En el backend local de Windows ninguna push salía ("cURL error 60") | Entorno: PHP sin `curl.cainfo` ni `openssl.cafile` | Indicar el archivo de autoridades en `php.ini` (README del backend). El pedido no se ve afectado | Emulador |
| E5 | `DemoSeeder` falla si falta `DEMO_CLAVE` | Comportamiento previsto: no inventa claves | `ADMIN_CORREO`, `ADMIN_CLAVE` y `DEMO_CLAVE` se pasan como variables al sembrar (README del backend) | Emulador |

## 5. Revisión final independiente

Hallazgos de la revisión del 13 de diciembre de 2026 y su estado al cerrar esta documentación. Las correcciones están <!--d:estado.correcciones-->integradas en main (PR #2 y #3)<!--/d--> y se verificaron en el emulador salvo donde se indica.

| Hallazgo | Riesgo | Estado |
|---|---|---|
| C1. El backend no está publicado | Con el APK definitivo no se puede entrar | **Corregido**: publicado en Render y Neon. <!--d:estado.rondaRender-->Hecha. El APK final (main 52ecb89, solo https) se instaló limpio en el emulador y arranca contra el servidor publicado (arranque en frío 2,09 s, sin errores de TLS, cierres ni ANR; el APK solo contiene la dirección de Render), y la API publicada respondió con la cuenta demo de una clienta (login, productos con fechas de vencimiento, pedidos y cierre de sesión con 204). El recorrido completo en la app lo hizo el equipo en un celular físico con el APK de EAS (perfil preview) en diciembre de 2026: el flujo principal de cliente y administrador funcionó.<!--/d--> |
| C2. No hay APK ni prueba en un celular | Criterio 9 en 0 y criterio 10 limitado | **Corregido**: APK de prueba probado en un emulador Android 16 y APK de EAS (perfil preview) probado por el equipo en un celular físico contra Render (diciembre de 2026) |
| I1. Contenido debajo de las barras del sistema en Android | Tocar una pestaña puede activar Atrás | **Corregido** y verificado con gestos y tres botones |
| I2. El teclado tapa los campos en Android | Registro, código de retiro y nota ocultos | **Corregido** (AN3) |
| I3. Un APK release no acepta `http://` (sin plan B local) | Sin respaldo si Render falla | **Corregido**: perfil EAS `demo`; el APK del emulador es de ese tipo |
| I4. Push depende de pasos externos | Sin la variable de Firebase el APK sale sin push | **Parcial**: push de punta a punta en el emulador; falta cargar `GOOGLE_SERVICES_JSON` y la clave FCM V1 en EAS |
| I5. Cerrar sesión no revoca el token ni borra el perfil local | Token válido hasta 7 días; datos personales en el celular | **Corregido:** `POST /auth/logout`, borrado del perfil y `allowBackup: false`. Sin red, la revocación queda pendiente y se completa al volver la red (AN13) |
| I6. Credenciales en el historial de Git | Descuento por claves expuestas | **Pendiente del equipo**: restringir o rotar la clave de Firebase |
| I7. Repositorios sin publicar | No se puede entregar el enlace | **Corregido**: los dos en GitHub, en `main`. Los dos repositorios son públicos |
| I8. 20 intentos de acceso por IP cada 15 minutos | En el aula todos comparten la IP | **Corregido**: 10 rechazos por correo e IP y 300 intentos por IP (backend `848cfa8`). Falta comprobar la IP real detrás de Render |
| Menor 1. Restar stock lee y después fija | Una reserva simultánea podía perderse en el conteo | **Corregido**: `POST /productos/{id}/salida` |
| Menor 9. Comentarios que dicen "JWT" | Pregunta probable en la sustentación | **Corregido**: el token es de Sanctum |
| Menor 10. Sin `versionCode` | Ficha de tienda incompleta | **Corregido**: `versionCode` 1 en `app.json`, confirmado en el APK |
| Menor 11. Vulnerabilidades de npm | Ninguna alta ni crítica tras `npm audit fix`; quedan moderadas en herramientas de Expo, no en la app compilada | Sin cambios: el arreglo propuesto baja a Expo 52 |

Los demás menores también se corrigieron: búsqueda sin tildes (`69a749d`), foto recuperada si Android cierra la app con la cámara abierta (`390efd7`), Abrir ajustes en todos los permisos bloqueados y Reintentar en la imagen de un comprobante (`3ca5493`), "Deuda total" igual a "Por cobrar" y aviso antes de perder lo escrito en el detalle de un cliente (`2769815`).

## 6. Optimizaciones medidas

| Optimización | Antes | Después | Cómo se midió |
|---|---|---|---|
| Filas redibujadas al agregar al carrito (100 productos) | 10 | 1 | `src/pruebas/rendimiento.test.js` |
| Filas redibujadas al escribir 3 letras en el alta | 30 | 0 | Ídem |
| Filas redibujadas al sumar 1 al stock | 10 | 1 | Ídem |
| Filas redibujadas al escribir un código de 4 dígitos | 40 | 4 | Ídem |
| Registro de un error de base con un archivo | 2,97 MB (archivo de 1,1 MB) | 17 KB (archivo de 4 MB) | `ErroresBaseDatosTest` e imagen Docker |
| Peso de las 37 capturas del navegador | 3,4 MB | 1,4 MB | `scripts/optimizar-png.py` |
| Peso de 32 capturas de Android (720 × 1600; las 37 finales suman 3,0 MB) | 5,6 MB | 2,6 MB | Ídem |
| Tiempo de cada petición al backend local en Windows | 2,5 s | ~0,1 s | Opcache y cachés de configuración y rutas (E3) |
| Consultas a Open Food Facts | Una por código | Lo ya consultado no se repite; tope propio de 10 por minuto (el de ellos es 15) | Jest |
| Memoria del contenedor (512 MB disponibles) | — | 70 MiB en reposo; pico de 105 MB con 20 subidas de 4 MB a la vez | `docker stats` |

Referencia en el emulador (no es un celular: GPU por software): arranque en frío con mediana de 710 ms en 5 intentos y 119.550 KB de memoria (PSS) en el Catálogo ([PLAN_DE_PRUEBAS.md](PLAN_DE_PRUEBAS.md), sección 7). Batería y tiempos en un celular físico: **sin medir**.
