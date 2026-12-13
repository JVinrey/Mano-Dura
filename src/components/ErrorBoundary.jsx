/**
 * ErrorBoundary — Límite de errores: si algo falla al dibujar lo que envuelve,
 * muestra un mensaje con Reintentar en lugar de cerrar la app o dejarla en blanco.
 *
 * Tiene que ser una clase: React solo ofrece este ciclo de vida en clases.
 * No atrapa errores de eventos ni de promesas; esos los manejan los hooks.
 *
 * Props:
 * - pantallaCompleta: true si envuelve toda la app (el aviso deja los márgenes de
 *   las barras del sistema). Dentro de MarcoPrincipal va sin ella: el marco ya los deja.
 */
import { Component } from 'react';
import { StyleSheet, View } from 'react-native';

import Boton from './ui/Boton';
import EstadoVacio from './ui/EstadoVacio';
import ZonaSegura from './ui/ZonaSegura';

export default class ErrorBoundary extends Component {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  componentDidCatch(error, info) {
    // Solo queda en el registro del equipo: puede tener detalles internos
    console.log('Error al dibujar la pantalla:', error, info.componentStack);
  }

  reintentar = () => this.setState({ fallo: false });

  render() {
    if (!this.state.fallo) return this.props.children;
    const Marco = this.props.pantallaCompleta ? ZonaSegura : View;
    return (
      <Marco style={styles.centrado}>
        <EstadoVacio titulo="Algo salió mal" detalle="No pudimos mostrar esta pantalla. Tus datos guardados están a salvo.">
          <Boton texto="Reintentar" onPress={this.reintentar} />
        </EstadoVacio>
      </Marco>
    );
  }
}

const styles = StyleSheet.create({
  centrado: {
    flex: 1,
    justifyContent: 'center',
  },
});
