// Tabla de pantallas. Cada una se descarga solo cuando se abre (carga diferida), para arrancar rápido en teléfonos lentos.
import { route } from './app.js';

// Si mientras se descargaba ya se pasó a otra pantalla (app quedó fuera de la página), no se pinta.
const lazy = (pattern, load) => route(pattern, async (app, ...args) => { const m = await load(); if (app.isConnected) return m.default(app, ...args); });
lazy('/entrar', () => import('./views/login.js'));
lazy('/unirse/:rid/:token', () => import('./views/join.js'));
lazy('/invitacion/:rid/:iid', () => import('./views/join.js').then((m) => ({ default: (app, rid, iid) => m.default(app, rid, null, iid) })));
lazy('/', () => import('./views/home.js'));
lazy('/usuarios', () => import('./views/users.js'));
lazy('/r/:rid', () => import('./views/review.js'));
lazy('/r/:rid/s/:sid', () => import('./views/screen.js'));
lazy('/r/:rid/importar', () => import('./views/importar.js'));
