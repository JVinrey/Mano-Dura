/**
 * calendario.js — Calendario del sistema para elegir una fecha (Android).
 *
 * Usa el diálogo nativo de @react-native-community/datetimepicker con su API
 * imperativa: no hay que dibujar nada, Android muestra su propio calendario.
 * En web se usa calendario.web.js (la librería no funciona en el navegador):
 * allí queda solo el campo DD/MM/AAAA, que también funciona aquí.
 */
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

// iOS necesitaría el selector en línea; esta app se usa en Android y web
export const HAY_CALENDARIO = Platform.OS === 'android';

/**
 * Abre el calendario en "inicial" (Date). Devuelve la Date elegida, o null si
 * la persona lo cerró sin elegir o el diálogo no se pudo abrir.
 */
export function elegirFecha(inicial) {
  if (!HAY_CALENDARIO) return Promise.resolve(null);
  return new Promise((resolver) => {
    DateTimePickerAndroid.open({
      value: inicial,
      mode: 'date',
      positiveButton: { label: 'Elegir' },
      negativeButton: { label: 'Cancelar' },
      onValueChange: (_evento, fecha) => resolver(fecha ?? null),
      onDismiss: () => resolver(null),
      onError: (e) => {
        console.log('No se pudo abrir el calendario:', e);
        resolver(null);
      },
    });
  });
}
