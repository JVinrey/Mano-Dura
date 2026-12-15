# Manual de implementación — Mano Poderosa

Cómo preparar el entorno, configurar los servicios, ejecutar el sistema en local, desplegar el backend y compilar el APK. Resume y ordena lo que está en el README de cada repositorio, que sigue siendo la referencia más detallada.

> **Ninguna clave real aparece en este documento.** Los valores entre `<…>` son marcadores: cada equipo usa los suyos y los guarda fuera de Git.

## 1. Componentes del sistema

| Componente | Tecnología | Repositorio o servicio |
|---|---|---|
| App móvil | React Native <!--d:versiones.reactNative-->0.86.3<!--/d--> con Expo SDK <!--d:versiones.expo-->57.0.34<!--/d--> (JavaScript) | <!--d:enlaces.repoApp-->https://github.com/JVinrey/Mano-Dura (público; rama main)<!--/d--> |
| API REST | PHP <!--d:versiones.php-->8.4<!--/d-->, Laravel <!--d:versiones.laravel-->13.46.0<!--/d-->, Sanctum <!--d:versiones.sanctum-->4.5.0<!--/d--> | <!--d:enlaces.repoBackend-->https://github.com/Johan2418/mano-poderosa-api (público; rama main)<!--/d--> |
| Base de datos | PostgreSQL <!--d:versiones.postgresql-->17<!--/d--> | Local en desarrollo; Neon en producción |
| Hospedaje de la API | Contenedor Docker (Apache + PHP 8.4) | Render, plan gratuito |
| Compilación del APK | EAS Build | Proyecto de Expo (`extra.eas.projectId` en `app.json`) |
| Notificaciones push | Expo Push Service + Firebase Cloud Messaging (FCM V1) | Proyecto de Firebase |
| Datos de productos | Open Food Facts API v3 (pública, sin clave) | world.openfoodfacts.org |

## 2. Requisitos de hardware

No hay requisitos medidos por el equipo; los siguientes son **recomendados** para desarrollar con comodidad.

| Uso | Recomendado |
|---|---|
| PC de desarrollo (app y backend) | Procesador de 4 núcleos, 8 GB de RAM (16 GB si se usa el emulador de Android), 15 GB libres de disco para Node, Composer, el SDK de Android y una imagen del emulador |
| Emulador Android (opcional) | Virtualización activada en la BIOS. El equipo probó con un AVD x86_64 con Android 16 (API 36) y servicios de Google |
| Celular | Android 7.0 (API 24) o posterior, unos 110 MB libres (el APK de prueba pesó 106.814.543 bytes) |
| Servidor | Lo provee Render: el plan gratuito tiene 0,1 CPU y 512 MB de memoria; el contenedor usó unos 70 MiB en reposo |

## 3. Requisitos de software y versiones

Versiones tomadas de `package.json`, `composer.json`, `composer.lock` y `docs/entrega/datos.json`.

### 3.1 Herramientas

| Herramienta | Versión | Para qué |
|---|---|---|
| Node.js y npm | Node <!--d:versiones.node-->22<!--/d--> (React Native 0.86 pide 20.19.4, 22.13 o 24.3 en adelante) | App, pruebas Jest, Newman |
| PHP | <!--d:versiones.php-->8.4<!--/d--> (`composer.json` exige `^8.3`) con `pdo_pgsql`, `mbstring`, `openssl`, `curl` y `fileinfo` | Backend |
| Composer | 2 | Dependencias del backend |
| PostgreSQL | <!--d:versiones.postgresql-->17<!--/d--> | Base de datos local y de pruebas |
| Git | Cualquiera reciente | Repositorios |
| Docker | Opcional | Probar la imagen de producción |
| EAS CLI | `npx eas-cli@latest` | Compilar el APK en la nube |
| Android Studio | Opcional (SDK y JDK) | Emulador y APK local con Gradle |

