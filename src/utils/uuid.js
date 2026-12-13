/**
 * uuid.js — Claves únicas para no duplicar envíos (UUID v4 con azar criptográfico).
 */
import * as Crypto from 'expo-crypto';

export function nuevaClave() {
  try {
    return Crypto.randomUUID();
  } catch {
    // En web, randomUUID solo existe en https o localhost. Al probar con la IP de
    // la computadora se arma a mano con la misma fuente de azar.
    const bytes = Crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // versión 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  }
}
