// Config web Firebase (aman dilihat publik; keamanan data diatur oleh firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyAEoLOtRCBQCBEPn2W9aY2slcj0pnsjR7U",
  authDomain: "jadwalku-67ab4.firebaseapp.com",
  projectId: "jadwalku-67ab4",
  storageBucket: "jadwalku-67ab4.firebasestorage.app",
  messagingSenderId: "360519824266",
  appId: "1:360519824266:web:44cfb3d45e4d2eb1510e73",
};

// Email akun bersama di Firebase Authentication (Add user).
// Layar masuk hanya meminta kata sandinya. Emailnya tidak rahasia dan tidak perlu asli.
export const SHARED_EMAIL = "kami@jadwalku.app";

// Kunci publik untuk notifikasi (Firebase Console -> Project settings -> Cloud Messaging ->
// Web Push certificates -> Generate key pair). Tempel "Key pair" di antara tanda kutip.
export const VAPID_KEY = "BJf4tTt_ma_TeA_7frdNmiZbhDCbBVdCJJGuFTMkJ7IqR5gV_plg6X9-Wxi2Eu4SeWotPg-G1EYRNPe74jHgNmw";
