// Panel admin (/admin). Tidak ada data sebelum server menerima password.
import { $, esc, OWNER_COLORS, longDate, byTime, byNewest, tagHtml, eventLabel, initDialogs, showEventForm, readEventForm, showNoteForm, readNoteForm } from "./ui/common.js";
import { dialogsMarkup } from "./ui/template.js";
import { adminData as data } from "./lib/data/admin.js";
import { ymd } from "./parser.js";

const NAMES = ["Adit", "Jara"];
const state = { tab: "events", events: [], notes: [], devices: [], editing: null };

document.body.insertAdjacentHTML("beforeend", dialogsMarkup);
initDialogs(NAMES);
$("#f-owner-wrap").hidden = false;
$("#n-owner-wrap").hidden = false;

function showGate(message = "") {
  state.events = []; state.notes = []; state.devices = [];
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("#admin-list").innerHTML = "";
  $("#panel").hidden = true;
  $("#gate").hidden = false;
  $("#gate-err").textContent = message;
}

const errorText = (err) => {
  const i = err.info || {};
  if (i.error === "salah") return `Kata sandi salah. Sisa ${i.left} percobaan.`;
  if (i.error === "diblokir") return `Terlalu banyak percobaan salah. Coba lagi dalam ${i.minutes} menit.`;
  if (i.error === "belum-disetel") return "ADMIN_PASSWORD belum disetel di Vercel (minimal 8 karakter).";
  if (i.error === "no-service-account") return "FIREBASE_SERVICE_ACCOUNT belum disetel di Vercel.";
  if (i.error === "pendek") return "Password baru minimal 8 karakter.";
  if (err.status === 0) return "Tidak tersambung. Cek koneksi.";
  return "Gagal. Coba lagi.";
};

async function refresh() {
  const res = await data.list();
  Object.assign(state, res);
  $("#gate").hidden = true;
  $("#panel").hidden = false;
  render();
}

// Jalankan perubahan lalu muat ulang data. Sesi habis -> kembali ke layar password.
async function run(action) {
  $("#admin-msg").textContent = "";
  try { await action(); await refresh(); return true; }
  catch (err) {
    if (err.info?.error === "login") showGate("Sesi berakhir. Masuk lagi.");
    else { $("#admin-msg").textContent = errorText(err); alert(errorText(err)); }
    return false;
  }
}

const who = (o) => { const i = Math.max(0, NAMES.indexOf(o)); return `<span class="ow" style="background:${OWNER_COLORS[i]}" title="${NAMES[i]}">${NAMES[i][0]}</span>`; };
const acts = (kind, id, canEdit = true) => `<span class="acts">${canEdit ? `<button class="link small" type="button" data-act="edit-${kind}" data-id="${esc(id)}">Ubah</button>` : ""}<button class="link small danger" type="button" data-act="del-${kind}" data-id="${esc(id)}">Hapus</button></span>`;

const lists = {
  events: () => [...state.events].sort(byTime).reverse().map((e) => `<div class="row">${who(e.owner)}<span class="time">${esc(e.time || "--:--")}</span><span class="main static">${tagHtml(e.category)}${eventLabel(e)}<span class="loc">${esc(e.date ? longDate(e.date) : "")}${e.done ? " · selesai" : ""}</span></span>${acts("event", e.id)}</div>`),
  notes: () => [...state.notes].sort(byNewest).map((n) => `<div class="row">${who(n.owner)}<span class="main static">${tagHtml(n.category)}${esc(n.title)}<span class="loc">${esc(n.date ? longDate(n.date) : "")}</span></span>${acts("note", n.id)}</div>`),
  devices: () => state.devices.map((d) => `<div class="row">${who(d.profile)}<span class="main static">${esc(d.ua || "HP tanpa nama")}<span class="loc">${d.updatedAt ? "Didaftarkan " + esc(longDate(ymd(new Date(d.updatedAt)))) : ""}</span></span>${acts("device", d.id, false)}</div>`),
};

