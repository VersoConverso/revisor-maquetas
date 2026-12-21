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
export const COLORES = ['#D1242F', '#1A7F37', '#0969DA', '#BF8700'];
