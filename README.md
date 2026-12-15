# Mano Poderosa

App móvil híbrida para una tienda de barrio. El cliente arma un pedido desde su celular y lo retira en el local con un código. La tienda prepara los pedidos, controla el inventario y lleva el crédito ("fiado") de cada cliente.

- **App:** React Native con Expo SDK <!--d:versiones.expo-->57.0.34<!--/d--> (este repositorio).
- **Backend:** API REST propia en Laravel <!--d:versiones.laravel-->13.46.0<!--/d--> con PostgreSQL <!--d:versiones.postgresql-->17<!--/d--> (repositorio aparte: <!--d:enlaces.repoBackend-->https://github.com/Johan2418/mano-poderosa-api (público; rama main)<!--/d-->).
- **Proyecto académico:** Aplicaciones Móviles Híbridas, Uleam, Séptimo "A".

| Estado al cerrar esta documentación | |
|---|---|
| Backend publicado | <!--d:estado.backendPublicado-->Sí. https://mano-dura-api-laravel.onrender.com (Render, plan gratuito, región Oregón) con PostgreSQL 17 en Neon (región us-east-2), desplegado desde main ca640bf. /salud responde y los datos de demostración se sembraron el 14/12/2026. El plan gratuito se duerme tras 15 minutos sin uso.<!--/d--> |
| APK | <!--d:estado.apk-->Sí. APK de EAS (perfil preview) compilado el 14/12/2026 desde main 2c8a8f6: apunta solo al servidor publicado e incluye la configuración de Firebase. El equipo lo probó en un celular Android físico contra Render en diciembre de 2026. Antes, APK de prueba compilados localmente con Gradle se probaron en un emulador Android 16: contra el servidor local (rondas 1 a 4, 6 y 7) y contra el servidor publicado (ronda 5).<!--/d--> |
| Pruebas en celular | <!--d:estado.pruebaCelular-->Celular físico sí: en diciembre de 2026 el equipo probó el APK de EAS (perfil preview) contra el servidor publicado en Render; el flujo principal de cliente y administrador funcionó. Emulador: siete rondas en un emulador Android 16 (API 36), seis contra Laravel y PostgreSQL locales y una contra el servidor publicado.<!--/d--> |
| Pruebas automáticas | App: <!--d:cifras.pruebasApp-->496<!--/d--> pruebas en Jest. Backend: <!--d:cifras.pruebasBackend-->691<!--/d--> pruebas en PHPUnit. Todas correctas el <!--d:cifras.fechaCorridas-->14 de diciembre de 2026<!--/d-->. |

## Capturas

Tomadas con el APK en un emulador Android 16 (API 36) contra el backend Laravel y PostgreSQL locales, con datos ficticios de demostración. Las <!--d:cifras.capturasAndroid-->46<!--/d--> elegidas están en [`docs/entrega/capturas/android/`](docs/entrega/capturas/android/); las de los fallos corregidos, en [`incidencias/`](docs/entrega/capturas/android/incidencias/). Las de la versión web siguen en [`docs/entrega/capturas/`](docs/entrega/capturas/) para lo que no tiene equivalente en Android. Las capturas incluidas son del emulador; la prueba en un celular físico con el APK de EAS la hizo el equipo ([plan de pruebas](docs/entrega/PLAN_DE_PRUEBAS.md)).

| Catálogo | Sin conexión | Escáner | Push |
|---|---|---|---|
| ![Catálogo del cliente](docs/entrega/capturas/android/04-catalogo.png) | ![Pedido por enviar sin conexión](docs/entrega/capturas/android/10-por-enviar.png) | ![Escáner leyendo un código](docs/entrega/capturas/android/18-escaner-camara.png) | ![Aviso push en segundo plano](docs/entrega/capturas/android/24-push-segundo-plano.png) |

## Qué hace

| Rol | Pantallas | Qué permite |
|---|---|---|
| Cliente | Catálogo, Solicitud, Mis solicitudes, Mi cuenta | Buscar productos, armar y enviar pedidos (también sin conexión), editarlos o cancelarlos, ver el código de retiro, la deuda y subir comprobantes de pago. |
| Administrador | Inicio, Solicitudes, Inventario, Clientes, Avisos | Resumen del día, avanzar y entregar pedidos con código y forma de pago, CRUD de productos con foto, GPS, escáner de código de barras y Open Food Facts, conteo por sacudidas, clientes de mostrador, cargos, ajustes y comprobantes. |
| Ambos | Login, registro, Cuenta | Sesión con token, registro de clientes y perfil guardado en el celular. |

Más detalle: [`DOCUMENTACION.md`](DOCUMENTACION.md) (técnico) y [`docs/LOGICA_DE_NEGOCIO.md`](docs/LOGICA_DE_NEGOCIO.md) (reglas del negocio).

## Requisitos

| Para | Necesitas |
|---|---|
| App | Node.js <!--d:versiones.node-->22<!--/d--> (React Native 0.86 pide 20.19.4, 22.13 o 24.3 en adelante) y npm |
| Celular | Un Android con el APK de la app. Expo Go no sirve: la app usa módulos nativos (cámara, SQLite, SecureStore, red) |
| Backend | PHP <!--d:versiones.php-->8.4<!--/d--> con `pdo_pgsql`, `mbstring`, `openssl`, `curl` y `fileinfo`; Composer 2; PostgreSQL <!--d:versiones.postgresql-->17<!--/d--> |
| APK | Una cuenta de Expo con acceso al proyecto de EAS |

## Ejecutar desde cero

### 1. Backend (Laravel + PostgreSQL)

Los pasos completos están en el README del backend. En resumen:

```bash
git clone <repositorio-del-backend> mano-dura-backend
cd mano-dura-backend
composer install
createdb manodura                        # y createdb manodura_test para las pruebas
cp .env.example .env                     # completar DB_*, ADMIN_CLAVE y DEMO_CLAVE
php artisan key:generate
php artisan migrate --seed               # tablas, administrador y 5 productos
php artisan db:seed --class=DemoSeeder   # opcional: datos ficticios para la demostración
php artisan serve --host 0.0.0.0         # http://<IP-de-tu-PC>:8000
```

Comprobar: `curl http://localhost:8000/salud` debe responder `{"estado":"ok","baseDatos":"ok",…}`.

### 2. App

```bash
git clone <repositorio-de-la-app> mano-poderosa
cd mano-poderosa
npm install
cp .env.example .env    # EXPO_PUBLIC_API_URL = dirección del backend, sin /api/v1
npx expo start --web    # versión web, para revisar rápido en el navegador
```

En un celular se usa una development build o el APK (ver [Compilar el APK](#compilar-el-apk)). Con una development build instalada: `npx expo start --dev-client`.

**Dirección del servidor.** En el celular, `localhost` es el propio celular: usa la IP de tu PC en la red local (por ejemplo `http://192.168.1.10:8000`). Un APK `preview` no acepta `http://`; para un backend local está el perfil `demo`.

### Variables de entorno

| Dónde | Variable | Para qué |
|---|---|---|
| App, `.env` | `EXPO_PUBLIC_API_URL` | Dirección del backend, sin barra final ni `/api/v1`. Queda dentro de la app compilada: nunca pongas claves en variables `EXPO_PUBLIC_*`. Por defecto: `https://mano-dura-api-laravel.onrender.com`. |
| EAS (variable de tipo archivo, secreta) | `GOOGLE_SERVICES_JSON` | Configuración de Firebase para las notificaciones push en Android. Sin ella el APK se compila, pero sin push remotas. |
| Backend, `.env` | `DB_*`, `ADMIN_CORREO`, `ADMIN_CLAVE`, `DEMO_CLAVE`… | Ver la tabla completa en el README del backend. |

`.env`, `google-services.json` y las claves de Firebase están en `.gitignore`.

## Pruebas

```bash
npm test          # Jest + React Native Testing Library
npm run lint      # ESLint con la configuración de Expo
```

`npm test` ejecuta <!--d:cifras.pruebasApp-->496<!--/d--> pruebas en <!--d:cifras.suitesApp-->35<!--/d--> archivos.

En el backend: `php artisan test` (<!--d:cifras.pruebasBackend-->691<!--/d--> pruebas contra PostgreSQL real) y la colección de Postman con Newman (<!--d:cifras.newmanPeticiones-->57<!--/d--> peticiones, <!--d:cifras.newmanComprobaciones-->104<!--/d--> comprobaciones). Plan, resultados y salidas: [`docs/entrega/PLAN_DE_PRUEBAS.md`](docs/entrega/PLAN_DE_PRUEBAS.md).

## Estructura

```
App.js                 Decide entre carga, login y tienda abierta
src/
  navegacion/          Navegador de cada rol, historial y botón Atrás
  estado/              Hooks con el estado y las acciones de cada tema
  screens/             Pantallas: reciben datos y funciones por props
  components/          Piezas de pantalla; ui/ tiene las básicas (botón, campo, tarjeta…)
  services/            API, sesión, base local, cola, Open Food Facts, notificaciones
  utils/               Reglas puras (stock, códigos de barras, cuenta)
  pruebas/             Pruebas de flujos completos, sin conexión y de rendimiento
  theme.js             Colores, tipografía y espacios
docs/entrega/          Informe, plan de pruebas, incidencias, ficha de tienda, capturas
scripts/               Capturas, informe PDF y gráficos de la tienda
```

## Compilar el APK

El APK de entrega se compila en la nube con EAS y **todavía no se generó**. Para las pruebas se compiló un APK local equivalente al perfil `demo` (ver más abajo).

```bash
npx eas-cli@latest login
# Una sola vez: Firebase para las push (archivo descargado de la consola de Firebase)
npx eas-cli@latest env:create --scope project --environment preview \
  --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
# El APK
npx eas-cli@latest build --platform android --profile preview
```

- `preview` genera un APK de distribución interna que se instala directo en el celular.
- La dirección del backend se fija al compilar: define `EXPO_PUBLIC_API_URL` antes (en `.env` o como variable de EAS).
- Las push necesitan además la clave FCM V1 cargada con `npx eas-cli@latest credentials`. Pasos: [`docs/TALLER_NOTIFICACIONES.md`](docs/TALLER_NOTIFICACIONES.md).
- `demo` es igual a `preview` pero acepta `http://`: es el plan B con el backend en una PC de la misma red.

### APK local para un emulador

Con Android Studio (SDK y JDK) se puede compilar sin EAS. Así se generó el APK que se probó en el emulador:

```bash
# Git Bash; la URL es la de la PC vista desde el emulador
export PERMITIR_HTTP=1 EXPO_PUBLIC_API_URL=http://10.0.2.2:8000
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease     # android/app/build/outputs/apk/release/
```

La carpeta `android/` es generada (no se versiona). Ese APK lleva la firma de depuración: sirve para probar, no para entregar. Las push necesitan además `google-services.json` en la raíz.

## Documentos de la entrega

| Documento | Contenido |
|---|---|
| [Informe en PDF](docs/entrega/Informe_Final_Mano_Poderosa.pdf) | Los 14 puntos que pide la guía |
| [Plan de pruebas](docs/entrega/PLAN_DE_PRUEBAS.md) | Casos, resultados y lista para el celular |
| [Incidencias](docs/entrega/INCIDENCIAS.md) | Errores encontrados, causas y correcciones |
| [Ficha de tienda](docs/entrega/FICHA_TIENDA.md) | Publicación simulada en Google Play y política de privacidad |
| [Diseño de interfaz](docs/entrega/DISENO_UI.md) | Sistema de diseño, navegación, accesibilidad y uso de IA |
| [Guion de sustentación](docs/entrega/GUION_SUSTENTACION.md) | Preparación, demostración y preguntas |
| [Pendientes del equipo](docs/entrega/PENDIENTES_EQUIPO.md) | Lo que solo el equipo puede completar |

## Enlaces

- Repositorio de la app: <!--d:enlaces.repoApp-->https://github.com/JVinrey/Mano-Dura (público; rama main)<!--/d-->
- Repositorio del backend: <!--d:enlaces.repoBackend-->https://github.com/Johan2418/mano-poderosa-api (público; rama main)<!--/d-->
- API publicada: <!--d:enlaces.api-->https://mano-dura-api-laravel.onrender.com<!--/d-->
- APK: <!--d:enlaces.apk-->https://expo.dev/artifacts/eas/gGiGypZPfPitCNEwIMXlbAOKi0fF4VCPS3aHVXeVpPw.apk (EAS, perfil preview, versión 1.0.0, build 1, main 2c8a8f6)<!--/d-->
- Datos de productos: [Open Food Facts](https://world.openfoodfacts.org) (datos ODbL, fotos CC BY-SA)
