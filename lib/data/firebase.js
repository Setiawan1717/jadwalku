// Lapisan data ASLI: Firebase (Auth, Firestore, Messaging) dan fungsi Vercel. Hanya dipakai mode biasa.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, setDoc, updateDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getMessaging, getToken, deleteToken, onMessage, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js";
import { firebaseConfig, SHARED_EMAIL, VAPID_KEY } from "../../firebase-config.js";
import { ymd } from "../../parser.js";

const PROFILE_KEY = "jadwalku_profile";
const PUSH_KEY = "jadwalku_push_token";

export const profileStore = (names) => ({
  load() { try { const p = localStorage.getItem(PROFILE_KEY); return names.includes(p) ? p : null; } catch { return null; } },
  save(p) { try { if (p) localStorage.setItem(PROFILE_KEY, p); else localStorage.removeItem(PROFILE_KEY); } catch { /* abaikan */ } },
});

export const isConfigured = () => !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("ISI");

export function createFirebaseData() {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  let user = null;

  const col = (name) => collection(db, "users", user.uid, name);
  const ref = (name, id) => doc(db, "users", user.uid, name, id);
  const listen = (name, next, fail) =>
    onSnapshot(col(name), (snap) => next(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), fail || (() => { /* abaikan */ }));

  /* ---------- kalimat & tanya AI ---------- */
  async function parse(text) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const token = await user.getIdToken();
      const r = await fetch("/api/parse", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text, today: ymd(new Date()) }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { fail: `kode ${r.status}${j.status ? "/" + j.status : ""} ${j.error || ""} ${j.detail || ""}`.trim() };
      if (!j?.title) return { fail: "balasan kosong" };
      return { event: j };
    } catch (e) { return { fail: e?.name === "AbortError" ? "waktu habis" : "tidak tersambung" }; } finally { clearTimeout(timer); }
  }

  async function ask(question, notes) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const token = await user.getIdToken();
      const r = await fetch("/api/ask", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question, today: ymd(new Date()), notes }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error: r.status === 404 ? "Fungsi tanya tidak ada di alamat ini. Buka lewat alamat Vercel." : `AI gagal menjawab (kode ${r.status}${j.status ? "/" + j.status : ""}). Coba lagi.` };
      return { answer: j.answer, sources: j.sources };
    } catch (err) { return { error: err?.name === "AbortError" ? "Waktu habis. Coba lagi." : "Tidak tersambung. Cek koneksi." }; }
    finally { clearTimeout(timer); }
  }

  /* ---------- pengingat (notifikasi) ---------- */
  let fgListening = false;
  const savedToken = () => { try { return localStorage.getItem(PUSH_KEY); } catch { return null; } };
  const setSavedToken = (t) => { try { if (t) localStorage.setItem(PUSH_KEY, t); else localStorage.removeItem(PUSH_KEY); } catch { /* abaikan */ } };
  async function pushSupported() {
    try { return "serviceWorker" in navigator && "Notification" in window && (await isSupported()); } catch { return false; }
  }
  async function listenForeground(reg) {
    if (fgListening) return;
    fgListening = true;
    onMessage(getMessaging(app), (p) => {
      const n = p.notification || {};
      reg.showNotification(n.title || "Orbit", { body: n.body || "", tag: p.messageId });
    });
  }
  const push = {
    isOn: () => !!savedToken() && "Notification" in window && Notification.permission === "granted",
    async enable(profile) {
      if (!VAPID_KEY) return "Kunci VAPID belum diisi di firebase-config.js.";
      if (!(await pushSupported())) return "Browser ini belum mendukung notifikasi web.";
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return "Izin ditolak. Izinkan notifikasi lewat ikon gembok di Chrome, lalu coba lagi.";
      const reg = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
      await navigator.serviceWorker.ready;
      const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
      if (!token) return "Gagal mengambil token notifikasi.";
      await setDoc(ref("tokens", token), { token, profile, updatedAt: Date.now(), ua: navigator.userAgent.slice(0, 120) });
      setSavedToken(token);
      await listenForeground(reg);
      return "Pengingat hidup di HP ini: 1 jam, 30 menit, dan 10 menit sebelum kegiatan.";
    },
    async disable() {
      const token = savedToken();
      try {
        if (token) await deleteDoc(ref("tokens", token));
        await deleteToken(getMessaging(app));
      } catch { /* abaikan */ }
      setSavedToken(null);
      return "Pengingat dimatikan di HP ini.";
    },
    async test() {
      try {
        const idToken = await user.getIdToken();
        const r = await fetch("/api/notify", { method: "POST", headers: { Authorization: `Bearer ${idToken}` } });
        const j = await r.json().catch(() => ({}));
        if (r.ok) return j.sent ? "Tes terkirim. Cek notifikasi HP." : "Belum ada HP yang terdaftar.";
        if (r.status === 501) return "Server pengingat belum disetel (FIREBASE_SERVICE_ACCOUNT).";
        if (r.status === 404) return "Fungsi pengingat tidak ada di alamat ini. Buka lewat alamat Vercel.";
        return "Tes gagal (kode " + r.status + ").";
      } catch { return "Tes gagal. Cek koneksi."; }
    },
    async resume() {
      if (savedToken() && (await pushSupported()) && Notification.permission === "granted") {
        await listenForeground(await navigator.serviceWorker.register("/firebase-messaging-sw.js"));
      }
    },
  };

  return {
    savedText: "Tersimpan.",
    subscribeEvents: (next, fail) => listen("events", next, fail),
    subscribeNotes: (next) => listen("notes", next),
    addEvent: (v) => addDoc(col("events"), v),
    updateEvent: (id, v) => updateDoc(ref("events", id), v),
    deleteEvent: (id) => deleteDoc(ref("events", id)),
    addNote: (v) => addDoc(col("notes"), v),
    updateNote: (id, v) => updateDoc(ref("notes", id), v),
    deleteNote: (id) => deleteDoc(ref("notes", id)),
    parse,
    ask,
    push,
    onAuth: (cb) => onAuthStateChanged(auth, (u) => { user = u; cb(u); }),
    signIn: (password) => signInWithEmailAndPassword(auth, SHARED_EMAIL, password),
    signOut: () => signOut(auth),
  };
}
