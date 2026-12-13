/**
 * capturas.js — Toma las capturas de docs/entrega/capturas con la app web real.
 *
 * La app habla con un servidor Laravel y una base PostgreSQL de verdad, con los datos
 * ficticios de DemoSeeder. El recorrido crea y edita datos: usa una base recién
 * sembrada, solo para esto, y vuelve a crearla para repetirlo.
 *
 * 1. Backend: base nueva, `php artisan migrate` y `php artisan db:seed --class=DemoSeeder`
 *    (sin administrador previo, crea admin.demo@example.com).
 * 2. App: `npx expo export -p web --output-dir <carpeta> --clear` con EXPO_PUBLIC_API_URL
 *    apuntando a ese servidor. Sin --clear, Metro puede reutilizar la URL anterior.
 * 3. node scripts/capturas.js, con estas variables:
 *      CAPTURAS_WEB     carpeta de la versión web exportada
 *      CAPTURAS_CLAVE   la misma DEMO_CLAVE del sembrado (no se escribe en ninguna captura)
 *      CAPTURAS_API     opcional: dirección del servidor, para el caso "No aceptada"
 *      CAPTURAS_SALIDA  opcional; por defecto docs/entrega/capturas
 *      PUPPETEER_DIR    carpeta donde está instalado puppeteer-core
 * 4. python scripts/optimizar-png.py docs/entrega/capturas
 *
 * Lo único simulado es el entorno: la falta de red (modo sin conexión del navegador),
 * el servidor caído (peticiones bloqueadas) y la posición GPS (un punto de Quito).
 */
/* global __dirname */
const fs = require('fs');
const path = require('path');

const { abrirEdge, servirCarpeta } = require('./navegador');

const CELULAR = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const TABLETA = { width: 820, height: 1180, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true };
const SALIDA = path.resolve(process.env.CAPTURAS_SALIDA || path.join(__dirname, '../docs/entrega/capturas'));
const CLAVE = process.env.CAPTURAS_CLAVE;
const API = '/api/v1/';

if (!process.env.CAPTURAS_WEB || !CLAVE) {
  console.error('Faltan CAPTURAS_WEB y CAPTURAS_CLAVE. Ver el comentario inicial de este archivo.');
  process.exit(1);
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Acciones de una persona sobre la página, por etiqueta accesible o texto visible. */
function controles(pagina) {
  const texto = (contenido, timeout = 20000) =>
    pagina.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), { timeout }, contenido);

  const buscar = async (etiqueta, { posicion = 0, empiezaCon = false } = {}) => {
    const selector = empiezaCon ? `[aria-label^="${etiqueta}"]` : `[aria-label="${etiqueta}"]`;
    await pagina.waitForFunction((s, n) => document.querySelectorAll(s).length > n, { timeout: 15000 }, selector, posicion);
    return (await pagina.$$(selector))[posicion];
  };

  const tocar = async (etiqueta, opciones) => {
    const control = await buscar(etiqueta, opciones);
    await control.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await esperar(150);
    await control.evaluate((e) => e.click());
    await esperar(350);
  };

  const escribir = async (etiqueta, valor, opciones) => {
    const campo = await buscar(etiqueta, opciones);
    await campo.evaluate((e) => {
      e.scrollIntoView({ block: 'center' });
      e.focus();
      e.select?.();
    });
    await pagina.keyboard.press('Backspace');
    if (valor) await campo.type(valor);
  };

  const ver = async (etiqueta, bloque = 'center', opciones) => {
    const control = await buscar(etiqueta, opciones);
    await control.evaluate((e, block) => e.scrollIntoView({ block }), bloque);
  };

  const foto = async (nombre, { pausa = 500, arriba = false } = {}) => {
    await pagina.evaluate((subir) => {
      document.activeElement?.blur?.();
      document.querySelectorAll('div').forEach((e) => {
        if (subir && e.scrollTop > 0) e.scrollTop = 0;
        // Solo las filas de filtros se deslizan de costado
        if (e.scrollLeft > 0 && e.scrollHeight > e.clientHeight + 60) e.scrollLeft = 0;
      });
    }, arriba);
    await esperar(pausa);
    await pagina.waitForNetworkIdle({ idleTime: 300, timeout: 15000 }).catch(() => {});
    await pagina.screenshot({ path: path.join(SALIDA, `${nombre}.png`) });
    console.log(`  ${nombre}.png`);
  };

  const entrar = async (correo) => {
    await escribir('Correo', correo);
    await escribir('Contraseña', CLAVE);
    await tocar('Ingresar');
    await buscar('Cerrar sesión');
  };

  return { texto, buscar, tocar, escribir, ver, foto, entrar };
}

