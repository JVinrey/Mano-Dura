import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Camera } from 'expo-camera';
import { Keyboard } from 'react-native';

import EscanerCodigo from './EscanerCodigo';

let mockCamara = null; // Props de la cámara encendida (null = apagada)
jest.mock('expo-camera', () => {
  const { useEffect } = jest.requireActual('react');
  function CameraView(props) {
    mockCamara = props;
    useEffect(
      () => () => {
        mockCamara = null;
      },
      []
    );
    return null;
  }
  return { CameraView, Camera: { getCameraPermissionsAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn() } };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

// El primer dibujo carga muchos módulos: en una máquina lenta pasa de 5 s
jest.setTimeout(30000);

afterEach(() => jest.restoreAllMocks());

it('al ocultarse el teclado (Atrás en Android) le quita el foco al campo y vuelve la cámara', async () => {
  // Oyentes del teclado, para avisarles como lo haría el sistema
  const oyentes = [];
  jest.spyOn(Keyboard, 'addListener').mockImplementation((evento, oyente) => {
    const registro = { evento, oyente };
    oyentes.push(registro);
    return { remove: () => oyentes.splice(oyentes.indexOf(registro), 1) };
  });
  Camera.getCameraPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true, status: 'granted' });
  await render(<EscanerCodigo onCodigo={jest.fn()} onCerrar={jest.fn()} />);
  await act(async () => {});
  expect(mockCamara).not.toBeNull();

  const campo = screen.getByLabelText('O escribe el código');
  await fireEvent(campo, 'focus');
  expect(mockCamara).toBeNull(); // Mientras se escribe, la cámara se oculta

  // En el celular, quitar el foco del teclado dispara el blur del campo
  const quitarFoco = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => fireEvent(campo, 'blur'));
  await act(async () => {
    oyentes.filter((o) => o.evento === 'keyboardDidHide').forEach((o) => o.oyente());
  });
  expect(quitarFoco).toHaveBeenCalled();
  expect(mockCamara).not.toBeNull();
});
