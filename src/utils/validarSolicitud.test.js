import { validarSolicitud } from './validarSolicitud';

describe('validarSolicitud', () => {
  it('acepta un texto con cinco caracteres útiles', () => {
    expect(validarSolicitud('Hola!')).toBe(true);
  });

  it('rechaza el texto vacío', () => {
    expect(validarSolicitud('')).toBe(false);
  });

  it('rechaza un texto demasiado corto', () => {
    expect(validarSolicitud('abc')).toBe(false);
  });

  it('ignora espacios al contar caracteres útiles', () => {
    expect(validarSolicitud('ab c d')).toBe(false);
    expect(validarSolicitud('ab c de')).toBe(true);
  });

  it('rechaza valores que no son texto', () => {
    expect(validarSolicitud(null)).toBe(false);
  });
});