async function nuevaSesion(navegador, url, medidas = CELULAR) {
  const contexto = await navegador.createBrowserContext();
  await contexto.overridePermissions(url, ['geolocation']);
  const pagina = await contexto.newPage();
  await pagina.setViewport(medidas);
  await pagina.setGeolocation({ latitude: -0.18, longitude: -78.47, accuracy: 15 });
  pagina.on('pageerror', (e) => console.warn('  ! error en la página:', e.message));
  await pagina.goto(url, { waitUntil: 'networkidle0' });
  return { contexto, pagina, ...controles(pagina) };
}

/** Como administrador, deja un producto en 0 con la API. Devuelve la función que repone su stock. */
async function contarCero(nombre) {
  const pedir = async (ruta, cuerpo, token) => {
    const respuesta = await fetch(`${process.env.CAPTURAS_API}${API}${ruta}`, {
      method: cuerpo ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
      body: cuerpo && JSON.stringify(cuerpo),
    });
    if (!respuesta.ok) throw new Error(`${ruta}: HTTP ${respuesta.status}`);
    return respuesta.json();
  };
  const { token } = await pedir('auth/login', { correo: 'admin.demo@example.com', clave: CLAVE });
  const { productos } = await pedir('productos', null, token);
  const { id, stock } = productos.find((p) => p.nombre === nombre);
  await pedir(`productos/${id}/conteo`, { stock: 0 }, token);
  return () => pedir(`productos/${id}/conteo`, { stock }, token);
}

// ---------------------------------------------------------------------------
// Recorridos
// ---------------------------------------------------------------------------

async function acceso(navegador, url) {
  const a = await nuevaSesion(navegador, url);
  await a.texto('Ingresar');
  await a.foto('01-login');
  await a.escribir('Correo', 'maria.demo@example.com');
  await a.escribir('Contraseña', 'clave-equivocada');
  await a.tocar('Ingresar');
  await a.texto('Correo o contraseña incorrectos');
  await a.foto('02-login-error');

  await a.escribir('Correo', '');
  await a.escribir('Contraseña', '');
  await a.tocar('¿Eres cliente nuevo? Crear cuenta');
  const completar = async (correo, telefono, clave, confirmacion) => {
    await a.escribir('Nombre', 'Carla Demo');
    await a.escribir('Correo', correo);
    await a.escribir('Teléfono', telefono);
    await a.escribir('Contraseña', clave);
    await a.escribir('Confirmar contraseña', confirmacion);
  };
  await completar('carla.demo@example.com', '0990000099', CLAVE, CLAVE);
  await a.foto('03-registro');
  await completar('carla.demo', '099', '123', '124');
  await a.tocar('Crear cuenta');
  await a.foto('04-registro-validaciones');
  await completar('carla.demo@example.com', '0990000099', CLAVE, CLAVE);
  await a.tocar('Crear cuenta');
  await a.buscar('Cerrar sesión');
  await a.tocar('Mis solicitudes');
  await a.texto('Todavía no tienes solicitudes');
  await a.foto('16-estado-vacio');
  await a.contexto.close();
}