### 3.2 Dependencias principales de la app (`package.json`)

| Paquete | Versión | Propósito |
|---|---|---|
| `expo` | ~57.0.34 | SDK y herramientas de compilación |
| `react` / `react-native` | 19.2.3 / 0.86.3 | Interfaz |
| `react-native-web`, `react-dom` | ^0.21.2, 19.2.3 | Versión web para revisión rápida |
| `expo-camera` | ~57.0.6 | Escáner de códigos de barras |
| `expo-image-picker` | ~57.0.22 | Fotos de productos y comprobantes |
| `expo-location` | ~57.0.24 | Ubicación del producto en el depósito |
| `expo-sensors` | ~57.0.3 | Acelerómetro (contar sacudiendo) |
| `expo-notifications` | ~57.0.26 | Avisos locales y push |
| `expo-sqlite` | ~57.0.7 | Copia local, cola, carrito y perfil |
| `expo-secure-store` | ~57.0.4 | Token de sesión cifrado |
| `expo-file-system` | ~57.0.7 | Leer los bytes de una foto para subirla |
| `expo-network`, `expo-crypto` | ~57.0.3, ~57.0.4 | Detectar la red; UUID de cada pedido |
| `expo-intent-launcher` | ~57.0.1 | Abrir PDF en el visor de Android |
| `@react-native-community/datetimepicker` | 9.1.0 | Calendario de la fecha de vencimiento |
| `expo-build-properties` | ~57.0.24 | Permitir `http://` solo en el perfil `demo` |
| `react-native-safe-area-context` | ~5.7.0 | Márgenes de las barras del sistema |
| `expo-dev-client` | ~57.0.22 | Development build |
| Desarrollo: `jest`, `jest-expo`, `@testing-library/react-native`, `eslint`, `eslint-config-expo` | ~29.7.0, ~57.0.6, ^14.1.1, ^9, ~57.0.2 | Pruebas y lint |

### 3.3 Dependencias del backend (`composer.json`)

| Paquete | Restricción | Instalada | Propósito |
|---|---|---|---|
| `laravel/framework` | ^13.17 | <!--d:versiones.laravel-->13.46.0<!--/d--> | Framework de la API |
| `laravel/sanctum` | ^4.0 | <!--d:versiones.sanctum-->4.5.0<!--/d--> | Tokens de acceso opacos |
| `laravel/tinker` | ^3.0 | — | Consola |
| Desarrollo: `phpunit/phpunit`, `laravel/pint`, `fakerphp/faker`, `mockery/mockery` | ^12.5.12, ^1.27, ^1.23, ^1.6 | PHPUnit <!--d:versiones.phpunit-->12.5.48<!--/d--> | Pruebas y estilo |

## 4. Preparación del entorno

1. Instalar Node.js 22, PHP 8.4 con las extensiones de la tabla, Composer 2 y PostgreSQL 17.
2. Clonar los dos repositorios:

   ```bash
   git clone https://github.com/JVinrey/Mano-Dura.git mano-poderosa
   git clone https://github.com/Johan2418/mano-poderosa-api.git mano-dura-backend
   ```

3. En `php.ini`: `upload_max_filesize = 6M` y `post_max_size = 8M` (los archivos pueden pesar hasta 5 MB).
4. **Solo en Windows** (probado en la PC del equipo, ver README del backend, "Plan B en una PC"):
   - activar opcache (`zend_extension = opcache` y `opcache.enable = 1`): sin él cada petición tardaba 2,5 s;
   - indicar `curl.cainfo` y `openssl.cafile` con un archivo de autoridades (por ejemplo, el de Git para Windows): sin ellos ninguna push sale ("cURL error 60").

## 5. Variables de entorno y servicios

### 5.1 Backend (`.env`, a partir de `.env.example`)

