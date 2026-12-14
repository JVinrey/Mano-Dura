import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ANA, diferida } from '../pruebas/datos';
import { ErrorNegocio } from '../services/errores';
import { despertarServidor, iniciarSesion, registrarCuenta, servidorDespierto } from '../services/sesion';
import LoginScreen from './LoginScreen';

jest.mock('../services/sesion');

const boton = (nombre) => screen.getByRole('button', { name: nombre });
const tocar = (nombre) => fireEvent.press(boton(nombre));
const escribir = (nombre, valor) => fireEvent.changeText(screen.getByLabelText(nombre), valor);
// Dos toques antes de que la pantalla se vuelva a dibujar
const tocarDosVeces = (nombre) => {
  const elemento = boton(nombre);
  return act(async () => {
    elemento.props.onClick();
    elemento.props.onClick();
  });
};

// Toca sin esperar a que el servidor responda (la respuesta queda pendiente)
const tocarSinEsperar = (nombre) => {
  const elemento = boton(nombre);
  return act(async () => {
    elemento.props.onClick();
  });
};

let onLogin;
beforeEach(async () => {
  jest.resetAllMocks();
  onLogin = jest.fn();
  await render(<LoginScreen onLogin={onLogin} />);
});

describe('ingresar', () => {
  const llenar = async () => {
    await escribir('Correo', 'ana@correo.com');
    await escribir('Contraseña', 'secreta');
  };

  it('pide los dos campos antes de llamar al servidor', async () => {
    await escribir('Correo', 'ana@correo.com');
    await tocar('Ingresar');
    expect(screen.getByText('Ingrese correo y contraseña')).toBeOnTheScreen();
    expect(iniciarSesion).not.toHaveBeenCalled();
  });

  it.each([
    [new ErrorNegocio('NO_AUTENTICADO', 'x'), 'Correo o contraseña incorrectos'],
    [new ErrorNegocio('SIN_CONEXION', 'No hay conexión con el servidor'), 'No hay conexión con el servidor'],
    [new ErrorNegocio('DEMASIADOS_INTENTOS', 'Espera un minuto'), 'Espera un minuto'],
  ])('muestra el motivo del rechazo y conserva lo escrito (%s)', async (error, texto) => {
    iniciarSesion.mockRejectedValue(error);
    await llenar();
    await tocar('Ingresar');
    expect(screen.getByText(texto)).toBeOnTheScreen();
    expect(screen.getByLabelText('Contraseña').props.value).toBe('secreta');
    expect(boton('Ingresar')).toBeEnabled();
    expect(onLogin).not.toHaveBeenCalled();
  });

  it('mientras espera avisa, bloquea el botón y envía una sola vez', async () => {
    const espera = diferida();
    iniciarSesion.mockReturnValue(espera.promesa);
    await llenar();
    await tocarDosVeces('Ingresar');
    expect(iniciarSesion).toHaveBeenCalledTimes(1);
    expect(boton('Ingresar')).toBeDisabled();
    expect(screen.getByText('Conectando con la tienda…')).toBeOnTheScreen();
    await act(async () => espera.resolver(ANA));
    expect(onLogin).toHaveBeenCalledWith(ANA, { clienteVinculado: false });
  });

  describe('servidor dormido', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('al abrir lo despierta en segundo plano', () => {
      expect(despertarServidor).toHaveBeenCalledTimes(1);
    });

    it('si el ingreso tarda explica que el servidor está despertando, sin repetir el texto', async () => {
      servidorDespierto.mockReturnValue(false);
      iniciarSesion.mockReturnValue(diferida().promesa);
      await llenar();
      await tocarSinEsperar('Ingresar');
      expect(screen.getByText('Conectando con la tienda…')).toBeOnTheScreen();
      await act(async () => jest.advanceTimersByTime(3000));
      expect(screen.getByText('Despertando el servidor, puede tardar hasta un minuto…')).toBeOnTheScreen();
      expect(screen.queryByText('Conectando con la tienda…')).toBeNull();
    });

    it('con el servidor ya despierto, la demora es de la conexión', async () => {
      servidorDespierto.mockReturnValue(true);
      iniciarSesion.mockReturnValue(diferida().promesa);
      await llenar();
      await tocarSinEsperar('Ingresar');
      await act(async () => jest.advanceTimersByTime(3000));
      expect(screen.getByText('La conexión está lenta. Seguimos intentando…')).toBeOnTheScreen();
    });

    it('un nuevo intento vuelve a empezar por "Conectando"', async () => {
      servidorDespierto.mockReturnValue(false);
      const primero = diferida();
      iniciarSesion.mockReturnValueOnce(primero.promesa).mockReturnValue(diferida().promesa);
      await llenar();
      await tocarSinEsperar('Ingresar');
      await act(async () => jest.advanceTimersByTime(3000));
      expect(screen.getByText('Despertando el servidor, puede tardar hasta un minuto…')).toBeOnTheScreen();
      await act(async () => primero.rechazar(new ErrorNegocio('SIN_CONEXION', 'Sin red')));
      expect(screen.getByText('Sin red')).toBeOnTheScreen();

      await tocarSinEsperar('Ingresar');
      expect(screen.getByText('Conectando con la tienda…')).toBeOnTheScreen();
      expect(screen.queryByText('Despertando el servidor, puede tardar hasta un minuto…')).toBeNull();
    });
  });

  it('muestra y oculta la contraseña', async () => {
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);
    await tocar('Mostrar contraseña');
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(false);
    await tocar('Ocultar contraseña');
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);
  });
});

