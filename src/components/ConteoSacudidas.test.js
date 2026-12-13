import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Accelerometer } from 'expo-sensors';

import { crearProducto } from '../pruebas/datos';
import ConteoSacudidas from './ConteoSacudidas';

jest.mock('expo-sensors', () => ({
  Accelerometer: {
    requestPermissionsAsync: jest.fn(),
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(),
  },
}));

const presionar = (nombre) => fireEvent.press(screen.getByRole('button', { name: nombre }));

// Abre el conteo, sacude una vez y elige el producto
async function contarUna(onAjustarStock) {
  let sacudir;
  Accelerometer.requestPermissionsAsync.mockResolvedValue({ granted: true });
  Accelerometer.addListener.mockImplementation((oyente) => {
    sacudir = () => act(async () => oyente({ x: 2, y: 0, z: 0 }));
    return { remove: jest.fn() };
  });
  await render(<ConteoSacudidas productos={[crearProducto()]} onAjustarStock={onAjustarStock} />);
  await presionar('Permitir acceso');
  await sacudir();
  await fireEvent.press(screen.getByLabelText('Arroz'));
}

describe('ConteoSacudidas', () => {
  it('aplica el conteo al stock y vuelve a cero', async () => {
    const ajustar = jest.fn().mockResolvedValue(true);
    await contarUna(ajustar);
    await presionar('Actualizar stock');
    expect(ajustar).toHaveBeenCalledWith('1', 1);
    expect(screen.getByText('Stock de Arroz actualizado a 1')).toBeOnTheScreen();
    expect(screen.getByLabelText(/contado 0$/)).toBeOnTheScreen();
  });

  it('si el servidor no lo guarda, no dice que se actualizó y conserva el conteo', async () => {
    await contarUna(jest.fn().mockResolvedValue(false));
    await presionar('Actualizar stock');
    expect(screen.queryByText(/actualizado a/)).toBeNull();
    expect(screen.getByLabelText(/contado 1$/)).toBeOnTheScreen();
  });
});
