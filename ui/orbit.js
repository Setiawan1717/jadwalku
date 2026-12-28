// Pengendali tampilan jadwal + notulen, dipakai mode biasa dan demo.
// Semua akses data lewat objek `data` (lihat lib/data/). File ini tidak boleh mengakses jaringan atau penyimpanan.
import { parseSentence, ymd, pad } from "../parser.js";
import {
  $, esc, BULAN, HARI, HARI_S, DOT, OWNER_COLORS, toDate, addDays, startOfWeek, longDate, diffDays,
  byTime, byNewest, tagHtml, eventLabel, initDialogs, showEventForm, readEventForm, showNoteForm, readNoteForm,
} from "./common.js";
import { profileMarkup, appMarkup, dialogsMarkup } from "./template.js";

export function createOrbit({ data, names, profileStore, onLogout }) {
  const NAMES = names;
  const ownBg = { [names[0]]: OWNER_COLORS[0], [names[1]]: OWNER_COLORS[1] };
  const ownerOf = (e) => (NAMES.includes(e.owner) ? e.owner : NAMES[0]);
  const noteOwner = ownerOf;

  $("#profile").innerHTML = profileMarkup(names);
  $("#app").innerHTML = appMarkup(names);
  document.body.insertAdjacentHTML("beforeend", dialogsMarkup);
  initDialogs(names);

  const state = { signedIn: false, events: [], notes: [], pane: "jadwal", unsubs: [], nediting: null, nq: "", view: "month", cursor: new Date(), selected: ymd(new Date()), editing: null, profile: profileStore.load(), filter: "Keduanya" };

  function screens() {
    const u = state.signedIn;
    if ($("#login")) $("#login").hidden = u;
    $("#profile").hidden = !(u && !state.profile);
    $("#app").hidden = !(u && state.profile);
  }

  function setSignedIn(on) {
    state.signedIn = on;
    state.unsubs.forEach((stop) => stop());
    state.unsubs = [];
    screens();
    if (!on) { state.events = []; state.notes = []; return; }
    state.unsubs.push(data.subscribeNotes((notes) => { state.notes = notes; renderNotes(); }));
    state.unsubs.push(data.subscribeEvents(
      (events) => { state.events = events; render(); },
      () => { $("#compose-note").textContent = "Gagal memuat data. Cek aturan Firestore dan koneksi."; },
    ));
    render();
  }

  /* ---------- data ---------- */
  const visible = () => (state.filter === "Keduanya" ? state.events : state.events.filter((e) => ownerOf(e) === state.filter));
  const eventsOn = (s) => visible().filter((e) => e.date === s).sort(byTime);

  /* ---------- render ---------- */
  function render() {
    if (!state.signedIn || !state.profile) return;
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
    const label = eventLabel(e);
    const tag = tagHtml(e.category);
    return `<div class="row ${e.done ? "done" : ""}">
      <input type="checkbox" data-done="${e.id}" ${e.done ? "checked" : ""} ${mine ? "" : "disabled"} aria-label="Tandai selesai: ${esc(e.title)}">
      <span class="ow" style="background:${ownBg[own]}" title="${own}">${own[0]}</span>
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
    else if (t.dataset.profile) { state.profile = t.dataset.profile; state.filter = "Keduanya"; profileStore.save(state.profile); screens(); render(); }
    else if (t.dataset.filter) { state.filter = t.dataset.filter; render(); }
    else if (t.dataset.view) { state.view = t.dataset.view; render(); }
    else if (t.dataset.day) { state.selected = t.dataset.day; render(); }
    else if (t.dataset.edit) { const ev = state.events.find((x) => x.id === t.dataset.edit); if (ev) openForm(ev); }
  });
  document.addEventListener("change", async (e) => {
    const id = e.target?.dataset?.done;
    if (!id) return;
    try { await data.updateEvent(id, { done: e.target.checked }); }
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
  $("#logout").addEventListener("click", onLogout);
  $("#logout2").addEventListener("click", onLogout);
  $("#switch").addEventListener("click", () => { state.profile = null; profileStore.save(null); screens(); });

  /* ---------- form kegiatan ---------- */
  function openForm(ev) {
    state.editing = ev.id || null;
    showEventForm(ev, state.selected);
  }
  $("#f-del").addEventListener("click", async () => {
    if (!state.editing || !confirm("Hapus kegiatan ini?")) return;
    try { await data.deleteEvent(state.editing); $("#dlg").close(); }
    catch { $("#compose-note").textContent = "Gagal menghapus. Coba lagi."; }
  });
  $("#ev-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const values = readEventForm();
    if (!values.title || !values.date) return;
    try {
      if (state.editing) await data.updateEvent(state.editing, { ...values, notif: {} });
      else await data.addEvent({ ...values, owner: state.profile, done: false, createdAt: Date.now() });
      state.selected = values.date;
      state.cursor = toDate(values.date);
      if (state.filter !== "Keduanya" && state.filter !== state.profile) state.filter = state.profile;
      $("#dlg").close();
      $("#sentence").value = "";
      $("#compose-note").textContent = data.savedText;
      if (data.renderAfterSave) render(); // data asli digambar ulang lewat snapshot Firestore
    } catch { $("#compose-note").textContent = "Gagal menyimpan. Cek koneksi lalu coba lagi."; }
  });

  /* ---------- ketik kalimat ---------- */
  $("#compose").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("#sentence").value.trim();
    if (!text) { $("#compose-note").textContent = "Tulis dulu kegiatannya."; return; }
    $("#compose-note").textContent = "Membaca kalimat...";
    const { event, fail } = await data.parse(text);
    $("#compose-note").textContent = event ? "Dibaca AI. Cek lagi sebelum simpan." : `Dibaca otomatis${fail ? ` (AI gagal: ${fail})` : ""}. Cek lagi sebelum simpan.`;
    openForm(event || parseSentence(text));
  });
  $("#manual").addEventListener("click", () => openForm({ date: state.selected, category: "Pribadi" }));

  /* ---------- notulen ---------- */
  function renderNotes() {
    if (!state.signedIn || !state.profile) return;
    const q = state.nq.trim().toLowerCase();
    const list = [...state.notes].sort(byNewest).filter((n) => !q || `${n.title} ${n.text} ${n.category}`.toLowerCase().includes(q));
    $("#n-list").innerHTML = list.length ? list.map((n) => {
      const own = noteOwner(n), mine = own === state.profile;
      return `<details class="note-item">
        <summary>
          <div class="nt"><b>${esc(n.title)}</b> ${tagHtml(n.category)}</div>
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
    showNoteForm(n);
  }
  $("#n-new").addEventListener("click", () => openNote({ category: "BEM" }));
  $("#n-del").addEventListener("click", async () => {
    if (!state.nediting || !confirm("Hapus catatan ini?")) return;
    try { await data.deleteNote(state.nediting); $("#ndlg").close(); }
    catch { alert("Gagal menghapus. Coba lagi."); }
  });
  $("#n-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const values = readNoteForm();
    if (!values.title || !values.date || !values.text) return;
    try {
      if (state.nediting) await data.updateNote(state.nediting, values);
      else await data.addNote({ ...values, owner: state.profile, createdAt: Date.now() });
      $("#ndlg").close();
    } catch { alert("Gagal menyimpan. Cek koneksi lalu coba lagi."); }
  });
  $("#n-ask").addEventListener("submit", async (e) => {
    e.preventDefault();
    const question = $("#n-q").value.trim();
    const box = $("#n-ans");
    if (!question) return;
    if (data.locked) return data.locked();
    box.hidden = false;
    box.textContent = "Mencari di catatan...";
    const notes = [...state.notes].sort(byNewest).slice(0, 80).map((n) => ({ title: n.title, date: n.date, owner: noteOwner(n), category: n.category, text: n.text }));
    const res = await data.ask(question, notes);
    if (res.error) { box.textContent = res.error; return; }
    const src = (res.sources || []).map((i) => notes[i - 1]).filter(Boolean).map((n) => `${n.title}, ${longDate(n.date)}`);
    box.innerHTML = "";
    box.append(document.createTextNode(res.answer));
    if (src.length) { const s = document.createElement("span"); s.className = "src"; s.textContent = "Sumber: " + src.join(" · "); box.append(s); }
  });

  /* ---------- pengingat (notifikasi) ---------- */
  const pushNote = (t) => { $("#notif-note").textContent = t; };
  function refreshPushUI() {
    const on = !!data.push?.isOn();
    $("#notif").textContent = on ? "Matikan pengingat" : "Nyalakan pengingat";
    $("#notif-test").hidden = !on;
  }
  $("#notif").addEventListener("click", async () => {
    if (data.locked) return data.locked();
    pushNote("");
    try {
      pushNote(data.push.isOn() ? await data.push.disable() : await data.push.enable(state.profile));
    } catch { pushNote("Gagal mengatur pengingat. Coba lagi."); }
    refreshPushUI();
  });
  $("#notif-test").addEventListener("click", async () => {
    pushNote("Mengirim tes...");
    pushNote(await data.push.test());
  });
  (async () => {
    try { await data.push?.resume(); } catch { /* abaikan */ }
    refreshPushUI();
  })();

  return { setSignedIn };
}