function render() {
  $("#count-events").textContent = state.events.length;
  $("#count-notes").textContent = state.notes.length;
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === state.tab)));
  $("#admin-list").innerHTML = lists[state.tab]().join("") || `<p class="empty">Kosong.</p>`;
  $("#admin-add").hidden = state.tab === "devices";
  $("#admin-add").textContent = state.tab === "notes" ? "+ Tambah catatan" : "+ Tambah kegiatan";
}

function openEvent(ev) {
  state.editing = ev.id || null;
  showEventForm(ev, ymd(new Date()));
  $("#dlg-title").textContent = ev.id ? "Ubah kegiatan" : "Kegiatan baru";
  $("#f-owner").value = NAMES.includes(ev.owner) ? ev.owner : NAMES[0];
}
function openNote(n) {
  state.editing = n.id || null;
  showNoteForm(n);
  $("#n-owner").value = NAMES.includes(n.owner) ? n.owner : NAMES[0];
}

document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-tab],[data-act]");
  if (!t) return;
  if (t.dataset.tab) { state.tab = t.dataset.tab; return render(); }
  const { act, id } = t.dataset;
  if (act === "edit-event") openEvent(state.events.find((x) => x.id === id) || {});
  else if (act === "edit-note") openNote(state.notes.find((x) => x.id === id) || {});
  else if (act === "del-event" && confirm("Hapus kegiatan ini?")) await run(() => data.deleteEvent(id));
  else if (act === "del-note" && confirm("Hapus catatan ini?")) await run(() => data.deleteNote(id));
  else if (act === "del-device" && confirm("Hapus HP ini dari daftar pengingat?")) await run(() => data.deleteDevice(id));
});
$("#admin-add").addEventListener("click", () => (state.tab === "notes" ? openNote({ category: "BEM" }) : openEvent({ category: "Pribadi" })));

$("#ev-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const values = { ...readEventForm(), owner: $("#f-owner").value };
  if (!values.title || !values.date) return;
  if (await run(() => (state.editing ? data.updateEvent(state.editing, values) : data.addEvent(values)))) $("#dlg").close();
});
$("#n-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const values = { ...readNoteForm(), owner: $("#n-owner").value };
  if (!values.title || !values.date || !values.text) return;
  if (await run(() => (state.editing ? data.updateNote(state.editing, values) : data.addNote(values)))) $("#ndlg").close();
});
$("#f-del").addEventListener("click", async () => { if (confirm("Hapus kegiatan ini?") && await run(() => data.deleteEvent(state.editing))) $("#dlg").close(); });
$("#n-del").addEventListener("click", async () => { if (confirm("Hapus catatan ini?") && await run(() => data.deleteNote(state.editing))) $("#ndlg").close(); });

$("#gate-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#gate-err").textContent = "";
  try {
    await data.login($("#gate-pass").value);
    $("#gate-pass").value = "";
    await refresh();
  } catch (err) { $("#gate-err").textContent = errorText(err); }
});
$("#admin-logout").addEventListener("click", async () => {
  try { await data.logout(); showGate(); }
  catch { alert("Gagal keluar. Cek koneksi."); }
});

$("#pw-open").addEventListener("click", () => { $("#pw-form").reset(); $("#pw-err").textContent = ""; $("#pwdlg").showModal(); });
$("#pw-cancel").addEventListener("click", () => $("#pwdlg").close());
$("#pw-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("#pw-new").value !== $("#pw-again").value) { $("#pw-err").textContent = "Ulangan password tidak sama."; return; }
  try {
    await data.changePassword($("#pw-now").value, $("#pw-new").value);
    $("#pwdlg").close();
    $("#admin-msg").textContent = "Password sudah diganti.";
  } catch (err) {
    if (err.info?.error === "login") showGate("Sesi berakhir. Masuk lagi.");
    else $("#pw-err").textContent = errorText(err);
  }
});

// Sudah punya sesi (misalnya setelah muat ulang)? Server yang menentukan.
refresh().catch(() => showGate());
