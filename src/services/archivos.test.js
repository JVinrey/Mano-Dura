import { File } from 'expo-file-system';

import { borrarArchivoPropio } from './archivos';

jest.mock('expo-file-system', () => {
  const borrados = [];
  class File {
    constructor(uri) {
      this.uri = uri;
      this.exists = !uri.includes('ya-no-esta');
    }
    delete() {
      borrados.push(this.uri);
    }
  }
  File.borrados = borrados;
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

it('si el archivo ya no existe no falla', () => {
  expect(borrarArchivoPropio('file:///data/app/cache/ya-no-esta.jpg')).toBe(true);
  expect(File.borrados).toEqual([]);
});