async function cliente(navegador, url) {
  const c = await nuevaSesion(navegador, url);
  await c.entrar('maria.demo@example.com');
  await c.texto('Arroz flor');
  await c.foto('05-catalogo', { pausa: 1500 });

  await c.tocar('Agregar Arroz flor 2 kg', { empiezaCon: true });
  await c.tocar('Agregar Atún en aceite 180 g', { empiezaCon: true });
  await c.tocar('Agregar Atún en aceite 180 g', { empiezaCon: true });
  await c.tocar('Solicitud', { empiezaCon: true });
  await c.escribir('Nota · opcional', 'Paso a retirar después de las 5');
  await c.foto('06-carrito', { pausa: 3200, arriba: true });
  await c.tocar('Enviar solicitud');
  await c.texto('en curso');
  await c.foto('07-mis-solicitudes', { pausa: 900 });

  await c.tocar('Mi cuenta');
  await c.texto('deuda');
  await c.foto('08-mi-cuenta', { pausa: 3500 });
  await c.ver('Baja la deuda', 'center', { empiezaCon: true });
  await c.foto('09-mi-cuenta-historial');

  await c.tocar('Abrir cuenta y perfil');
  await c.escribir('Nombre', 'María Quishpe');
  await c.escribir('Correo', 'maria.demo@example.com');
  await c.escribir('Teléfono', '0990000011');
  await c.escribir('Dirección', 'Calle de ejemplo 123');
  await c.foto('10-perfil', { arriba: true });

  // Sin conexión: el navegador corta toda la red
  await c.tocar('Catálogo');
  await c.pagina.setOfflineMode(true);
  await c.texto('Sin conexión');
  await c.foto('11-sin-conexion');
  await c.tocar('Agregar Avena en hojuelas 500 g', { empiezaCon: true });
  await c.tocar('Agregar Café molido 200 g', { empiezaCon: true });
  await c.tocar('Solicitud', { empiezaCon: true });
  await c.foto('12-sin-conexion-carrito', { pausa: 3200 });
  await c.tocar('Enviar solicitud');
  await c.texto('Por enviar');
  await c.foto('13-por-enviar', { pausa: 3500 });

  // Vuelve la red: la app la envía sola
  await c.pagina.setOfflineMode(false);
  await c.pagina.waitForFunction(() => !document.body.innerText.toLowerCase().includes('por enviar ·'), { timeout: 60000 });
  await c.foto('14-sincronizada', { pausa: 900 });

  // Mientras otra solicitud espera sin red, la tienda se queda sin ese producto
  if (process.env.CAPTURAS_API) {
    await c.tocar('Catálogo');
    await c.pagina.setOfflineMode(true);
    await c.texto('Sin conexión');
    await c.tocar('Agregar Panela molida 500 g', { empiezaCon: true });
    await c.tocar('Solicitud', { empiezaCon: true });
    await c.tocar('Enviar solicitud');
    await c.texto('Por enviar');
    const devolver = await contarCero('Panela molida 500 g');
    await c.pagina.setOfflineMode(false);
    await c.texto('No aceptada', 60000);
    await c.foto('15-no-aceptada', { pausa: 3500, arriba: true });
    await devolver();
  }
  await c.contexto.close();
}

async function servidorCaido(navegador, url) {
  const s = await nuevaSesion(navegador, url);
  await s.pagina.setRequestInterception(true);
  s.pagina.on('request', (peticion) => {
    const lectura = peticion.url().includes(API) && !peticion.url().includes('/auth/');
    if (lectura) peticion.abort('connectionrefused');
    else peticion.continue();
  });
  await s.escribir('Correo', 'jose.demo@example.com');
  await s.escribir('Contraseña', CLAVE);
  await s.tocar('Ingresar');
  await s.texto('Reintentar');
  await s.foto('17-estado-error');
  await s.contexto.close();
}