describe('crear cuenta', () => {
  const DATOS = { nombre: 'Ana', correo: 'ana@correo.com', telefono: '0990000001', clave: 'secreta' };
  const llenar = async (cambios = {}) => {
    const datos = { ...DATOS, confirmacion: 'secreta', ...cambios };
    await escribir('Nombre', datos.nombre);
    await escribir('Correo', datos.correo);
    await escribir('Teléfono', datos.telefono);
    await escribir('Contraseña', datos.clave);
    await escribir('Confirmar contraseña', datos.confirmacion);
  };
  beforeEach(() => tocar('¿Eres cliente nuevo? Crear cuenta'));

  it('señala cada campo con error sin llamar al servidor', async () => {
    await llenar({ nombre: 'A', correo: 'ana', telefono: '123', clave: '123', confirmacion: '456' });
    await tocar('Crear cuenta');
    for (const texto of [
      'Escribe tu nombre',
      'Escribe un correo válido',
      'Entre 7 y 15 dígitos',
      'Mínimo 6 caracteres',
      'Las contraseñas no coinciden',
    ]) {
      expect(screen.getByText(texto)).toBeOnTheScreen();
    }
    expect(registrarCuenta).not.toHaveBeenCalled();
    await escribir('Nombre', 'Ana');
    expect(screen.queryByText('Escribe tu nombre')).toBeNull();
  });

  it('crea la cuenta una sola vez y avisa si se vinculó a un cliente de mostrador', async () => {
    const espera = diferida();
    registrarCuenta.mockReturnValue(espera.promesa);
    await llenar();
    await tocarDosVeces('Crear cuenta');
    await act(async () => espera.resolver({ usuario: ANA, clienteVinculado: true }));
    expect(registrarCuenta).toHaveBeenCalledTimes(1);
    expect(registrarCuenta).toHaveBeenCalledWith(DATOS);
    expect(onLogin).toHaveBeenCalledWith(ANA, { clienteVinculado: true });
  });

  it('si el correo ya existe lo dice y conserva los datos', async () => {
    registrarCuenta.mockRejectedValue(new ErrorNegocio('CORREO_EN_USO', 'Ese correo ya está registrado.'));
    await llenar();
    await tocar('Crear cuenta');
    expect(screen.getByText('Ese correo ya está registrado.')).toBeOnTheScreen();
    await tocar('¿Ya tienes cuenta? Ingresar');
    expect(screen.queryByText('Ese correo ya está registrado.')).toBeNull();
    expect(screen.getByLabelText('Correo').props.value).toBe('ana@correo.com');
  });
});
