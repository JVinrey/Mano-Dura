/**
 * theme.js — Valores de diseño compartidos (design tokens) de Mano Poderosa.
 *
 * Todas las pantallas y componentes usan estos valores en lugar de escribir
 * colores o tamaños "a mano". Así, si algo cambia, se cambia en un solo lugar.
 *
 * Estilo: minimalista y monocromático. El negro es el color de acción; los
 * colores (verde, ámbar, rojo) se reservan solo para comunicar estados.
 */
import { StyleSheet } from 'react-native';

export const COLORES = {
  fondo: '#FAFAFA', // Fondo de todas las pantallas
  superficie: '#FFFFFF', // Tarjetas y barra inferior
  texto: '#0A0A0A', // Títulos, nombres y precios
  textoSuave: '#6B6B6B', // Detalles, subtítulos y placeholders (contraste AA también sobre relleno)
  textoTenue: '#8A8A8A', // Solo bordes y adornos (3:1): no usar para texto
  borde: '#EBEBEB', // Líneas finas que separan
  relleno: '#F4F4F5', // Inputs, botones secundarios y miniaturas
  primario: '#0A0A0A', // Acción principal: botones negros
  sobrePrimario: '#FFFFFF', // Texto sobre fondo negro
  sobrePrimarioSuave: '#A3A3A3', // Texto secundario sobre fondo negro
  exito: '#15803D',
  exitoFondo: '#F0FDF4',
  aviso: '#B45309', // Stock bajo
  avisoFondo: '#FFFBEB',
  peligro: '#B91C1C', // Errores, cancelar, agotado
  peligroFondo: '#FEF2F2',
};

// Grosor de las líneas finas (1 píxel físico de la pantalla)
export const LINEA = StyleSheet.hairlineWidth;

// Bordes redondeados
export const RADIO = { sm: 10, md: 14, lg: 20, pill: 999 };

// Escala de espacios: usar siempre estos valores para mantener el mismo ritmo
export const ESPACIO = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

// En tablet y web el contenido no se estira de borde a borde: queda en una columna centrada.
// CENTRADO se suma al contentContainerStyle de cada pantalla.
export const ANCHO_MAXIMO = 680;
export const CENTRADO = { width: '100%', maxWidth: ANCHO_MAXIMO, alignSelf: 'center' };

// Lado mínimo de lo que se toca con el dedo
export const ZONA_TACTIL = 44;

// Escala tipográfica: cada estilo de texto de la app sale de acá
export const TIPO = {
  display: { fontSize: 34, fontWeight: '800', letterSpacing: -1, color: COLORES.texto },
  titulo: { fontSize: 26, fontWeight: '700', letterSpacing: -0.5, color: COLORES.texto },
  subtitulo: { fontSize: 15, fontWeight: '400', color: COLORES.textoSuave },
  cuerpo: { fontSize: 15, color: COLORES.texto },
  cuerpoFuerte: { fontSize: 15, fontWeight: '600', color: COLORES.texto },
  detalle: { fontSize: 13, color: COLORES.textoSuave },
  precio: { fontSize: 17, fontWeight: '700', color: COLORES.texto, fontVariant: ['tabular-nums'] },
  // Rótulos de sección: chicos, en mayúsculas y con letras separadas
  caption: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: COLORES.textoSuave,
  },
  // Rótulos del menú inferior. "Compacto" se usa cuando hay más de 5 pestañas
  // para que entren en un celular de ~360 dp de ancho.
  menu: { fontSize: 11, fontWeight: '500', color: COLORES.textoSuave },
  menuCompacto: { fontSize: 10, fontWeight: '500', color: COLORES.textoSuave },
  numeroGrande: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1,
    color: COLORES.texto,
    fontVariant: ['tabular-nums'],
  },
};

// Más pestañas que esto en el menú inferior = rótulos compactos
export const MENU_MAXIMO_NORMAL = 5;

// Con esta cantidad de unidades (o menos) un producto se considera "stock bajo"
export const STOCK_BAJO = 3;

/**
 * Formatea un número como precio: 1.2 → "$1.20".
 */
export const formatearPrecio = (valor) => `$${valor.toFixed(2)}`;
