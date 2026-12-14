/**
 * CampoFecha.test.js — La etiqueta de vencimiento y "Sin fecha" van alineadas en su fila.
 */
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import CampoFecha from './CampoFecha';

jest.mock('../../services/calendario', () => ({ __esModule: true, HAY_CALENDARIO: false, elegirFecha: jest.fn() }));

afterEach(() => jest.useRealTimers());

it('la etiqueta se centra con el botón Sin fecha (no queda arriba de la fila)', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 13, 10, 0) });
  await render(<CampoFecha etiqueta="Fecha de vencimiento" valor="13/12/2026" onCambiar={jest.fn()} />);
  const pastilla = screen.getByText('Vence hoy').parent; // View de la pastilla
  const fila = pastilla.parent;
  expect(StyleSheet.flatten(fila.props.style).alignItems).toBe('center');
  expect(StyleSheet.flatten(pastilla.props.style).alignSelf).toBe('center');
  expect(screen.getByRole('button', { name: 'Quitar fecha de vencimiento' })).toBeOnTheScreen();
});
