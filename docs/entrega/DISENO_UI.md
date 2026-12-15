# Diseño de interfaz — Mano Poderosa

Cómo está hecha la interfaz y por qué. Cada afirmación remite al código o a una captura: [`capturas/android/`](capturas/android/) (APK en un emulador Android 16) o, donde no hay equivalente, [`capturas/`](capturas/) (versión web, rotuladas "web").

## 1. Principios

1. **Para la tienda de barrio, no para un experto.** Textos cortos en español neutro, sin términos técnicos: "Solicitud", "Por enviar", "Lista para retirar".
2. **El color comunica estados, no decora.** La interfaz es monocromática; el negro marca la acción principal y el verde, ámbar y rojo se reservan para éxito, aviso y error.
3. **Nunca dejar a la persona sin saber qué pasa.** Cada lista tiene estado de carga, vacío y error, y cada escritura dice si se guardó, si falló o si no se sabe.
4. **Sin conexión también se trabaja.** La banda dice qué se ve y qué se puede hacer, en vez de bloquear la pantalla.

## 2. Sistema de diseño

Todos los valores viven en `src/theme.js`; ninguna pantalla escribe colores ni tamaños a mano.

### Color

| Token | Valor | Uso |
|---|---|---|
| `texto` / `primario` | `#0A0A0A` | Texto principal, botones principales, pestaña activa |
| `textoSuave` | `#6B6B6B` | Detalles, rótulos y placeholders (4,85:1 sobre `relleno`) |
| `textoTenue` | `#8A8A8A` | Solo bordes y adornos, nunca texto |
| `fondo` / `superficie` / `relleno` | `#FAFAFA` / `#FFFFFF` / `#F4F4F5` | Pantalla, tarjetas, campos y botones secundarios |
| `borde` | `#EBEBEB` | Líneas de 1 píxel físico en vez de sombras |
| `exito` | `#15803D` sobre `#F0FDF4` | Entregada, producto agregado, "Usa la app" |
| `aviso` | `#B45309` sobre `#FFFBEB` | Stock bajo, banda sin conexión, "Sin confirmar" |
| `peligro` | `#B91C1C` sobre `#FEF2F2` | Errores, Cancelar, Agotado, No aceptada |

### Tipografía y espacio

| Token | Tamaño | Uso |
|---|---|---|
| `display` | 34, peso 800 | Nombre en el login |
| `titulo` | 26, peso 700 | Título de cada pantalla |
| `cuerpo` / `cuerpoFuerte` | 15 | Texto y nombres |
| `precio` | 17, cifras de ancho fijo | Precios y totales, para que no "bailen" |
| `caption` | 12, mayúsculas espaciadas | Rótulos de sección ("NOTA · OPCIONAL") |
| `numeroGrande` | 40 | Contadores de Inicio y deuda |

Espacios en una sola escala (`ESPACIO`: 4, 8, 12, 16, 20, 28) y radios de 10, 14 y 20 o píldora.

### Componentes

`src/components/ui/` tiene las piezas que usan todas las pantallas: `Boton` (primario, secundario, peligro y fantasma, con estado de carga), `CampoTexto` (etiqueta, campo y error debajo), `Tarjeta`, `Encabezado`, `Chips` (filtros de una sola opción), `Etiqueta` (estado), `Aviso` (mensaje temporal), `EstadoVacio`, `Confirmacion` (pregunta en pantalla, en lugar de `Alert`, que no funciona en web), `SelectorCantidad` y `Miniatura` (foto o inicial). Arriba de ellas: filas con `memo` (`FilaCatalogo`, `FilaInventario`, `FilaCliente`), tarjetas de solicitud, `BandaConexion`, `PorEnviar`, `EscanerCodigo` y `FormularioProducto`.

## 3. Navegación

Navegación propia por rol (`src/navegacion/`), sin librería: cada navegador guarda el camino de pantallas (`useHistorial`) y el botón Atrás de Android vuelve por ese camino (`useBotonAtras`).

```
Abrir la app ── ¿sesión guardada? ── no ──► Login ◄──► Crear cuenta
                     │ sí                     │
                     ▼                        ▼
            ┌──── según el rol ──────────────────────────────┐
            │                                                 │
   Cliente: Catálogo · Solicitud · Mis solicitudes · Mi cuenta
            │            └ Por enviar (cola sin conexión)
            │
   Admin:   Inicio · Solicitudes · Inventario · Clientes · Avisos
                          │             ├ Lista ─► Nuevo / Editar producto ─► Escáner
                          │             ├ Filtros Todos · Por vencer · Por reponer
                          │             └ Contar stock (acelerómetro)
                          │                           Clientes ─► Detalle
                          │                           Comprobantes
   Ambos:   barra superior ─► Cuenta (perfil local) · Salir
```