| Variable | Ejemplo o marcador | Uso |
|---|---|---|
| `APP_KEY` | `<generada con php artisan key:generate>` | Clave de cifrado. Distinta en cada entorno |
| `APP_ENV`, `APP_DEBUG` | `local`, `true` en desarrollo; `production`, `false` en producción | Con `APP_DEBUG=true` se exponen detalles de errores |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | `127.0.0.1`, `5432`, `manodura`, `postgres`, `<tu-clave>` | Conexión en desarrollo |
| `DB_URL` | `<cadena directa de Neon, sin ?sslmode>` | Producción; reemplaza a las demás `DB_*` |
| `DB_SSLMODE`, `DB_SSLROOTCERT` | `verify-full`, `system` | Producción: cifra y verifica el certificado |
| `ADMIN_CORREO`, `ADMIN_CLAVE`, `ADMIN_NOMBRE` | `<correo-admin>`, `<clave de 12+ caracteres con letras y números>`, `Administrador` | Administrador inicial que crea el sembrado |
| `DEMO_CLAVE` | `<clave de 8+ caracteres>` | Solo para `DemoSeeder` |
| `SEMBRAR_DEMO` | `false` | En producción el arranque falla si es `true` |
| `CACHE_STORE`, `SESSION_DRIVER`, `QUEUE_CONNECTION` | `database`, `array`, `sync` | La caché (límite de intentos) usa una tabla |
| `BCRYPT_ROUNDS` | `12` (en Render, `10`) | Costo de las claves; mínimo 10 |
| `RESERVA_HORAS_VENCIMIENTO` | `24` | Plazo para retirar un pedido |
| `LIMITE_CREDITO_DEFECTO` | `50` | Límite de crédito por defecto (dólares) |
| `INTERVALO_VENCIMIENTO_MINUTOS` | `5` | Frecuencia del vencimiento de reservas |
| `TIENDA_ZONA_HORARIA` | `America/Guayaquil` | Define "hoy" para vencimientos y estadísticas |
| `DIAS_AVISO_VENCIMIENTO` | `7` | Anticipación del aviso de productos por vencer |
| `AVISO_RESERVA_HORAS_ANTES` | `3` | Aviso al cliente antes de que venza su pedido (`0` lo desactiva) |
| `LIMITE_INTENTOS_CORREO`, `LIMITE_INTENTOS_IP` | `10`, `300` | Límites de login, registro y cambio de clave cada 15 minutos |
| `EXPO_ACCESS_TOKEN` | vacío | Solo si la cuenta de Expo exige token para enviar push |

### 5.2 App (`.env`, a partir de `.env.example`)

| Variable | Valor | Nota |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `https://mano-dura-api-laravel.onrender.com` o `http://<IP-de-la-PC>:8000` | Sin barra final ni `/api/v1`. Todo `EXPO_PUBLIC_*` queda dentro del APK: **nunca** poner claves aquí |

### 5.3 EAS (variables y credenciales en la nube)

| Elemento | Tipo | Para qué |
|---|---|---|
| `GOOGLE_SERVICES_JSON` | Variable de entorno de tipo **archivo**, visibilidad **secreta**, en los entornos `preview` y `production` | `app.config.js` la usa como `android.googleServicesFile`. Sin ella el APK funciona pero sin push remotas (la pantalla Avisos lo indica) |
| Clave FCM V1 | Credencial de Android (Google Service Account) | Permite a Expo entregar push por Firebase |
| `PERMITIR_HTTP` | `env` del perfil `demo` en `eas.json` | Permite `http://` para un backend en la red local |

### 5.4 Archivos que nunca se versionan

`.env`, `.env.docker`, `google-services.json`, la clave JSON de la cuenta de servicio de Firebase (`*-firebase-adminsdk-*.json`, `service-account*.json`) y las cadenas de conexión de Neon. Están en `.gitignore`; antes de publicar, `git ls-files | grep .env` solo debe mostrar `.env.example`.

## 6. Base de datos

### 6.1 Crear las bases

