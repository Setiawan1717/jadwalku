import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, setDoc, updateDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getMessaging, getToken, deleteToken, onMessage, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js";
import { firebaseConfig, SHARED_EMAIL, VAPID_KEY } from "./firebase-config.js";
import { parseSentence, ymd, pad, CATS } from "./parser.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const HARI_S = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const TAGBG = { Kuliah: "#B5D4F4", BEM: "#CECBF6", "Kerja web": "#9FE1CB", Pribadi: "#F5C4B3" };
const DOT = { Kuliah: "#378ADD", BEM: "#7F77DD", "Kerja web": "#1D9E75", Pribadi: "#D85A30" };
const NAMES = ["Adit", "Jara"];
const OWN_BG = { Adit: "#8FD3F4", Jara: "#F4B6CF" };

const toDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d) => addDays(d, -((d.getDay() + 6) % 7));
const longDate = (s) => { const d = toDate(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`; };
const diffDays = (a, b) => Math.round((toDate(a) - toDate(b)) / 86400000);
const ownerOf = (e) => (NAMES.includes(e.owner) ? e.owner : "Adit");

function loadProfile() { try { const p = localStorage.getItem("jadwalku_profile"); return NAMES.includes(p) ? p : null; } catch { return null; } }
function saveProfile(p) { try { if (p) localStorage.setItem("jadwalku_profile", p); else localStorage.removeItem("jadwalku_profile"); } catch { /* abaikan */ } }

const state = { user: null, events: [], notes: [], pane: "jadwal", nunsub: null, nediting: null, nq: "", view: "month", cursor: new Date(), selected: ymd(new Date()), unsub: null, editing: null, profile: loadProfile(), filter: "Keduanya" };

if (!firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("ISI")) {
  const w = $("#warn");
  w.hidden = false;
  w.textContent = "Konfigurasi Firebase belum diisi. Buka file firebase-config.js dan tempel firebaseConfig dari Firebase Console.";
  throw new Error("firebase-config belum diisi");
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

function screens() {
  const u = !!state.user;
  $("#login").hidden = u;
  $("#profile").hidden = !(u && !state.profile);
  $("#app").hidden = !(u && state.profile);
}

/* ---------- login ---------- */
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#login-err").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, SHARED_EMAIL, $("#pass").value);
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
const logout = () => signOut(auth);
$("#logout").addEventListener("click", logout);
$("#logout2").addEventListener("click", logout);
$("#switch").addEventListener("click", () => { state.profile = null; saveProfile(null); screens(); });

onAuthStateChanged(auth, (user) => {
  state.user = user;
  if (state.unsub) { state.unsub(); state.unsub = null; }
  if (state.nunsub) { state.nunsub(); state.nunsub = null; }
  screens();
  if (!user) { state.events = []; state.notes = []; return; }
  state.nunsub = onSnapshot(collection(db, "users", user.uid, "notes"), (snap) => {
    state.notes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderNotes();
  }, () => { /* abaikan */ });
  state.unsub = onSnapshot(collection(db, "users", user.uid, "events"), (snap) => {
    state.events = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  }, () => { $("#compose-note").textContent = "Gagal memuat data. Cek aturan Firestore dan koneksi."; });
  render();
});

/* ---------- data ---------- */
const byTime = (a, b) => (a.date + (a.time || "99:99")).localeCompare(b.date + (b.time || "99:99"));
const visible = () => (state.filter === "Keduanya" ? state.events : state.events.filter((e) => ownerOf(e) === state.filter));
const eventsOn = (s) => visible().filter((e) => e.date === s).sort(byTime);
const colRef = () => collection(db, "users", state.user.uid, "events");

/* ---------- render ---------- */
function render() {
  if (!state.user || !state.profile) return;
  const now = new Date(), today = ymd(now);
  const vis = visible();
  $("#today-label").textContent = `${HARI[now.getDay()]}, ${now.getDate()} ${BULAN[now.getMonth()]} ${now.getFullYear()}`;
  const h = now.getHours();
  const sap = h < 11 ? "Pagi" : h < 15 ? "Siang" : h < 18 ? "Sore" : "Malam";
  $("#greet").textContent = `${sap}, ${state.profile}!`;

  document.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.filter === state.filter)));

  const who = state.filter === "Keduanya" ? "kalian berdua" : state.filter === state.profile ? "kamu" : state.filter;
  const td = eventsOn(today), tdDone = td.filter((e) => e.done).length;
  $("#summary").innerHTML = td.length
    ? `Hari ini ${who} punya <b>${td.length} kegiatan</b>. ${tdDone ? `${tdDone} sudah selesai.` : "Belum ada yang selesai."}`
    : `Hari ini ${who} belum punya kegiatan.`;

  const up = vis.filter((e) => !e.done && e.date >= today).sort(byTime);
  const dl = up.find((e) => e.deadline) || up[0];
  if (dl) {
    const n = diffDays(dl.date, today);
    $("#dl-big").textContent = n === 0 ? "Hari ini" : n === 1 ? "Besok" : `${n} hari`;
    $("#dl-sub").textContent = dl.title;
  } else { $("#dl-big").textContent = "-"; $("#dl-sub").textContent = "Tidak ada yang menunggu"; }

  const ws = ymd(startOfWeek(now)), we = ymd(addDays(startOfWeek(now), 6));
  const wk = vis.filter((e) => e.date >= ws && e.date <= we);
  const wd = wk.filter((e) => e.done).length;
  $("#wk-big").textContent = `${wd}/${wk.length}`;
  $("#wk-bar").style.width = wk.length ? `${Math.round((wd / wk.length) * 100)}%` : "0%";

  document.querySelectorAll("[data-pane]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.pane === state.pane)));
  $("#pane-jadwal").hidden = state.pane !== "jadwal";
  $("#pane-notes").hidden = state.pane !== "notes";
  document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === state.view)));
  $("#daylist-wrap").hidden = state.view !== "month";
  if (state.view === "month") renderMonth(today);
  else if (state.view === "week") renderWeek(today);
  else renderAgenda(today);
}

function rowHtml(e) {
  const own = ownerOf(e), mine = own === state.profile;
  const label = `${e.deadline ? "<b>[DL] </b>" : ""}${esc(e.title)}${e.location ? `<span class="loc">${esc(e.location)}</span>` : ""}`;
  const tag = `<span class="tag" style="background:${TAGBG[e.category] || TAGBG.Pribadi}">${esc(e.category)}</span>`;
  return `<div class="row ${e.done ? "done" : ""}">
    <input type="checkbox" data-done="${e.id}" ${e.done ? "checked" : ""} ${mine ? "" : "disabled"} aria-label="Tandai selesai: ${esc(e.title)}">
    <span class="ow" style="background:${OWN_BG[own]}" title="${own}">${own[0]}</span>
    <span class="time">${esc(e.time || "--:--")}</span>
    ${mine
      ? `<button class="main" type="button" data-edit="${e.id}">${tag}${label}</button>`
      : `<span class="main static">${tag}${label}</span>`}
  </div>`;
}
const listHtml = (arr) => arr.length ? arr.map(rowHtml).join("") : `<p class="empty">Kosong.</p>`;

function renderMonth(today) {
  const c = state.cursor, y = c.getFullYear(), m = c.getMonth();
  $("#range").textContent = `${BULAN[m]} ${y}`;
  const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
  let h = HARI_S.map((x) => `<span class="h">${x}</span>`).join("") + "<span></span>".repeat(off);
  for (let d = 1; d <= n; d++) {
    const s = `${y}-${pad(m + 1)}-${pad(d)}`, ev = eventsOn(s), k = ev.length;
    const cls = [k >= 5 ? "r" : k >= 3 ? "y" : "", s === today ? "today" : "", s === state.selected ? "sel" : ""].join(" ");
    const dots = [...new Set(ev.map((e) => e.category))].slice(0, 3).map((cat) => `<i class="dot" style="background:${DOT[cat] || DOT.Pribadi}"></i>`).join("");
    h += `<button type="button" class="${cls}" data-day="${s}" aria-label="${d} ${BULAN[m]}, ${k} kegiatan">${d}<div class="dots">${dots}</div></button>`;
  }
  $("#view").innerHTML = `<div class="cal">${h}</div>`;
  $("#day-title").textContent = longDate(state.selected);
  $("#daylist").innerHTML = listHtml(eventsOn(state.selected));
}

function renderWeek(today) {
  const s = startOfWeek(state.cursor), e = addDays(s, 6);
  $("#range").textContent = `${s.getDate()} ${BULAN[s.getMonth()]} - ${e.getDate()} ${BULAN[e.getMonth()]} ${e.getFullYear()}`;
  let h = "";
  for (let i = 0; i < 7; i++) {
    const d = addDays(s, i), k = ymd(d);
    h += `<div class="dayhead ${k === today ? "today" : ""}">${HARI[d.getDay()]} ${d.getDate()}</div>${listHtml(eventsOn(k))}`;
  }
  $("#view").innerHTML = h;
}

function renderAgenda(today) {
  $("#range").textContent = "Yang akan datang";
  const vis = visible();
  const late = vis.filter((e) => !e.done && e.date < today && diffDays(today, e.date) <= 14).sort(byTime);
  const up = vis.filter((e) => e.date >= today && diffDays(e.date, today) <= 60).sort(byTime);
  let h = "";
  if (late.length) h += `<div class="dayhead">Terlewat</div>${late.map(rowHtml).join("")}`;
  const days = [...new Set(up.map((e) => e.date))];
  for (const d of days) h += `<div class="dayhead ${d === today ? "today" : ""}">${longDate(d)}</div>${up.filter((e) => e.date === d).map(rowHtml).join("")}`;
  $("#view").innerHTML = h || `<p class="empty">Belum ada kegiatan. Tulis satu di bawah.</p>`;
}

/* ---------- interaksi ---------- */
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-view],[data-day],[data-edit],[data-filter],[data-profile],[data-pane],[data-nedit]");
  if (!t) return;
  if (t.dataset.pane) { state.pane = t.dataset.pane; render(); renderNotes(); }
  else if (t.dataset.nedit) { const n = state.notes.find((x) => x.id === t.dataset.nedit); if (n) openNote(n); }
  else if (t.dataset.profile) { state.profile = t.dataset.profile; state.filter = "Keduanya"; saveProfile(state.profile); screens(); render(); }
  else if (t.dataset.filter) { state.filter = t.dataset.filter; render(); }
  else if (t.dataset.view) { state.view = t.dataset.view; render(); }
  else if (t.dataset.day) { state.selected = t.dataset.day; render(); }
  else if (t.dataset.edit) { const ev = state.events.find((x) => x.id === t.dataset.edit); if (ev) openForm(ev); }
});
document.addEventListener("change", async (e) => {
  const id = e.target?.dataset?.done;
  if (!id) return;
  try { await updateDoc(doc(db, "users", state.user.uid, "events", id), { done: e.target.checked }); }
  catch { $("#compose-note").textContent = "Gagal menyimpan. Coba lagi."; e.target.checked = !e.target.checked; }
});
function shift(dir) {
  const c = state.cursor;
  state.cursor = state.view === "week" ? addDays(c, 7 * dir) : new Date(c.getFullYear(), c.getMonth() + dir, 1);
  render();
}
$("#prev").addEventListener("click", () => shift(-1));
$("#next").addEventListener("click", () => shift(1));
$("#now").addEventListener("click", () => { state.cursor = new Date(); state.selected = ymd(new Date()); render(); });

/* ---------- form kegiatan ---------- */
$("#f-cat").innerHTML = CATS.map((c) => `<option>${c}</option>`).join("");
function openForm(ev) {
  state.editing = ev.id || null;
  $("#dlg-title").textContent = ev.id ? "Ubah kegiatan" : "Cek kegiatan";
  $("#f-title").value = ev.title || "";
  $("#f-date").value = ev.date || state.selected;
  $("#f-time").value = ev.time || "";
  $("#f-loc").value = ev.location || "";
  $("#f-cat").value = ev.category || "Pribadi";
  $("#f-dl").checked = !!ev.deadline;
  $("#f-del").hidden = !ev.id;
  $("#dlg").showModal();
}
$("#f-cancel").addEventListener("click", () => $("#dlg").close());
$("#f-del").addEventListener("click", async () => {
  if (!state.editing || !confirm("Hapus kegiatan ini?")) return;
  try { await deleteDoc(doc(db, "users", state.user.uid, "events", state.editing)); $("#dlg").close(); }
  catch { $("#compose-note").textContent = "Gagal menghapus. Coba lagi."; }
});
$("#ev-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {
    title: $("#f-title").value.trim(), date: $("#f-date").value, time: $("#f-time").value,
    location: $("#f-loc").value.trim(), category: $("#f-cat").value, deadline: $("#f-dl").checked,
  };
  if (!data.title || !data.date) return;
  try {
    if (state.editing) await updateDoc(doc(db, "users", state.user.uid, "events", state.editing), { ...data, notif: {} });
    else await addDoc(colRef(), { ...data, owner: state.profile, done: false, createdAt: Date.now() });
    state.selected = data.date;
    state.cursor = toDate(data.date);
    if (state.filter !== "Keduanya" && state.filter !== state.profile) state.filter = state.profile;
    $("#dlg").close();
    $("#sentence").value = "";
    $("#compose-note").textContent = "Tersimpan.";
  } catch { $("#compose-note").textContent = "Gagal menyimpan. Cek koneksi lalu coba lagi."; }
});

/* ---------- ketik kalimat ---------- */
let aiFail = "";
async function aiParse(text) {
  aiFail = "";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const token = await state.user.getIdToken();
    const r = await fetch("/api/parse", {
      method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text, today: ymd(new Date()) }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { aiFail = `kode ${r.status}${j.status ? "/" + j.status : ""} ${j.error || ""} ${j.detail || ""}`.trim(); return null; }
    if (!j?.title) { aiFail = "balasan kosong"; return null; }
    return j;
  } catch (e) { aiFail = e?.name === "AbortError" ? "waktu habis" : "tidak tersambung"; return null; } finally { clearTimeout(timer); }
}
$("#compose").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("#sentence").value.trim();
  if (!text) { $("#compose-note").textContent = "Tulis dulu kegiatannya."; return; }
  $("#compose-note").textContent = "Membaca kalimat...";
  const ai = await aiParse(text);
  $("#compose-note").textContent = ai ? "Dibaca AI. Cek lagi sebelum simpan." : `Dibaca otomatis (AI gagal: ${aiFail}). Cek lagi sebelum simpan.`;
  openForm(ai || parseSentence(text));
});
$("#manual").addEventListener("click", () => openForm({ date: state.selected, category: "Pribadi" }));


/* ---------- notulen ---------- */
$("#n-cat").innerHTML = CATS.map((c) => `<option>${c}</option>`).join("");
const noteOwner = (n) => (NAMES.includes(n.owner) ? n.owner : "Adit");
const notesSorted = () => [...state.notes].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
function renderNotes() {
  if (!state.user || !state.profile) return;
  const q = state.nq.trim().toLowerCase();
  const list = notesSorted().filter((n) => !q || `${n.title} ${n.text} ${n.category}`.toLowerCase().includes(q));
  $("#n-list").innerHTML = list.length ? list.map((n) => {
    const own = noteOwner(n), mine = own === state.profile;
    return `<details class="note-item">
      <summary>
        <div class="nt"><b>${esc(n.title)}</b> <span class="tag" style="background:${TAGBG[n.category] || TAGBG.Pribadi}">${esc(n.category)}</span></div>
        <div class="nm">${esc(longDate(n.date))} · ${own}</div>
        <div class="pv">${esc(n.text)}</div>
      </summary>
      <div class="note-body">${esc(n.text)}</div>
      ${mine ? `<button class="link small" type="button" data-nedit="${n.id}">Ubah</button>` : ""}
    </details>`;
  }).join("") : `<p class="empty">${state.notes.length ? "Tidak ada yang cocok." : "Belum ada catatan. Tekan + Baru."}</p>`;
}
$("#n-search").addEventListener("input", (e) => { state.nq = e.target.value; renderNotes(); });
function openNote(n) {
  state.nediting = n.id || null;
  $("#ndlg-title").textContent = n.id ? "Ubah catatan" : "Catatan baru";
  $("#n-title").value = n.title || "";
  $("#n-date").value = n.date || ymd(new Date());
  $("#n-cat").value = n.category || "Pribadi";
  $("#n-text").value = n.text || "";
  $("#n-del").hidden = !n.id;
  $("#ndlg").showModal();
}
$("#n-new").addEventListener("click", () => openNote({ category: "BEM" }));
$("#n-cancel").addEventListener("click", () => $("#ndlg").close());
$("#n-del").addEventListener("click", async () => {
  if (!state.nediting || !confirm("Hapus catatan ini?")) return;
  try { await deleteDoc(doc(db, "users", state.user.uid, "notes", state.nediting)); $("#ndlg").close(); }
  catch { alert("Gagal menghapus. Coba lagi."); }
});
$("#n-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = { title: $("#n-title").value.trim(), date: $("#n-date").value, category: $("#n-cat").value, text: $("#n-text").value.trim() };
  if (!data.title || !data.date || !data.text) return;
  try {
    if (state.nediting) await updateDoc(doc(db, "users", state.user.uid, "notes", state.nediting), data);
    else await addDoc(collection(db, "users", state.user.uid, "notes"), { ...data, owner: state.profile, createdAt: Date.now() });
    $("#ndlg").close();
  } catch { alert("Gagal menyimpan. Cek koneksi lalu coba lagi."); }
});
$("#n-ask").addEventListener("submit", async (e) => {
  e.preventDefault();
  const question = $("#n-q").value.trim();
  const box = $("#n-ans");
  if (!question) return;
  box.hidden = false;
  box.textContent = "Mencari di catatan...";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const token = await state.user.getIdToken();
    const notes = notesSorted().slice(0, 80).map((n) => ({ title: n.title, date: n.date, owner: noteOwner(n), category: n.category, text: n.text }));
    const r = await fetch("/api/ask", {
      method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ question, today: ymd(new Date()), notes }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { box.textContent = r.status === 404 ? "Fungsi tanya tidak ada di alamat ini. Buka lewat alamat Vercel." : `AI gagal menjawab (kode ${r.status}${j.status ? "/" + j.status : ""}). Coba lagi.`; return; }
    const shown = notes;
    const src = (j.sources || []).map((i) => shown[i - 1]).filter(Boolean).map((n) => `${n.title}, ${longDate(n.date)}`);
    box.innerHTML = "";
    box.append(document.createTextNode(j.answer));
    if (src.length) { const s = document.createElement("span"); s.className = "src"; s.textContent = "Sumber: " + src.join(" · "); box.append(s); }
  } catch (err) { box.textContent = err?.name === "AbortError" ? "Waktu habis. Coba lagi." : "Tidak tersambung. Cek koneksi."; }
  finally { clearTimeout(timer); }
});

/* ---------- pengingat (notifikasi) ---------- */
const PUSH_KEY = "jadwalku_push_token";
const pushNote = (t) => { $("#notif-note").textContent = t; };
let fgListening = false;

async function pushSupported() {
  try { return "serviceWorker" in navigator && "Notification" in window && (await isSupported()); } catch { return false; }
}
const savedToken = () => { try { return localStorage.getItem(PUSH_KEY); } catch { return null; } };
const setSavedToken = (t) => { try { if (t) localStorage.setItem(PUSH_KEY, t); else localStorage.removeItem(PUSH_KEY); } catch { /* abaikan */ } };

function refreshPushUI() {
  const on = !!savedToken() && "Notification" in window && Notification.permission === "granted";
  $("#notif").textContent = on ? "Matikan pengingat" : "Nyalakan pengingat";
  $("#notif-test").hidden = !on;
}

async function listenForeground(reg) {
  if (fgListening) return;
  fgListening = true;
  onMessage(getMessaging(app), (p) => {
    const n = p.notification || {};
    reg.showNotification(n.title || "Orbit", { body: n.body || "", tag: p.messageId });
  });
}

async function enablePush() {
  if (!VAPID_KEY) { pushNote("Kunci VAPID belum diisi di firebase-config.js."); return; }
  if (!(await pushSupported())) { pushNote("Browser ini belum mendukung notifikasi web."); return; }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") { pushNote("Izin ditolak. Izinkan notifikasi lewat ikon gembok di Chrome, lalu coba lagi."); return; }
  const reg = await navigator.serviceWorker.register("./firebase-messaging-sw.js");
  await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) { pushNote("Gagal mengambil token notifikasi."); return; }
  await setDoc(doc(db, "users", state.user.uid, "tokens", token), {
    token, profile: state.profile, updatedAt: Date.now(), ua: navigator.userAgent.slice(0, 120),
  });
  setSavedToken(token);
  await listenForeground(reg);
  pushNote("Pengingat hidup di HP ini: 1 jam, 30 menit, dan 10 menit sebelum kegiatan.");
}

async function disablePush() {
  const token = savedToken();
  try {
    if (token) await deleteDoc(doc(db, "users", state.user.uid, "tokens", token));
    await deleteToken(getMessaging(app));
  } catch { /* abaikan */ }
  setSavedToken(null);
  pushNote("Pengingat dimatikan di HP ini.");
}

$("#notif").addEventListener("click", async () => {
  pushNote("");
  try {
    if (savedToken() && Notification.permission === "granted") await disablePush();
    else await enablePush();
  } catch { pushNote("Gagal mengatur pengingat. Coba lagi."); }
  refreshPushUI();
});

$("#notif-test").addEventListener("click", async () => {
  pushNote("Mengirim tes...");
  try {
    const idToken = await state.user.getIdToken();
    const r = await fetch("/api/notify", { method: "POST", headers: { Authorization: `Bearer ${idToken}` } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) pushNote(j.sent ? "Tes terkirim. Cek notifikasi HP." : "Belum ada HP yang terdaftar.");
    else if (r.status === 501) pushNote("Server pengingat belum disetel (FIREBASE_SERVICE_ACCOUNT).");
    else if (r.status === 404) pushNote("Fungsi pengingat tidak ada di alamat ini. Buka lewat alamat Vercel.");
    else pushNote("Tes gagal (kode " + r.status + ").");
  } catch { pushNote("Tes gagal. Cek koneksi."); }
});

(async () => {
  if (savedToken() && (await pushSupported()) && Notification.permission === "granted") {
    try { await listenForeground(await navigator.serviceWorker.register("./firebase-messaging-sw.js")); } catch { /* abaikan */ }
  }
  refreshPushUI();
})();

render();
