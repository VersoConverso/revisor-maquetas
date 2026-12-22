// Datos públicos del proyecto de Firebase (no son secretos; la seguridad la dan las reglas de Firestore).
export const firebaseConfig = {
  apiKey: 'AIzaSyDsDTD9GmIk7Pm55zS2hqkpJ7qJymNvJlg',
  authDomain: 'revisor-maquetas.firebaseapp.com',
  projectId: 'revisor-maquetas',
  storageBucket: 'revisor-maquetas.firebasestorage.app',
  messagingSenderId: '652526762357',
  appId: '1:652526762357:web:7e89762c238e029990bb3c',
  measurementId: 'G-MZYDTJM003'
};

// Dueño fijo (siempre administrador). Los demás administradores se manejan en «Usuarios» (roles/{correo}).
// Solo sirve para mostrar u ocultar botones; la seguridad real está en firestore.rules.
export const OWNER_EMAIL = 'isperval@gmail.com';

export const APP_NAME = 'Revisor de maquetas';
export const TIPOS = { cambiar: 'Cambiar', quitar: 'Quitar', agregar: 'Agregar', pregunta: 'Pregunta' };
// Propuestas de algo nuevo, sin maqueta: se guardan con sid NUEVO
export const NUEVO = '_nuevo';
export const TIPOS_NUEVO = { funcion: 'Función nueva', falta: 'Falta una maqueta' };
export const tipoLabel = (t) => TIPOS[t] || TIPOS_NUEVO[t] || 'Cambiar';
export const ESTADOS = {
  propuesto: 'Propuesto', aprobado: 'Aprobado', descartado: 'Descartado', detalle: 'Falta detalle', hecho: 'Hecho'
};
// Colores vivos y grosor del 1 al 20 (grueso(n) = fracción del ancho de la maqueta; al resaltar se pinta 4 veces más ancho). Al dibujar no hay amarillo: en una línea sobre blanco no se ve.
export const TRAZO = {
  pencil: { colores: [['#FF1744', 'Rojo'], ['#FF7A00', 'Naranja'], ['#00C853', 'Verde'], ['#0091FF', 'Azul'], ['#F500B8', 'Fucsia']], grueso: (n) => +(n * 0.001).toFixed(4) },
  hl: { colores: [['#FFE500', 'Amarillo'], ['#3DF03D', 'Verde'], ['#FF3DA5', 'Rosa'], ['#1FD1FF', 'Celeste'], ['#FF8A1F', 'Naranja']], grueso: (n) => +(0.003 + n * 0.0015).toFixed(4) }
};
export const GROSOR_MAX = 20;