```bash
createdb manodura         # desarrollo (el mismo nombre en DB_DATABASE)
createdb manodura_test    # pruebas: se vacía en cada ejecución de php artisan test
```

### 6.2 Migraciones

`php artisan migrate` crea, en este orden, las tablas de `database/migrations`: `cache`, `personal_access_tokens` (tokens de Sanctum), `usuarios`, `clientes`, `archivos`, `productos`, `movimientos_stock`, `reservas`, `reserva_items`, `pagos`, `movimientos` (con un disparador que impide modificar o borrar filas), `push_tokens`; luego agregan el código de barras, la clave de idempotencia, la fecha de vencimiento y el stock mínimo, el aviso de vencimiento de la reserva y la tabla `avisos_diarios`.

### 6.3 Sembrado

| Comando | Qué crea |
|---|---|
| `php artisan migrate --seed` | Tablas, el administrador (`ADMIN_CORREO`/`ADMIN_CLAVE`, solo si ese correo no existe) y 5 productos iniciales (`DatabaseSeeder`) |
| `php artisan db:seed --class=DemoSeeder` | Datos ficticios de demostración: 15 productos con imagen y código de barras, tres clientas con cuenta, un cliente de mostrador, pedidos en varios estados, deudas, comprobantes y fechas de vencimiento. Exige `DEMO_CLAVE`. Repetirlo no duplica nada |

Las solicitudes activas de `DemoSeeder` vencen unos 8 días después de sembrar: conviene sembrar pocos días antes de una demostración. `php artisan migrate:fresh --seed` **borra todos los datos**: nunca usarlo sobre la base publicada.

## 7. Instalación y ejecución local

### 7.1 Backend

```bash
cd mano-dura-backend
composer install
cp .env.example .env              # completar DB_*, ADMIN_CLAVE y DEMO_CLAVE
php artisan key:generate
php artisan migrate --seed
php artisan db:seed --class=DemoSeeder      # opcional
php artisan serve --host 0.0.0.0 --port 8000
php artisan schedule:work                   # opcional, otra terminal: vencimientos y avisos
```

Comprobar: `curl http://localhost:8000/salud` debe responder `{"estado":"ok","baseDatos":"ok",…}`.

Para no dejar claves en archivos, el README del backend recomienda definir `ADMIN_CORREO`, `ADMIN_CLAVE` y `DEMO_CLAVE` solo en la terminal al sembrar (`read -rs` en Git Bash) y generar después `php artisan config:cache` en una terminal nueva.

### 7.2 App

```bash
cd mano-poderosa
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://<IP-de-la-PC>:8000
npx expo start --web          # revisión rápida en el navegador
npx expo start --dev-client   # con una development build instalada en el celular
```

- En el celular `localhost` es el propio celular: usar la IP de la PC en la red local. En el emulador de Android la PC es `10.0.2.2`.
- **Expo Go no sirve**: la app usa módulos nativos y, desde el SDK 53, Expo Go para Android no recibe push remotas. Hace falta una development build o el APK.
- Instalar paquetes nuevos siempre con `npx expo install <paquete>` (solo npm).

### 7.3 Pruebas

| Comando | Dónde | Resultado del <!--d:cifras.fechaCorridas-->14 de diciembre de 2026<!--/d--> |
|---|---|---|
| `npm test` | App | <!--d:cifras.pruebasApp-->496<!--/d--> pruebas en <!--d:cifras.suitesApp-->35<!--/d--> archivos |
| `npm run lint` | App | Sin errores |
| `php artisan test` | Backend (necesita `manodura_test`) | <!--d:cifras.pruebasBackend-->691<!--/d--> pruebas |
| `npx newman@6 run docs/postman/ManoDura.postman_collection.json --working-dir docs/postman --env-var baseUrl=http://localhost:8000 --env-var "adminCorreo=$ADMIN_CORREO" --env-var "adminClave=$ADMIN_CLAVE"` | Backend en marcha | <!--d:cifras.newmanPeticiones-->57<!--/d--> peticiones, <!--d:cifras.newmanComprobaciones-->104<!--/d--> comprobaciones |

