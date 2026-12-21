// Moon Drift entry point: mount the root component. Everything below
// src/components/ is UI; the engine/solver/data layers stay DOM-free.

import './styles.css';
import './components/rg-app';

const mount = document.getElementById('app');
if (mount !== null) {
  const app = document.createElement('rg-app');
  // Focusable so the keyboard controls work as soon as the page loads.
  app.setAttribute('tabindex', '0');
  mount.appendChild(app);
}