- Menú inferior con ícono y rótulo; el número sobre el ícono avisa lo pendiente (pedidos pendientes, comprobantes por aprobar, unidades en el carrito, pedidos por enviar).
- Tocar una notificación abre su pantalla (`useToqueDeAviso`).
- Un formulario con cambios sin guardar pregunta antes de salir, tanto con Atrás como con el menú o Salir.

## 4. Estados de cada pantalla

| Estado | Cómo se ve | Captura |
|---|---|---|
| Cargando | "Cargando…" o "Conectando… la primera vez puede tardar hasta un minuto" | — |
| Vacío | Título, explicación y qué hacer ("Agrega productos desde el Catálogo") | web 16 |
| Error al cargar | Motivo, Reintentar y Salir | web 17 |
| Error de validación | Mensaje rojo debajo de cada campo; se borra al corregir | Android 02; web 04 y 22 |
| Error del servidor | Mensaje en español en el lugar de la acción (por ejemplo, código de retiro incorrecto) | web 15 |
| Sin conexión | Banda ámbar con la fecha de la copia y qué se puede hacer | Android 09, 10 y 26 |
| Éxito | Aviso que se cierra solo, o notificación local ("Solicitud registrada") | Android 07 |
| Confirmación | Pregunta en pantalla antes de cancelar, eliminar, aprobar, ajustar o perder cambios | Android 17 |

## 5. Accesibilidad

- **Zonas táctiles de 44 px o más** (`ZONA_TACTIL`) en todo control, medido por script a 320 y 768 px.
- **Contraste AA:** el texto secundario quedó en 4,85:1 (antes 4,31:1 sobre relleno y 2,29:1 en los placeholders).
- **Lectores de pantalla:** botones con `accessibilityLabel` que dicen la acción completa ("Agregar Arroz flor 2 kg a la solicitud"), filtros como `radiogroup` con su opción seleccionada, títulos con `accessibilityRole="header"` y mensajes con `accessibilityLiveRegion` para que se lean al aparecer. Las capturas automáticas usan esas mismas etiquetas para tocar los controles.
- **No depende solo del color:** cada estado lleva texto ("Agotado", "No aceptada", "Sin conexión").
- **Prueba con TalkBack y letra grande (14/12/2026, emulador Android 16):**
  - **Etiquetas:** las ocho pantallas revisadas pasan (login, registro, catálogo, carrito, Mis solicitudes, Inicio del administrador, inventario y formulario de producto). Ningún botón ni ícono tocable quedó sin etiqueta, y el orden de foco va de arriba abajo y de izquierda a derecha.
  - **Limitación:** en el emulador TalkBack se activa, pero los gestos enviados por adb no mueven el foco. Por eso el orden se revisó con volcados de uiautomator, y la voz no se escuchó.
  - **Pendiente de mejora:**
    - Varios controles miden 44 dp de alto, por debajo de los 48 dp que recomienda Android (por ejemplo − y +, Agregar, Salir y los chips de filtro).
    - En productos sin foto se lee una letra suelta.
    - En el carrito se lee "$2.40 · $2.40" sin decir qué es cada precio.
    - Las tarjetas no agrupan su contenido.
  - **Letra al 130 %:** el login no se corta. En el catálogo, el chip "Stock bajo" queda cortado en el borde derecho. Los nombres largos pasan a dos líneas sin cortarse.

## 6. Responsividad

- **Celular:** diseñada a 360–390 px de ancho; probada en el navegador a 320, 375 y 390 px sin desbordes, y en el emulador Android a 1080 × 2400 px. Los filtros que no entran se deslizan de costado.
- **Tableta y web:** el contenido queda en una columna centrada de 680 px (`CENTRADO`) y el login en 420 px (capturas 36 y 37).
- **Android:** el contenido respeta las barras del sistema (`ZonaSegura`, con márgenes de `react-native-safe-area-context`) y el teclado no tapa los campos (`ContenedorTeclado`). Verificado en el emulador con navegación por gestos y con tres botones: login, registro, nota del pedido, código de retiro, alta de producto y límite de crédito (capturas Android 03, 05 y 16). La prueba en el emulador obligó a acortar el botón "Pasar a En preparación", que se cortaba: ahora dice "Preparar" (captura 13).

## 7. Prototipado y uso responsable de IA

### Prototipos