async function administrador(navegador, url) {
  const a = await nuevaSesion(navegador, url);
  await a.entrar('admin.demo@example.com');
  await a.texto('Resumen de la tienda');
  await a.foto('18-admin-inicio');

  await a.tocar('Solicitudes', { empiezaCon: true });
  await a.foto('19-admin-solicitudes');
  await a.tocar('Lista para retirar', { empiezaCon: true });
  await a.tocar('Parcial');
  await a.foto('20-admin-entrega');

  await a.tocar('Inventario');
  await a.foto('21-admin-inventario', { pausa: 1500 });

  await a.tocar('Agregar producto nuevo');
  await a.escribir('Código de barras · opcional', '7861234567890');
  await a.escribir('Precio', '0');
  await a.tocar('Agregar producto');
  await a.ver('Código de barras · opcional', 'center');
  await a.foto('22-producto-validaciones');
  await a.tocar('Volver al inventario');
  await a.texto('cambios sin guardar');
  await a.tocar('Sí, descartar');

  await a.tocar('Escanear código de barras');
  await a.escribir('O escribe el código', '5449000000996');
  await a.foto('23-escaner');
  await a.tocar('Usar código');
  // Necesita internet: consulta el servicio real
  await a.texto('Sugerencia:', 30000).catch(() => console.warn('  ! Open Food Facts no respondió: repite este paso'));
  await a.pagina.waitForSelector('[aria-label="Vista previa de la foto"]', { timeout: 30000 }).catch(() => {});
  await a.ver('Código de barras · opcional', 'center');
  await a.foto('24-open-food-facts', { pausa: 1500 });
  await a.escribir('Precio', '0.75');
  await a.escribir('Stock inicial', '24');
  await a.ver('Precio', 'center');
  await a.foto('25-producto-nuevo');
  await a.tocar('Agregar producto');
  await a.buscar('Buscar por nombre o código');
  await a.escribir('Buscar por nombre o código', '5449000000996');
  await a.foto('26-producto-creado', { pausa: 1200 });

  await a.tocar('Editar ', { empiezaCon: true });
  await a.escribir('Precio', '0.80');
  await a.ver('Precio', 'center');
  await a.foto('27-producto-editar');
  await a.tocar('Guardar cambios');
  await a.buscar('Buscar por nombre o código');
  await a.tocar('Editar ', { empiezaCon: true });
  await a.tocar('Eliminar producto');
  await a.texto('¿Eliminar');
  await a.ver('Volver', 'end');
  await a.foto('28-producto-eliminar');
  await a.tocar('Sí, eliminar');
  await a.texto('Sin resultados');
  await a.foto('29-producto-eliminado', { pausa: 900 });
  await a.escribir('Buscar por nombre o código', '');

  await a.tocar('Contar');
  await a.foto('30-contar');
  await a.tocar('Sensores');
  await a.tocar('Obtener ubicación');
  await a.texto('-0.18');
  await a.foto('31-sensores');

  await a.tocar('Clientes', { empiezaCon: true });
  await a.foto('32-clientes', { pausa: 900 });
  await a.tocar('María Quishpe', { empiezaCon: true });
  await a.texto('Guardar límite');
  await a.foto('33-cliente-detalle');
  await a.tocar('Volver a la lista de clientes');
  await a.tocar('Comprobantes', { empiezaCon: true });
  await a.buscar('Aprobar comprobante', { empiezaCon: true });
  await a.foto('34-comprobantes', { pausa: 1500 });

  await a.tocar('Avisos');
  await a.foto('35-avisos');
  await a.contexto.close();
}

async function tableta(navegador, url) {
  const c = await nuevaSesion(navegador, url, TABLETA);
  await c.entrar('rosa.demo@example.com');
  await c.texto('Arroz flor');
  await c.foto('36-tableta-catalogo', { pausa: 1500 });
  await c.contexto.close();
  const a = await nuevaSesion(navegador, url, TABLETA);
  await a.entrar('admin.demo@example.com');
  await a.tocar('Solicitudes', { empiezaCon: true });
  await a.foto('37-tableta-solicitudes');
  await a.contexto.close();
}

async function principal() {
  fs.mkdirSync(SALIDA, { recursive: true });
  const sitio = await servirCarpeta(process.env.CAPTURAS_WEB);
  const navegador = await abrirEdge(['--lang=es-EC', '--force-color-profile=srgb']);
  const pasos = { acceso, cliente, servidorCaido, administrador, tableta };
  try {
    for (const nombre of (process.env.CAPTURAS_SOLO || Object.keys(pasos).join(',')).split(',')) {
      console.log(nombre);
      await pasos[nombre](navegador, sitio.url);
    }
  } finally {
    await navegador.close();
    sitio.cerrar();
  }
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
