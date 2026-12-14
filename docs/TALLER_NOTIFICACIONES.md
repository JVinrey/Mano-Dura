# Taller 2.3 — Notificaciones push con Expo (Android)

> **Documento del taller, anterior a la versión final.** Algunos nombres cambiaron: el aviso local hoy se llama "Solicitud registrada" (`notificarSolicitudRegistrada`, llamada desde `src/navegacion/NavegadorCliente.jsx`), la pestaña es Mis solicitudes y las push las envía el backend Laravel. Los pasos de EAS y Firebase (sección 2) siguen vigentes. Desde el commit `4611a95` ya no se exige un celular físico (se quitó `expo-device`): un emulador Android con servicios de Google también obtiene el token. Así se demostró la push de punta a punta en un emulador Android 16 ([`PLAN_DE_PRUEBAS.md`](entrega/PLAN_DE_PRUEBAS.md), caso N10); falta en un celular físico.

> **La pantalla de prueba del taller se convirtió en la pantalla Avisos de la tienda** (`src/screens/AvisosScreen.jsx`, reemplaza a `NotificacionesPush.jsx`). Ya no muestra el token, ni "Mostrar completo", ni el botón de prueba local: dice si los avisos están activos en el celular ("Activar avisos" / "Abrir ajustes"), qué avisos recibe el administrador y los que llegaron en la sesión (tocarlos lleva a su pantalla). El registro del token sigue igual por debajo (`registrarParaPush` → `registrarTokenPush`). Por eso los pasos 9 a 11 y la lista de capturas de la sección 3 describen la pantalla anterior; para una prueba manual el token se obtiene del servidor (tabla de tokens push) y se envía con `scripts/enviar-push.js`.

Aplicación: **Mano Poderosa**. En este proyecto, el equivalente a "registrar una solicitud" es **confirmar una reserva** en el Catálogo: al confirmarla con éxito se dispara una notificación local.

---

## 1. Qué se implementó y dónde

| Archivo | Función / parte | Qué hace |
|---|---|---|
| `src/services/notificaciones.js` | `setNotificationHandler` (al cargar el módulo) | Muestra las notificaciones aunque la app esté abierta (banner + lista + sonido). |
| | `crearCanalAndroid()` | Crea el canal `default` ("Avisos de Mano Poderosa", importancia MAX). En Android 13+ debe existir **antes** de pedir el permiso. |
| | `registrarParaPush()` | Canal → `getPermissionsAsync` → `requestPermissionsAsync` → lee `projectId` → `getExpoPushTokenAsync`. Devuelve `{ ok, token, mensaje }`. |
| | `notificarLocal()` | Notificación local inmediata con `scheduleNotificationAsync` y `trigger: null`. |
| | `notificarReservaExitosa()` | Aviso "Reserva registrada". Solo se muestra si el permiso ya estaba concedido; si falla, no rompe la reserva. |
| | `ocultarToken()` | Muestra el token como `ExponentPushToken[abcd…wxyz]` para capturas. |
| `src/screens/NotificacionesPush.jsx` | Pantalla **Avisos** | Botón de permisos y token, token oculto/visible, prueba local, último aviso recibido y datos de la notificación tocada. |
| `App.js` | `reservar()` | Llama a `notificarReservaExitosa` **después** de validar el stock y guardar la reserva. |
| | `useEffect` con `addNotificationResponseReceivedListener` | Si se toca una notificación con `data.pantalla === 'reservas'`, abre la pestaña Reservas. |
| `src/components/MenuInferior.jsx` | Opción `notificaciones` | Pestaña "Avisos" en el menú inferior. |
| `app.json` | `android.package`, plugin `expo-notifications` | Configuración nativa (requiere compilar de nuevo). |
| `eas.json` | Perfiles `development`, `preview`, `production` | Development build en APK para instalar en el celular. |
| `scripts/enviar-push.js` | Script Node.js 18+ | Envía una push de prueba y consulta el recibo (receipt). |

En web la pantalla Avisos muestra "Disponible solo en Android" y las funciones no llaman a las APIs nativas.

---

## 2. Pasos que debes hacer tú (en orden)

> Antes de empezar: el `android.package` quedó como `com.manodura.tienda`. Si el docente pide un identificador único por equipo, cámbialo en `app.json` **antes** de crear la app en Firebase. Los dos deben coincidir exactamente.