## 8. APIs y servicios externos

### 8.1 API propia

Base: `https://<servidor>/api/v1`, salvo `/salud`. Autenticación con `Authorization: Bearer <token>`. Errores con la forma `{ "error": { "codigo", "mensaje", "detalles" } }`. Contrato completo: `docs/API.md` del backend; tabla de los 40 endpoints en el Manual del programador.

### 8.2 Firebase y FCM V1 (push en Android)

1. En la consola de Firebase, crear un proyecto y agregar una app Android con el paquete **`com.manodura.tienda`** (debe coincidir con `app.json`).
2. Descargar `google-services.json`. **No subirlo a Git.** Cargarlo en EAS:

   ```bash
   npx eas-cli@latest env:create --scope project --environment preview \
     --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
   ```

   (Repetir con `--environment production`.) Para un build local basta con dejarlo en la raíz del proyecto.
3. En Firebase > Configuración del proyecto > **Cuentas de servicio**, generar una clave privada (JSON). Es distinta de `google-services.json` y es **secreta**.
4. Cargarla en EAS: `npx eas-cli@latest credentials` > Android > el perfil > Google Service Account > **Push Notifications (FCM V1)**.
5. Volver a compilar el APK.

### 8.3 Expo Push Service

El backend envía los avisos a la API de Expo (`AvisosServicio`), que los entrega por FCM. Solo acepta tokens con el formato `ExponentPushToken[…]`. Los avisos usan el canal `default` de la app y se envían en lotes de hasta 100 mensajes. Si la cuenta de Expo activa "Enhanced push security", definir `EXPO_ACCESS_TOKEN` en el servidor.

### 8.4 Open Food Facts

No requiere configuración ni clave: la app consulta `https://world.openfoodfacts.org/api/v3/product/<código>.json` con un tiempo máximo de 8 s y un tope propio de 10 consultas por minuto, y muestra la atribución (datos ODbL, fotos CC BY-SA).

## 9. Despliegue en Render y Neon

El backend incluye `Dockerfile`, `docker/inicio.sh` y `render.yaml` (Blueprint).

1. **Neon:** crear un proyecto **en la misma región que Render** (`oregon` = AWS `us-west-2`; `ohio` = `us-east-2`). Desactivar "Connection pooling", copiar la cadena **directa** (sin `-pooler`) y quitar todo desde `?sslmode=…`.
2. **Clave:** `php artisan key:generate --show` y guardar el resultado completo (con `base64:`).
3. **Render:** New > Blueprint > elegir el repositorio del backend. Crea el servicio web `mano-dura-api-laravel` (Docker, plan gratuito, `healthCheckPath: /salud`).
4. **Secretos** (los marcados `sync: false`): `APP_KEY`, `DB_URL`, `ADMIN_CORREO`, `ADMIN_CLAVE` y, si se usa, `EXPO_ACCESS_TOKEN`. Las demás variables ya vienen en `render.yaml`.
5. **Arranque:** `docker/inicio.sh` comprueba que existan `APP_KEY`, `DB_URL`, `ADMIN_CORREO` y `ADMIN_CLAVE` (sin imprimir sus valores), ejecuta `config:cache`, `route:cache`, `migrate --force` y `db:seed --force` (idempotentes), deja `schedule:work` en segundo plano y arranca Apache en el puerto `PORT` (10000).
6. **Comprobar:** `GET https://<servicio>/salud` → 200.
7. **Demostración (opcional):** el plan gratuito no tiene consola; `DemoSeeder` se ejecuta desde una PC contra Neon, con las variables definidas solo en esa terminal (README del backend, "Datos de demostración en la base publicada").
8. **App:** compilar con `EXPO_PUBLIC_API_URL=https://<servicio>`.

