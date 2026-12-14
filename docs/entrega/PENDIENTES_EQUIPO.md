# Pendientes del equipo

Lo que solo el equipo puede hacer o saber. Nada de esto se inventó en la documentación: cada dato aparece como **[COMPLETAR: …]** hasta que el equipo lo complete.

## 1. Cómo completar y regenerar

Casi todos los datos están en un solo archivo: [`datos.json`](datos.json). Después de editarlo:

```bash
node scripts/actualizar-datos.js        # copia los valores a README, plan de pruebas, guion…
python scripts/generar-informe.py       # vuelve a generar el PDF (Edge sin ventana + PyMuPDF)
python scripts/generar-informe.py --paginas <carpeta>   # además, cada página como imagen, para revisarla
```

| Para cambiar | Dónde, en `datos.json` |
|---|---|
| Integrantes, grupo, aportes, conclusión propia | `equipo` |
| Fecha de entrega | `curso.fecha` |
| Enlaces de los repositorios, de la API y del APK | `enlaces` |
| Estado del backend, del APK, del celular y de las correcciones | `estado` |
| Cifras de pruebas, Newman, capturas e incidencias | `cifras` |
| Versión y `versionCode` | `versiones` |
| Endpoints (todos integrados) | `endpoints` |
| Tabla de verificación de la guía (sección 7) | `verificacion` (`si`, `no`, `parcial` o `equipo`) |

**Ya hecho (no repetir):** las correcciones y las mejoras están integradas en `main` (PR #2 y #3); las pruebas se volvieron a correr y sus salidas están en `evidencias/`; el APK de prueba se compiló y se probó en un emulador Android 16 (siete rondas) y sus capturas están en `capturas/android/`; el backend está publicado en Render y Neon con la demostración sembrada; los dos repositorios están en GitHub. Lo que sigue es lo que solo el equipo puede hacer.

## 2. Datos del equipo

- [ ] Apellidos y nombres de cada integrante → `equipo.integrantes`.
- [ ] Número o nombre del grupo → `equipo.grupo`.
- [ ] Aporte de cada integrante, con archivos o módulos → `equipo.aportes`. Solo lo que cada uno hizo y puede explicar.
- [ ] Conclusión con palabras propias → `equipo.conclusionPropia`.
- [ ] Fecha de entrega → `curso.fecha`.
- [ ] En `DISENO_UI.md`, sección 7: qué partes se hicieron sin IA y quién tomó cada decisión.
- [ ] En `DISENO_UI.md`, sección 7: enlace al lienzo de diseño que menciona `LOGICA_DE_NEGOCIO.md`, o quitar esa mención.
- [ ] Reparto de la demostración en `GUION_SUSTENTACION.md` (columnas "Quién").

## 3. Publicación

- [x] Subir los dos repositorios e integrar en `main`.
- [x] Repositorio del backend público (14/12/2026).
- [ ] Hacer público el repositorio de la app (solo puede su dueño, JVinrey).
- [x] Publicar el backend en Render con la base en Neon.
- [ ] Recorrer en el celular, con el APK de EAS y las cuentas demo y de administrador, la lista de PLAN_DE_PRUEBAS.md (sección del celular) y anotar el resultado en `estado.rondaRender` y `estado.pruebaCelular`.
- [ ] Decidir si se mueve el servicio de Render a Ohio, la región de Neon, para bajar el tiempo del login (README del backend, "Velocidad del login").
- [ ] Después de la entrega: cambiar la contraseña de Neon (y `DB_URL` en Render) y las claves demo y del administrador.
- [ ] Comprobar desde dos redes que el límite de intentos cuenta por IP real (README del backend, "IP del cliente").
- [ ] Restringir por paquete y SHA-1, o rotar, la clave de Firebase que quedó en el historial de Git, y decidir si se reescribe el historial.
- [ ] Publicar la política de privacidad (`FICHA_TIENDA.md`, sección 6) en una dirección pública y completar sus campos: responsable, correo de contacto, región de Neon, plazo de respuesta y fecha.
- [ ] Correo de contacto de la ficha de la tienda.

## 4. APK y celular

- [ ] Cargar `GOOGLE_SERVICES_JSON` y la clave FCM V1 en EAS.
- [ ] Compilar el APK con `--profile preview` contra el backend publicado → `enlaces.apk`, `estado.apk`, `versiones.versionCode`.
- [ ] Compilar también el perfil `demo` con EAS (plan B con un backend local) e instalarlo antes de la presentación. Un APK local equivalente ya se probó en el emulador.
- [ ] Recorrer la [lista del celular](PLAN_DE_PRUEBAS.md#8-lista-de-comprobación-en-el-celular) y anotar el resultado → `estado.pruebaCelular`. La columna "Obtenido" ya tiene los resultados del emulador: agregar los del celular. Prestar atención a lo que en el emulador solo se simuló (GPS, sacudidas, cámara) y a lo probado solo en Jest (Avisos muestra el token push registrado al entrar).
- [ ] Capturas en el celular, en `capturas/celular/` → `evidencias.capturasCelular`. Revisar que no muestren claves, tokens completos ni datos personales reales.
- [ ] Confirmar que los permisos del APK de EAS son los mismos que se leyeron del APK de prueba (`FICHA_TIENDA.md`, sección 4).
- [ ] Demostrar la recepción de una push en celulares físicos (bono) → `estado.push`. En el emulador ya funcionó de punta a punta.
- [ ] Prueba con TalkBack, si se hace → `DISENO_UI.md`, sección 5.

## 5. Sustentación

- [ ] Dejar listo el respaldo: backend en la PC con opcache, `curl.cainfo`/`openssl.cafile` y las variables de sembrado (README del backend, "Plan B en una PC") y el emulador con el APK `demo`.
- [ ] Volver a sembrar si la presentación es después del 21/12 (la base publicada se sembró el 14/12 y las solicitudes activas vencen a los 8 días).
- [ ] Abrir `/salud` un minuto antes de presentar: el plan gratuito de Render se duerme tras 15 minutos.
- [ ] Consultar antes el producto de Open Food Facts que se va a escanear y llevarlo.
- [ ] Ensayar con reloj; cada integrante responde las preguntas de su parte (`GUION_SUSTENTACION.md`, sección 4).
- [ ] Actualizar `verificacion` con el estado final y regenerar el PDF antes de subirlo a Moodle.
