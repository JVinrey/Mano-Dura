/**
 * ImagenComprobante.test.js — Un comprobante en PDF se abre con el visor del sistema.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { fijarToken } from '../services/api';
import { abrirPdf } from '../services/archivos';
import { ErrorNegocio } from '../services/errores';
import { diferida } from '../pruebas/datos';
import ImagenComprobante from './ImagenComprobante';

jest.mock('../services/archivos', () => ({ abrirPdf: jest.fn() }));

const URL_PDF = 'https://servidor/api/v1/archivos/9';
const abrir = () => fireEvent.press(screen.getByRole('button', { name: 'Abrir el comprobante en PDF' }));

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  fijarToken('t');
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, headers: { get: () => 'application/pdf' } });
});
afterEach(() => {
  fijarToken(null);
  jest.restoreAllMocks();
});

it('descarga el PDF con el token y lo abre; mientras tanto el botón espera', async () => {
  const espera = diferida();
  abrirPdf.mockReturnValue(espera.promesa);
  await render(<ImagenComprobante url={URL_PDF} />);
  expect(await screen.findByText('Documento PDF (sin vista previa)')).toBeOnTheScreen();
  await abrir();
  expect(abrirPdf).toHaveBeenCalledWith(URL_PDF, { nombre: 'comprobante-9', encabezados: { Authorization: 'Bearer t' } });
  // Un segundo toque mientras descarga no abre otro
  await abrir();
  expect(abrirPdf).toHaveBeenCalledTimes(1);
  espera.resolver();
});

it('si la descarga falla lo dice y se puede reintentar', async () => {
  abrirPdf
    .mockRejectedValueOnce(new ErrorNegocio('DESCARGA_FALLIDA', 'No se pudo descargar el PDF. Revisa tu conexión e intenta de nuevo'))
    .mockResolvedValueOnce(undefined);
  await render(<ImagenComprobante url={URL_PDF} />);
  await screen.findByText('Documento PDF (sin vista previa)');
  await abrir();
  expect(await screen.findByText('No se pudo descargar el PDF. Revisa tu conexión e intenta de nuevo')).toBeOnTheScreen();
  await abrir();
  expect(screen.queryByText(/No se pudo descargar el PDF/)).toBeNull();
  expect(abrirPdf).toHaveBeenCalledTimes(2);
});
