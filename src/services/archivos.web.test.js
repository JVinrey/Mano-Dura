/**
 * archivos.web.test.js — En el navegador el PDF se abre en otra pestaña (blob:).
 */
import { pedirArchivo } from './api';
import { abrirPdf } from './archivos.web';

jest.mock('./api', () => ({ pedirArchivo: jest.fn() }));

let ventana;
beforeEach(() => {
  jest.useFakeTimers(); // la URL blob: se libera al minuto
  jest.spyOn(console, 'log').mockImplementation(() => {});
  ventana = { location: { href: '' }, close: jest.fn() };
  global.window.open = jest.fn(() => ventana);
  global.URL.createObjectURL = jest.fn(() => 'blob:pdf-1');
  global.URL.revokeObjectURL = jest.fn();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('abre la pestaña antes de descargar (si no, el navegador la bloquea) y le pone el PDF', async () => {
  let pestanaAbiertaAntes = false;
  pedirArchivo.mockImplementation(async () => {
    pestanaAbiertaAntes = window.open.mock.calls.length === 1;
    return { tipo: 'application/pdf', blob: new Blob(['%PDF'], { type: 'application/pdf' }) };
  });
  await abrirPdf('https://servidor/api/v1/archivos/9');
  expect(pestanaAbiertaAntes).toBe(true);
  expect(ventana.location.href).toBe('blob:pdf-1');
  jest.advanceTimersByTime(60000);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdf-1');
});

it('si la descarga falla cierra la pestaña vacía y lo dice', async () => {
  pedirArchivo.mockRejectedValue(new Error('sin red'));
  await expect(abrirPdf('https://servidor/api/v1/archivos/9')).rejects.toMatchObject({ codigo: 'DESCARGA_FALLIDA' });
  expect(ventana.close).toHaveBeenCalled();
});