1. **Un solo gestor de paquetes (ya resuelto).** El proyecto usa solo **npm**: se eliminaron `pnpm-lock.yaml` y `pnpm-workspace.yaml`, se ejecutó `npm install` y `npx expo-doctor` pasó 21/21 comprobaciones. Instala dependencias siempre con `npx expo install <paquete>` (usa npm) y no vuelvas a ejecutar `pnpm install`, porque crearía otra vez un segundo archivo de bloqueo.
2. **Cuenta Expo y proyecto EAS:**
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest whoami
   npx eas-cli@latest init
   ```
   Verifica que `app.json` ahora tenga `expo.extra.eas.projectId` con el ID real (no inventarlo ni copiarlo de otro equipo).
3. **Firebase:** en https://console.firebase.google.com crea un proyecto (sin Analytics) y agrega una app Android con el **mismo** `android.package` de `app.json`.
4. Descarga `google-services.json`, colócalo en la raíz del proyecto y agrega en `app.json`, dentro de `expo.android`:
   ```json
   "googleServicesFile": "./google-services.json"
   ```
5. En Firebase → Configuración del proyecto → **Cuentas de servicio** → generar clave privada (JSON). Es un archivo distinto de `google-services.json`. **No lo subas a Git ni lo compartas.** El `.gitignore` ya ignora `*-firebase-adminsdk-*.json` y `service-account*.json`.
6. Sube la clave a EAS:
   ```bash
   npx eas-cli@latest credentials
   ```
   Android → development → Google Service Account → **Push Notifications (FCM V1)** → cargar el JSON.
7. Compila la development build (tarda varios minutos en la nube):
   ```bash
   npx eas-cli@latest build --platform android --profile development
   ```
   Instala la APK en el celular desde el enlace o QR que muestra EAS.
8. Inicia el servidor para la development build:
   ```bash
   npx expo start --dev-client
   ```
9. En el celular: abre Mano Poderosa → **Avisos** → "Solicitar permisos y obtener token" → acepta el permiso.
10. Prueba local: "Probar notificación local". Luego reserva un producto en el Catálogo y verifica el aviso "Reserva registrada".
11. Prueba push: abre https://expo.dev/notifications, pega el token (botón "Mostrar completo" y mantener presionado para copiar), Title "Solicitud aprobada", Body "Tu solicitud fue revisada". Envía con la app **en primer plano** y luego **en segundo plano**.
12. Alternativa por terminal (también muestra el recibo de entrega):
   ```bash
   node scripts/enviar-push.js "ExponentPushToken[...]" "Solicitud aprobada" "Tu solicitud fue revisada"
   ```

---

## 3. Evidencias a capturar

Estado al cerrar la entrega: lo marcado se obtuvo en el emulador Android 16 (capturas en [`entrega/capturas/android/`](entrega/capturas/android/)); en un celular físico falta todo.

- [x] Diálogo del permiso de notificaciones en Android.
- [ ] Pantalla Avisos con estado "Activo" y token **oculto** (`ExponentPushToken[abcd…wxyz]`).
- [x] Notificación local de prueba en la barra (emulador).
- [x] Notificación "Solicitud registrada" después de enviar una solicitud (emulador, captura 07).
- [x] Push remota recibida con la app en primer plano (emulador).
- [x] Push remota recibida con la app en segundo plano y con la app cerrada (emulador, captura 24).
- [ ] Salida de `node scripts/enviar-push.js` con el ticket y el recibo (token recortado).
- [ ] Registro de error (sección 5).

No entregar: claves privadas, token completo, `google-services.json` ni el JSON de la cuenta de servicio.

---

## 4. Guía para la sustentación

| Pregunta | Respuesta corta |
|---|---|
| ¿Qué hace `getPermissionsAsync`? | Consulta el permiso actual **sin** mostrar ningún diálogo. |
| ¿Y `requestPermissionsAsync`? | Muestra el diálogo del sistema. Solo se llama si el permiso todavía no estaba concedido. |
| ¿Por qué se crea el canal antes? | En Android 13+ el diálogo de permiso solo aparece si existe al menos un canal. |
| ¿Qué hace `getExpoPushTokenAsync`? | Pide a Expo el identificador de este dispositivo para el `projectId` del proyecto. Necesita Internet y servicios de Google: un celular o un emulador con Google Play. |
| ¿Qué hace `scheduleNotificationAsync`? | Programa una notificación local; con `trigger: null` se muestra de inmediato. |
| ¿Cuándo se dispara la notificación de reserva? | En `reservar()` de `App.js`, después de validar el stock y guardar la reserva. Si no hay stock, la función sale antes y no avisa. |
| ¿Para qué sirven los listeners? | `addNotificationReceivedListener`: llegó un aviso con la app abierta. `addNotificationResponseReceivedListener`: el usuario tocó el aviso (aquí lleva a Reservas). Se eliminan con `.remove()` al salir. |
| ¿Para qué sirve `setNotificationHandler`? | Decide si se muestra el aviso cuando la app está en primer plano. Sin él, llega pero no se ve. |
| Local vs push | Local: la app la crea en el celular, sin servidor. Push: servidor → Expo Push Service → Firebase (FCM) → celular. Una local **no** demuestra que la push esté configurada. |
| ¿Por qué no sirve Expo Go? | Desde el SDK 53, Expo Go para Android no incluye push remotas. Se necesita una development build con `expo-notifications` y las credenciales FCM compiladas. |
| ¿Por qué recompilar al cambiar `app.json`? | Plugins, paquete y `google-services.json` son configuración nativa; una recarga de JavaScript no los aplica. |
| ¿El token es secreto? | No: solo identifica el destino dentro de Expo. Igual no se publica. Lo secreto es la **clave de la cuenta de servicio** de Firebase, que permite enviar mensajes en nombre del proyecto. |
| ¿Expo aceptó = llegó? | No. El ticket dice que Expo lo aceptó; el **recibo** (`getReceipts`) dice si FCM lo entregó. |

---

## 5. Registro de errores

### Error 1 — Dos archivos de bloqueo (encontrado durante la implementación)

- **Síntoma:** `npx expo-doctor` reportó "Multiple lock files detected (pnpm-lock.yaml, package-lock.json)".
- **Causa:** el proyecto se había instalado con pnpm y luego `npx expo install` agregó `expo-notifications`, `expo-device`, `expo-constants` y `expo-dev-client` con npm. EAS Build elige el gestor según el archivo de bloqueo; con el `pnpm-lock.yaml` desactualizado la compilación podía instalar dependencias sin `expo-notifications`.
- **Solución:** se dejó npm como único gestor: se borraron `pnpm-lock.yaml` y `pnpm-workspace.yaml`, se ejecutó `npm install` y `npx expo-doctor` quedó en 21/21 comprobaciones aprobadas.

### Error 2 — Validación de fallo: falta el projectId

- **Síntoma:** al pulsar "Solicitar permisos y obtener token" antes de `eas init`, la pantalla muestra "Falta extra.eas.projectId: ejecuta eas init" con la etiqueta Error.
- **Causa:** `getExpoPushTokenAsync` necesita el `projectId` que asigna EAS.
- **Solución:** ejecutar `eas init`, verificar `extra.eas.projectId` en `app.json` y compilar de nuevo.

### Plantilla para errores nuevos

- **Síntoma:**
- **Causa:**
- **Solución:**

## 6. Uso diario después de la configuración

### Cambiar el nombre o la ubicación de la carpeta

Renombrar la carpeta del proyecto (por ejemplo, de `UBICACION` a `Mano-Dura`) **no afecta** las notificaciones. Estas dependen de:

1. La **development build** instalada en el celular, que ya incluye `expo-notifications` y la configuración de Firebase.
2. El **`projectId`** guardado en `app.json` (`extra.eas.projectId`), que se mueve junto con el proyecto.
3. La **clave FCM V1**, almacenada en los servidores de EAS, no en la computadora.

Antes de renombrar hay que cerrar todo lo que use la carpeta (`npx expo start`, VS Code, terminales); si no, Windows responde "Device or resource busy". Si sigue bloqueada, pausar OneDrive un momento.

### Iniciar el proyecto

```bash
npx expo start --dev-client
```

- Abrir la app **Mano Poderosa** instalada (no Expo Go: en Expo Go para Android la push remota no funciona).
- La primera vez después de mover la carpeta, Metro puede tardar más porque reconstruye su caché.

### Cuándo hay que volver a compilar

Solo cuando cambia algo **nativo**: agregar una librería con código nativo, o modificar `plugins`, `android` o `googleServicesFile` en `app.json`. En ese caso:

```bash
npx eas-cli@latest build --platform android --profile development
```

Los cambios de JavaScript (pantallas, estilos, lógica) se ven con solo recargar la app.
