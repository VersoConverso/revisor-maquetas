export { initializeApp } from 'firebase/app';
export {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, signInAnonymously, GoogleAuthProvider, signInWithPopup, signOut, updateProfile,
  connectAuthEmulator, reload
} from 'firebase/auth';
export {
  getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, addDoc, updateDoc,
  deleteDoc, deleteField, onSnapshot, query, where, orderBy, limit, serverTimestamp, writeBatch, runTransaction, increment
} from 'firebase/firestore';
// Estadísticas: se descargan aparte, después de mostrar la pantalla (carga diferida)
export const loadAnalytics = () => import('firebase/analytics');