No hay bocetos en papel ni prototipos en Figma en el repositorio, y este documento no inventa ninguno. La interfaz se construyó directamente en código, con el sistema de tokens de `theme.js`, y se iteró mirando la app en el navegador. `docs/LOGICA_DE_NEGOCIO.md` menciona un lienzo de diseño privado con maquetas: no está en el repositorio y no se pudo revisar. Si el equipo conserva ese lienzo, puede mostrarlo en la sustentación.

### Cómo se usó la IA

Se usó un asistente de programación con IA (Claude Code) en buena parte del proyecto:

| Para qué | Ejemplos |
|---|---|
| Código | Backend Laravel completo, hooks de estado, modo sin conexión, CRUD de productos, escáner y Open Food Facts |
| Pruebas | Pruebas de Jest y PHPUnit, prueba de concurrencia y colección de Postman |
| Revisión | Revisión independiente de cada tarea y una revisión final del conjunto |
| Documentación | Esta documentación, el informe en PDF, las capturas automáticas y los gráficos de la tienda |

Según el historial de commits, el equipo hizo sin el asistente la base del proyecto y las decisiones de producto:

| Parte | Quién | Cuándo |
|---|---|---|
| Idea del negocio (una tienda de barrio con pedidos para retirar y fiado) y la lógica de negocio v2, con la decisión de usar un backend propio (`docs/LOGICA_DE_NEGOCIO.md`) | Vinces Reyes Josué | 12/11/2026 |
| Prácticas previas: taller y guía de notificaciones push, práctica de Expo con Firebase y práctica 3.3 (`docs/TALLER_NOTIFICACIONES.md`, `docs/practica-*`) | Vinces Reyes Josué | 25/10 al 04/12/2026 |
| Primera app con notificaciones push, roles de administrador y clienta, carrito con SQLite y pantalla de API pública | Vinces Reyes Josué | 25/10 al 04/12/2026 |
| Unificación de la app (PR #1), perfil local, integración con la API de publicaciones y sus pruebas | Alonzo Vinces Joustin | 10/12/2026 |
| Nombre «Mano Poderosa» e ícono de la app | Alonzo Vinces Joustin | 11/12/2026 |
| Elección de Laravel y PostgreSQL, publicación en Render con Neon y revisión y aprobación de cada cambio antes de unirlo a `main` | Choez Suárez Johan | 10/12 al 14/12/2026 |
| Pruebas en el emulador, revisión de la interfaz y preparación de la sustentación | Cobeña Naranjo Alan y Pico Quijije Ruddy | 13/12 al 14/12/2026 |

El asistente trabajó sobre esa base: migró la app al backend Laravel y escribió el código, las pruebas y la documentación descritos en la tabla anterior, siempre a pedido del equipo, que decidió qué se integraba.

### Controles que se aplicaron

- **Plan escrito antes de programar** (`docs/superpowers/plans/`), con reglas fijas: nada de claves en el código, español neutro, commits pequeños.
- **Pruebas antes del código** en las partes críticas (base local, cola, sesión, código de barras, idempotencia): primero fallaban y después pasaban.
- **Revisión independiente** de cada tarea del backend y una revisión final de app y backend, con hallazgos registrados en [`INCIDENCIAS.md`](INCIDENCIAS.md).
- **Verificación con ejecución real**, no solo lectura: suites completas, Newman, concurrencia con varios procesos, recorridos en el navegador y cuatro rondas con el APK en un emulador Android, comprobando cada acción en PostgreSQL. Esas rondas encontraron fallos que las pruebas automáticas no veían ([`INCIDENCIAS.md`](INCIDENCIAS.md), sección 2).
- **Honestidad en la documentación:** lo que no se probó o no se midió (publicación en Google Play, batería y tiempos en un celular físico) se dice así, y los datos del equipo se tomaron del historial de commits y de lo que el equipo informó.

### Lo que debe revisar el equipo

- **Entender cada parte antes de la sustentación.** La guía permite ajustar la nota de quien no pueda explicar su aporte. El [guion](GUION_SUSTENTACION.md) tiene preguntas probables con su respuesta y el archivo donde mirar.
- **Prueba en un celular:** el asistente solo tuvo un emulador, que simula el GPS, las sacudidas y la escena de la cámara; el equipo hizo la prueba en un celular físico con el APK de EAS ([plan de pruebas](PLAN_DE_PRUEBAS.md#8-lista-de-comprobación-en-el-celular)).
- **Revisar los textos de la interfaz** con usuarios reales de la tienda.
- **Licencias:** los datos y fotos de Open Food Facts exigen atribución (ya está en la app); `LICENSE` es la plantilla de Expo y conviene reemplazarla por la licencia que el equipo elija.
- **Datos ficticios:** las personas, teléfonos y comprobantes de la demostración son inventados y así deben presentarse.
