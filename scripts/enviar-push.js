/**
 * enviar-push.js — Envía una notificación push de prueba con Expo Push Service.
 *
 * Uso (Node.js 18 o superior, desde la raíz del proyecto):
 *   node scripts/enviar-push.js "ExponentPushToken[...]" "Título" "Mensaje"
 *
 * El título y el mensaje son opcionales. El token se pasa como argumento para
 * no dejarlo escrito en el código. Este script es SOLO para pruebas: en una app
 * real el envío lo hace un servidor, nunca el celular.
 *
 * Pasos:
 * 1. POST a /push/send → Expo responde con un "ticket" (aceptó el mensaje).
 * 2. Unos segundos después, se consulta /push/getReceipts con el id del ticket
 *    para saber si Firebase (FCM) realmente lo entregó. Aceptar ≠ entregar.
 */
const URL_ENVIO = 'https://exp.host/--/api/v2/push/send';
const URL_RECIBOS = 'https://exp.host/--/api/v2/push/getReceipts';
const ESPERA_RECIBO_MS = 5000;

const [token, titulo = 'Reserva lista', cuerpo = 'Tu reserva en Mano Poderosa está lista para retirar.'] =
  process.argv.slice(2);

const CABECERAS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

async function enviar() {
  if (!token || !token.startsWith('ExponentPushToken[')) {
    console.error('Falta el token. Uso: node scripts/enviar-push.js "ExponentPushToken[...]" [título] [mensaje]');
    process.exit(1);
  }

  // 1. Enviamos el mensaje
  const respuesta = await fetch(URL_ENVIO, {
    method: 'POST',
    headers: CABECERAS,
    body: JSON.stringify({
      to: token,
      title: titulo,
      body: cuerpo,
      sound: 'default',
      channelId: 'default', // Mismo canal que crea la app en Android
      data: { pantalla: 'misSolicitudes', tipo: 'push_prueba' },
    }),
  });
  const resultado = await respuesta.json();
  console.log('HTTP:', respuesta.status);
  console.log('Ticket:', JSON.stringify(resultado, null, 2));

  const ticket = resultado.data;
  if (!ticket || ticket.status !== 'ok' || !ticket.id) {
    console.log('Expo no aceptó el mensaje; revisa el detalle del ticket.');
    return;
  }

  // 2. Esperamos y consultamos el recibo de entrega
  console.log(`Consultando recibo en ${ESPERA_RECIBO_MS / 1000} s...`);
  await new Promise((resolver) => setTimeout(resolver, ESPERA_RECIBO_MS));

  const respuestaRecibo = await fetch(URL_RECIBOS, {
    method: 'POST',
    headers: CABECERAS,
    body: JSON.stringify({ ids: [ticket.id] }),
  });
  const recibos = await respuestaRecibo.json();
  console.log('Recibo:', JSON.stringify(recibos, null, 2));
}

enviar().catch((e) => {
  console.error('Error al enviar:', e);
  process.exit(1);
});
