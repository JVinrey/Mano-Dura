# Registro de incidencias y optimizaciones

Errores reales encontrados durante el desarrollo, con su causa, la corrección y cómo se comprobó. Salen de los informes de cada etapa, de la revisión final independiente y de los commits de los dos repositorios. Los commits de la app son de este repositorio; los del backend, del repositorio Laravel.

**Columnas.** *Prueba* dice qué comprueba que no vuelva a pasar: "Jest" o "PHPUnit" (prueba automática que fallaba antes del arreglo), "Navegador" (recorrido real), "Docker" (imagen del contenedor) o "—" (sin prueba específica).

## 1. App

| N.º | Problema | Causa | Corrección | Commit | Prueba |
|---|---|---|---|---|---|
| A1 | En Android no se podía subir ninguna foto de producto ni comprobante | El `fetch` del SDK 57 rechaza el objeto `{ uri, name, type }` dentro de un `FormData` | Se leen los bytes con `expo-file-system` y se envían como archivo | `8089616` | Jest con la función real de Expo. Deducido del código de Expo: **no visto en un celular** |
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

## 2. Backend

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

## 3. Al preparar la entrega

| N.º | Problema | Causa | Corrección | Prueba |
|---|---|---|---|---|
| E1 | La versión web exportada seguía apuntando a otro servidor | Metro reutilizó su caché con el valor anterior de `EXPO_PUBLIC_API_URL` | Exportar con una caché limpia (`--clear`); anotado en `scripts/capturas.js` | Se buscó la dirección en el paquete exportado |
| E2 | La dirección por defecto de la app (`mano-dura-api-laravel.onrender.com`) responde 404 | El backend no está publicado | **Pendiente del equipo**: publicar en Render y Neon | Revisión final (C1) |

## 4. Revisión final independiente

Hallazgos de la revisión del 13 de diciembre de 2026 y su estado al cerrar esta documentación. "En integración" significa que la corrección está <!--d:estado.correcciones-->en la rama fix/revision-final, todavía sin integrar<!--/d-->.

| Hallazgo | Riesgo | Estado |
|---|---|---|
| C1. El backend no está publicado | Con un APK no se puede entrar | **Pendiente del equipo** |
| C2. No hay APK ni prueba en un celular | Criterio 9 en 0 y criterio 10 limitado | **Pendiente del equipo** |
| I1. Contenido debajo de las barras del sistema en Android | Tocar una pestaña puede activar Atrás | En integración: márgenes seguros |
| I2. El teclado tapa los campos en Android | Registro, código de retiro y nota ocultos | En integración |
| I3. Un APK release no acepta `http://` (sin plan B local) | Sin respaldo si Render falla | En integración: perfil EAS `demo` |
| I4. Push depende de pasos externos | Sin la variable de Firebase el APK sale sin push | **Pendiente del equipo** |
| I5. Cerrar sesión no revoca el token ni borra el perfil local | Token válido hasta 7 días; datos personales en el celular | En integración: `POST /auth/logout`, borrado del perfil al salir y `allowBackup: false` |
| I6. Credenciales en el historial de Git | Descuento por claves expuestas | **Pendiente del equipo**: restringir o rotar la clave de Firebase |
| I7. Repositorios sin publicar | No se puede entregar el enlace | **Pendiente del equipo** |
| I8. 20 intentos de acceso por IP cada 15 minutos | En el aula todos comparten la IP | En integración: límite por correo e IP (backend `848cfa8`) |
| Menor 1. Restar stock lee y después fija | Una reserva simultánea podía perderse en el conteo | En integración: `POST /productos/{id}/salida` |
| Menor 9. Comentarios que dicen "JWT" | Pregunta probable en la sustentación | Corregido en la documentación; el token es de Sanctum |
| Menor 10. Sin `versionCode` | Ficha de tienda incompleta | Pendiente: lo asigna EAS al compilar |
| Menor 11. Vulnerabilidades de npm | Ninguna alta ni crítica tras `npm audit fix` (informe A3); quedan 27 moderadas en herramientas de Expo, no en la app compilada | Sin cambios: el arreglo propuesto baja a Expo 52 |

Los demás menores (búsqueda sin tildes en el Catálogo, foto perdida si Android cierra la app con la cámara abierta, sin Abrir ajustes en Mi cuenta, sin reintento en la imagen de un comprobante, "Deuda total" distinta de "Por cobrar", detalle de cliente que descarta lo escrito) quedan como mejoras futuras.

## 5. Optimizaciones medidas

| Optimización | Antes | Después | Cómo se midió |
|---|---|---|---|
| Filas redibujadas al agregar al carrito (100 productos) | 10 | 1 | `src/pruebas/rendimiento.test.js` |
| Filas redibujadas al escribir 3 letras en el alta | 30 | 0 | Ídem |
| Filas redibujadas al sumar 1 al stock | 10 | 1 | Ídem |
| Filas redibujadas al escribir un código de 4 dígitos | 40 | 4 | Ídem |
| Registro de un error de base con un archivo | 2,97 MB (archivo de 1,1 MB) | 17 KB (archivo de 4 MB) | `ErroresBaseDatosTest` e imagen Docker |
| Peso de las 37 capturas de la entrega | 3,4 MB | 1,4 MB | `scripts/optimizar-png.py` |
| Consultas a Open Food Facts | Una por código | Lo ya consultado no se repite; tope propio de 10 por minuto (el de ellos es 15) | Jest |
| Memoria del contenedor (512 MB disponibles) | — | 70 MiB en reposo; pico de 105 MB con 20 subidas de 4 MB a la vez | `docker stats` (informe de la tarea 11) |

Los redibujos se cuentan en Jest, no son tiempos en un celular. Tiempos de arranque, fluidez y batería en Android: **sin medir**.
