import { File } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';

import { abrirPdf, borrarArchivoPropio } from './archivos';

jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  const borrados = [];
  class File {
    constructor(...partes) {
      const uri = partes.map((p) => p.uri ?? p).join('');
      this.uri = uri;
      this.exists = !uri.includes('ya-no-esta');
    }
    delete() {
      borrados.push(this.uri);
    }
  }
  File.borrados = borrados;
  File.downloadFileAsync = jest.fn();
  return {
    File,
    Paths: { cache: { uri: 'file:///data/app/cache/' }, document: { uri: 'file:///data/app/files/' } },
  };
});

beforeEach(() => File.borrados.splice(0));

it('borra una foto que la app guardó en su caché o en sus documentos', () => {
  expect(borrarArchivoPropio('file:///data/app/cache/ImagePicker/foto.jpg')).toBe(true);
  expect(borrarArchivoPropio('file:///data/app/files/perfil.jpg')).toBe(true);
  expect(File.borrados).toEqual(['file:///data/app/cache/ImagePicker/foto.jpg', 'file:///data/app/files/perfil.jpg']);
});

it('no toca archivos ajenos ni URLs del servidor', () => {
  expect(borrarArchivoPropio('https://servidor/api/v1/archivos/7')).toBe(false);
  expect(borrarArchivoPropio('file:///storage/emulated/0/DCIM/foto.jpg')).toBe(false);
  expect(borrarArchivoPropio(null)).toBe(false);
  expect(File.borrados).toEqual([]);
});

describe('abrir un comprobante PDF', () => {
  const sistema = Platform.OS;
  const URL_PDF = 'https://servidor/api/v1/archivos/9';
  beforeEach(() => {
    Platform.OS = 'android';
    jest.spyOn(console, 'log').mockImplementation(() => {});
    File.downloadFileAsync.mockReset();
    IntentLauncher.startActivityAsync.mockReset();
  });
  afterEach(() => {
    Platform.OS = sistema;
    console.log.mockRestore();
  });

  it('lo descarga con el token y lo abre con el visor del sistema', async () => {
    File.downloadFileAsync.mockResolvedValue({ uri: 'file:///cache/c.pdf', contentUri: 'content://app/cache/c.pdf' });
    IntentLauncher.startActivityAsync.mockResolvedValue({ resultCode: 0 });
    await abrirPdf(URL_PDF, { nombre: 'comprobante-9', encabezados: { Authorization: 'Bearer t' } });
    const [url, destino, opciones] = File.downloadFileAsync.mock.calls[0];
    expect(url).toBe(URL_PDF);
    expect(destino.uri).toBe('file:///data/app/cache/comprobante-9.pdf');
    expect(opciones).toEqual({ headers: { Authorization: 'Bearer t' }, idempotent: true });
    expect(IntentLauncher.startActivityAsync).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://app/cache/c.pdf',
      type: 'application/pdf',
      flags: 1,
    });
  });

  it('si la descarga falla (sin red, 401, 404) no intenta abrirlo', async () => {
    File.downloadFileAsync.mockRejectedValue(new Error('response has status: 404'));
    await expect(abrirPdf(URL_PDF, { nombre: 'c' })).rejects.toMatchObject({
      codigo: 'DESCARGA_FALLIDA',
      message: 'No se pudo descargar el PDF. Revisa tu conexión e intenta de nuevo',
    });
    expect(IntentLauncher.startActivityAsync).not.toHaveBeenCalled();
  });

  it('sin una app que abra PDF lo dice', async () => {
    File.downloadFileAsync.mockResolvedValue({ contentUri: 'content://app/cache/c.pdf' });
    IntentLauncher.startActivityAsync.mockRejectedValue(new Error('No Activity found to handle Intent'));
    await expect(abrirPdf(URL_PDF, { nombre: 'c' })).rejects.toMatchObject({ codigo: 'SIN_VISOR' });
  });
});

it('si el archivo ya no existe no falla', () => {
  expect(borrarArchivoPropio('file:///data/app/cache/ya-no-esta.jpg')).toBe(true);
  expect(File.borrados).toEqual([]);
});
