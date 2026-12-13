# Entrega final — Plan de implementación

**Objetivo:** cumplir todos los puntos de la guía del proyecto final con evidencia que se pueda ejecutar.

**Especificación:** guía del docente (rúbrica de 10 criterios) y `docs/LOGICA_DE_NEGOCIO.md`.

**Arquitectura:** la app Expo consume la API REST de Laravel (`/api/v1`), que guarda en PostgreSQL. La app conserva en SQLite la última copia de los datos y una cola de solicitudes pendientes de envío.

## Restricciones globales

- Nombre visible de la app: **Mano Poderosa**. `slug`, `owner`, `projectId` y `android.package` no cambian (los usan EAS y Firebase).
- Textos, comentarios y documentación en español neutro. Conventional commits, sin atribución a IA.
- Dependencias de la app solo con `npx expo install`. Expo SDK 57: consultar la documentación de esa versión.
- Nada de claves en el código ni en Git. Nada de `push`, publicaciones ni cuentas nuevas.
- No incluir `.atl/` en los commits: son cambios previos del equipo.
- `npm test` y `npm run lint` (app) y la suite de PHPUnit (backend) terminan sin errores en cada commit.

## Contrato nuevo entre la app y el backend

1. **`codigoBarras`** en productos: `string|null`, de 8 a 14 dígitos. Se acepta en `POST /productos` y `PATCH /productos/{id}` (`null` o vacío lo borra) y se devuelve en el recurso. Único entre productos activos; si se repite: `409 CODIGO_BARRAS_EN_USO`, "Ya existe un producto con ese código de barras."
2. **`claveIdempotencia`** en `POST /reservas`: UUID opcional. Es única por cliente. Si la clave ya existe, responde `200` con la reserva original, sin apartar stock ni avisar otra vez. La primera creación sigue respondiendo `201`.

## Tareas

### B1. Backend: código de barras
Migración nueva con índice único parcial (`WHERE activo AND codigo_barras IS NOT NULL`); request, resource, modelo y servicio. Pruebas: crear, editar, borrar el código, formato inválido, duplicado, reutilizar el código de un producto dado de baja, reactivar con código ocupado.

### B2. Backend: creación de reservas idempotente
Migración con `clave_idempotencia uuid` e índice único `(cliente_id, clave_idempotencia)`. Pruebas: repetir devuelve la misma reserva y descuenta stock una vez; dos clientes pueden usar la misma clave; dos pedidos simultáneos con la misma clave crean una sola; formato inválido da 400; repetir funciona aunque el stock ya se haya agotado o la deuda supere el límite.

### B3. Backend: datos de demostración
`DemoSeeder` ejecutado a pedido (`db:seed --class=DemoSeeder`), repetible sin duplicar, con la clave de las cuentas en `DEMO_CLAVE` (mínimo 8 caracteres; sin ella falla con un mensaje claro). Productos, clientes, solicitudes en cada estado y movimientos, creados con los servicios para que cuadren stock y deuda.

### B4. Backend: documentación y Postman
`docs/API.md`, README, colección de Postman y evidencia de una corrida con Newman en `docs/evidencias/`.

### A1. App: seguridad y limpieza
- Quitar el acceso rápido y `src/data/usuarios.js`; dejar de versionar `google-services.json` (la app debe poder configurarse si falta); borrar `_to_delete/`.
- Quitar las prácticas con datos de laboratorio: DummyJSON (Cuenta > Token), JSONPlaceholder (pestaña API) y las 100 solicitudes simuladas (Solicitudes > Volumen).
- URL del servidor por `EXPO_PUBLIC_API_URL`, con `.env.example`. Valor por defecto: `https://mano-dura-api-laravel.onrender.com`.

### A2. App: arquitectura y navegación
`App.js` queda como composición (menos de 150 líneas). Estado y acciones en hooks por dominio dentro de `src/estado/`; navegadores por rol en `src/navegacion/`. Botón Atrás de Android con historial, deslizar para actualizar y límite de errores (`ErrorBoundary`).

### A3. App: offline-first
- SQLite (`baseDatos.js` y su gemelo web): tabla `cache (usuario_id, clave, datos, actualizado_en)` y tabla `cola (id, usuario_id, datos, estado, error, creada_en)`.
- Sin conexión, la app abre con la sesión guardada y muestra la última copia con su fecha.
- Crear una solicitud sin conexión, o con tiempo agotado, la guarda en la cola con su `claveIdempotencia`. Se envía al recuperar la red, al volver a primer plano y con un botón. Un rechazo del servidor queda visible con su motivo y permite descartar o pasar al carrito.
- El resto de escrituras exige conexión y lo dice con claridad.
- Cerrar sesión borra la copia de la cuenta, pero conserva su cola. Ninguna cuenta ve datos de otra.

### A4. App: CRUD de productos, escáner y Open Food Facts
- Editar (nombre, precio, foto, ubicación, código) y eliminar con confirmación, desde Inventario.
- Escáner con `expo-camera`: si el código ya está en el inventario, abre ese producto; si no, consulta Open Food Facts y propone nombre y foto para revisar antes de guardar. En web se escribe el código.
- `src/services/openFoodFacts.js`: tiempo máximo, producto no encontrado, límite de consultas y red caída con mensajes propios. Nunca impide el alta manual.

### A5. App: pruebas de interfaz e integración
React Native Testing Library: login y registro, CRUD de productos, escáner, solicitud sin conexión y sincronización, rechazo en cola, cierre de sesión.

### A6. Entrega
README, documentación actualizada, plan de pruebas, registro de incidencias, optimizaciones, ficha de tienda, evidencia del uso de IA en la interfaz, guion de la sustentación, capturas reales e informe en PDF con los 14 puntos de la guía. Lo que solo el equipo puede completar queda señalado.

### A7. APK
Compilar, instalar, abrir y recorrer la versión final en Android con el backend publicado.

## Casos que hay que cubrir

1. El servidor guarda la solicitud pero la respuesta se pierde: no debe duplicarse.
2. El stock o el precio cambia mientras la solicitud espera en la cola.
3. La sesión vence sin conexión: la cola no se pierde.
4. Dos cuentas usan el mismo celular.
5. El código escaneado no existe en Open Food Facts o la respuesta viene sin nombre.
