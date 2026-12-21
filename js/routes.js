// Tabla de pantallas. Cada una se descarga solo cuando se abre (carga diferida), para arrancar rápido en teléfonos lentos.
import { route } from './app.js';

const lazy = (pattern, load) => route(pattern, async (...args) => (await load()).default(...args));
lazy('/entrar', () => import('./views/login.js'));
lazy('/unirse/:rid/:token', () => import('./views/join.js'));
lazy('/', () => import('./views/home.js'));
lazy('/r/:rid', () => import('./views/review.js'));
lazy('/r/:rid/s/:sid', () => import('./views/screen.js'));
lazy('/r/:rid/importar', () => import('./views/importar.js'));
