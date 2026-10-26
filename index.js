import { registerRootComponent } from 'expo';

import App from './App';

// Punto de entrada de la app.
// registerRootComponent registra App como el componente principal
// (internamente llama a AppRegistry.registerComponent('main', () => App))
// y prepara el entorno tanto en Expo Go como en una build nativa.
registerRootComponent(App);
