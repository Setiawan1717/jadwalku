// Mode biasa (/): layar masuk + tampilan jadwal yang tersambung ke data asli.
import { $ } from "./ui/common.js";
import { createOrbit } from "./ui/orbit.js";
import { createFirebaseData, isConfigured, profileStore } from "./lib/data/firebase.js";

const NAMES = ["Adit", "Jara"];

if (!isConfigured()) {
  const w = $("#warn");
  w.hidden = false;
  w.textContent = "Konfigurasi Firebase belum diisi. Buka file firebase-config.js dan tempel firebaseConfig dari Firebase Console.";
  throw new Error("firebase-config belum diisi");
}

const data = createFirebaseData();
const orbit = createOrbit({ data, names: NAMES, profileStore: profileStore(NAMES), onLogout: () => data.signOut() });

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#login-err").textContent = "";
  try {
    await data.signIn($("#pass").value);
    $("#pass").value = "";
  } catch (err) {
    const c = err?.code || "";
    $("#login-err").textContent =
      c.includes("invalid-credential") || c.includes("wrong-password") ? "Kata sandi salah."
      : c.includes("user-not-found") ? "Akun bersama belum dibuat di Firebase. Cek email di firebase-config.js."
      : c.includes("too-many") ? "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."
      : c.includes("network") ? "Tidak ada koneksi internet." : "Gagal masuk. Coba lagi.";
  }
});

data.onAuth((user) => orbit.setSignedIn(!!user));
