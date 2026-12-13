/**
 * mapa.js — Abre unas coordenadas en Google Maps (app o navegador, según el dispositivo).
 */
import { Linking } from 'react-native';

export function abrirMapa({ latitud, longitud }) {
  const url = `https://www.google.com/maps/search/?api=1&query=${latitud},${longitud}`;
  Linking.openURL(url).catch((e) => console.log('No se pudo abrir el mapa:', e));
}
