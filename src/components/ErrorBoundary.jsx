/**
 * ErrorBoundary — Límite de errores: si algo falla al dibujar lo que envuelve,
 * muestra un mensaje con Reintentar en lugar de cerrar la app o dejarla en blanco.
 *
 * Tiene que ser una clase: React solo ofrece este ciclo de vida en clases.
 * No atrapa errores de eventos ni de promesas; esos los manejan los hooks.
 */
import { Component } from 'react';
import { StyleSheet, View } from 'react-native';

import Boton from './ui/Boton';
import EstadoVacio from './ui/EstadoVacio';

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
    return (
      <View style={styles.centrado}>
        <EstadoVacio titulo="Algo salió mal" detalle="No pudimos mostrar esta pantalla. Tus datos guardados están a salvo.">
          <Boton texto="Reintentar" onPress={this.reintentar} />
        </EstadoVacio>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  centrado: {
    flex: 1,
    justifyContent: 'center',
  },
});
