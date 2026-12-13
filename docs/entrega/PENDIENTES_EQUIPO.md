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
| Endpoints: al integrar `fix/revision-final`, cambiar `"en integración"` por `"integrado"` | `endpoints` |
| Tabla de verificación de la guía (sección 7) | `verificacion` (`si`, `no`, `parcial` o `equipo`) |

Al integrar las correcciones de `fix/revision-final`:

1. Cambiar `estado.correcciones` (por ejemplo: "integradas en la versión entregada").
2. Pasar los dos endpoints nuevos a `"integrado"`: los totales se recalculan solos.
3. Volver a correr las pruebas y actualizar `cifras`. Guardar las salidas nuevas en `evidencias/` y apuntar `evidencias.newman` a la nueva.
4. Regenerar las capturas (los márgenes de Android cambian la interfaz): ver el comentario inicial de `scripts/capturas.js`.
5. Revisar en `INCIDENCIAS.md` (sección 4) los hallazgos que pasan a "Corregido".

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

- [ ] Subir los dos repositorios, integrar en `main` y dar acceso al docente → `enlaces.repoApp`, `enlaces.repoBackend`.
- [ ] Publicar el backend en Render con la base en Neon (README del backend) → `enlaces.api`, `estado.backendPublicado`.
- [ ] Comprobar desde dos redes que el límite de intentos cuenta por IP real (README del backend, "IP del cliente").
- [ ] Restringir por paquete y SHA-1, o rotar, la clave de Firebase que quedó en el historial de Git, y decidir si se reescribe el historial.
- [ ] Publicar la política de privacidad (`FICHA_TIENDA.md`, sección 6) en una dirección pública y completar sus campos: responsable, correo de contacto, región de Neon, plazo de respuesta y fecha.
- [ ] Correo de contacto de la ficha de la tienda.

## 4. APK y celular

- [ ] Cargar `GOOGLE_SERVICES_JSON` y la clave FCM V1 en EAS.
- [ ] Compilar el APK con `--profile preview` contra el backend publicado → `enlaces.apk`, `estado.apk`, `versiones.versionCode`.
- [ ] Compilar también el perfil `demo` (plan B con un backend local), cuando esté integrado.
- [ ] Recorrer la [lista del celular](PLAN_DE_PRUEBAS.md#8-lista-de-comprobación-en-el-celular) y anotar el resultado → `estado.pruebaCelular` y la columna "Obtenido" del plan.
- [ ] Capturas en el celular, en `capturas/celular/` → `evidencias.capturasCelular`. Revisar que no muestren claves, tokens completos ni datos personales reales.
- [ ] Confirmar los permisos finales del APK (`aapt dump permissions` o Ajustes) contra `FICHA_TIENDA.md`, sección 4.
- [ ] Demostrar la recepción de una push con dos celulares (bono) → `estado.push` y el punto 14 de `verificacion`.
- [ ] Prueba con TalkBack, si se hace → `DISENO_UI.md`, sección 5.

## 5. Sustentación

- [ ] Sembrar la demostración dos o tres días antes (las solicitudes activas vencen a los 8 días).
- [ ] Consultar antes el producto de Open Food Facts que se va a escanear y llevarlo.
- [ ] Ensayar con reloj; cada integrante responde las preguntas de su parte (`GUION_SUSTENTACION.md`, sección 4).
- [ ] Actualizar `verificacion` con el estado final y regenerar el PDF antes de subirlo a Moodle.
