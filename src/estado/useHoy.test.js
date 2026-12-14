/**
 * useHoy.test.js — Después de la medianoche las filas (con memo) no se quedan con la
 * etiqueta de vencimiento de ayer.
 */
import { act, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { crearProducto } from '../pruebas/datos';
import InventarioScreen from '../screens/InventarioScreen';
import { hastaMedianoche } from './useHoy';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

let alCambiarEstado = null;
beforeEach(() => {
  alCambiarEstado = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_evento, oyente) => {
    alCambiarEstado = oyente;
    return { remove: jest.fn() };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const YOGUR = crearProducto({ id: '1', nombre: 'Yogur', fechaVencimiento: '2026-12-13' });
const pantalla = () => (
  <InventarioScreen productos={[YOGUR]} onSumarStock={jest.fn()} onRestarStock={jest.fn()} onCambiarFiltro={jest.fn()} />
);

it('calcula el tiempo hasta la próxima medianoche local', () => {
  expect(hastaMedianoche(new Date(2026, 11, 13, 23, 59, 0))).toBe(61000);
  expect(hastaMedianoche(new Date(2026, 11, 31, 12, 0, 0))).toBe(12 * 3600000 + 1000);
});

it('a la medianoche la fila pasa de "Vence hoy" a "Vencido" sin tocar nada', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 13, 23, 59, 30) });
  await render(pantalla());
  expect(screen.getByText('Vence hoy')).toBeOnTheScreen();
  await act(async () => jest.advanceTimersByTime(40000));
  expect(screen.getByText('Vencido')).toBeOnTheScreen();
  expect(screen.queryByText('Vence hoy')).toBeNull();
});

it('al volver a primer plano en otro día también se actualiza', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 13, 20, 0) });
  await render(pantalla());
  expect(screen.getByText('Vence hoy')).toBeOnTheScreen();
  // La app estuvo en segundo plano: el reloj avanzó sin que corrieran los temporizadores
  jest.setSystemTime(new Date(2026, 11, 14, 9, 0));
  await act(async () => alCambiarEstado('active'));
  expect(screen.getByText('Vencido')).toBeOnTheScreen();
});
