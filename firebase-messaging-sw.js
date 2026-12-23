// Service worker pengingat: menerima notifikasi dari server walau web Orbit sedang ditutup.
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyAEoLOtRCBQCBEPn2W9aY2slcj0pnsjR7U",
  authDomain: "jadwalku-67ab4.firebaseapp.com",
  projectId: "jadwalku-67ab4",
  storageBucket: "jadwalku-67ab4.firebasestorage.app",
  messagingSenderId: "360519824266",
  appId: "1:360519824266:web:44cfb3d45e4d2eb1510e73",
});

// Notifikasi berisi judul dan isi ditampilkan otomatis oleh Firebase, dan ketukan membuka link yang dikirim server.
firebase.messaging();