La imagen usa PHP 8.4 con Apache, instala `pdo_pgsql` y opcache, deja el código de solo lectura (Laravel solo escribe en `storage` y `bootstrap/cache`) y corre como `www-data`.

## 10. Compilación del APK con EAS

Perfiles de `eas.json`:

| Perfil | Tipo | Uso |
|---|---|---|
| `development` | APK con development client, distribución interna | Desarrollar con `npx expo start --dev-client` |
| `preview` | APK de distribución interna | **Entrega**: solo `https`, apunta al servidor publicado |
| `demo` | Igual a `preview` con `PERMITIR_HTTP=1` | Plan B con el backend en una PC de la misma red (exige definir `EXPO_PUBLIC_API_URL` en el perfil) |
| `production` | Configuración por defecto (AAB) | Publicación en una tienda; rechaza `PERMITIR_HTTP` |

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

`app.config.js` corta la compilación si un perfil que no es `demo` apunta a `http://` y avisa si falta `GOOGLE_SERVICES_JSON`. El APK entregado: <!--d:enlaces.apk-->https://expo.dev/artifacts/eas/gGiGypZPfPitCNEwIMXlbAOKi0fF4VCPS3aHVXeVpPw.apk (EAS, perfil preview, versión 1.0.0, build 1, main 2c8a8f6)<!--/d-->.

Versión y paquete: `version` <!--d:versiones.app-->1.0.0<!--/d-->, `versionCode` <!--d:versiones.versionCode-->1<!--/d-->, paquete `com.manodura.tienda` (`app.json`). Para una versión nueva, subir ambos antes de compilar.

**APK local (sin EAS):** con Android Studio, `npx expo prebuild --platform android --clean` y `cd android && ./gradlew assembleRelease`. Lleva firma de depuración: sirve para probar, no para entregar.

## 11. Consideraciones para producción

- **Rotar las claves usadas durante la entrega:** contraseña de la base de Neon (y `DB_URL` en Render), `ADMIN_CLAVE` y `DEMO_CLAVE`. Restringir por paquete y huella SHA-1, o rotar, la clave de Firebase que quedó en el historial de Git (incidencia A15).
- **Plan gratuito de Render:** el servicio se duerme tras 15 minutos sin tráfico y tarda cerca de un minuto en volver; mientras duerme no corre el vencimiento periódico (las reservas se vencen igual al consultarlas). Para uso real, un plan pago sin suspensión.
- **Regiones:** hoy Render está en Oregón y Neon en `us-east-2` (Ohio): cada consulta suma la latencia entre regiones y el login tarda unos 4 s en frío. Ubicar ambos en la misma región (Render no cambia la región de un servicio existente: hay que crear otro).
- **Límites de Neon gratuito:** 1 GB por proyecto (incluye fotos y comprobantes, que se guardan en la base), 100 horas de cómputo y 5 GB de salida al mes.
- **Respaldos:** el repositorio no incluye un procedimiento de respaldo. Recomendado: `pg_dump` periódico de la base y conocer la restauración a un punto en el tiempo que ofrezca el plan de Neon.
- **Solo HTTPS:** los perfiles `preview` y `production` no permiten `http://`; la conexión a PostgreSQL usa `verify-full`. El perfil `demo` es solo para una red local de confianza.
- **Límite de intentos:** 10 rechazos por correo e IP y 300 intentos por IP cada 15 minutos. Comprobar que Render entrega la IP real del cliente (README del backend, "IP del cliente detrás de Render").
- **`APP_DEBUG=false`** y `LOG_CHANNEL=stderr` en producción; los registros de errores de la base no incluyen datos de las filas.
- **Publicar el backend** corta las peticiones en curso: hacerlo con poco tráfico.
- **Antes de una demostración:** abrir `/salud` un minuto antes para despertar el servidor.
