// Alat tampilan bersama. Tidak boleh berisi akses jaringan atau penyimpanan.
import { CATS, ymd } from "../parser.js";

export const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const HARI_S = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export const TAGBG = { Kuliah: "#B5D4F4", BEM: "#CECBF6", "Kerja web": "#9FE1CB", Pribadi: "#F5C4B3" };
export const DOT = { Kuliah: "#378ADD", BEM: "#7F77DD", "Kerja web": "#1D9E75", Pribadi: "#D85A30" };
export const OWNER_COLORS = ["#8FD3F4", "#F4B6CF"];

export const toDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const startOfWeek = (d) => addDays(d, -((d.getDay() + 6) % 7));
export const longDate = (s) => { const d = toDate(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`; };
export const diffDays = (a, b) => Math.round((toDate(a) - toDate(b)) / 86400000);
export const byTime = (a, b) => (a.date + (a.time || "99:99")).localeCompare(b.date + (b.time || "99:99"));
export const byNewest = (a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0);
export const tagHtml = (cat) => `<span class="tag" style="background:${TAGBG[cat] || TAGBG.Pribadi}">${esc(cat)}</span>`;
export const eventLabel = (e) => `${e.deadline ? "<b>[DL] </b>" : ""}${esc(e.title)}${e.location ? `<span class="loc">${esc(e.location)}</span>` : ""}`;

/* Isi dan baca dialog kegiatan serta catatan. */
export function initDialogs(names) {
  const cats = CATS.map((c) => `<option>${c}</option>`).join("");
  $("#f-cat").innerHTML = cats;
  $("#n-cat").innerHTML = cats;
  const owners = names.map((n) => `<option>${n}</option>`).join("");
  $("#f-owner").innerHTML = owners;
  $("#n-owner").innerHTML = owners;
  $("#f-cancel").addEventListener("click", () => $("#dlg").close());
  $("#n-cancel").addEventListener("click", () => $("#ndlg").close());
}

export function showEventForm(ev, fallbackDate) {
  $("#dlg-title").textContent = ev.id ? "Ubah kegiatan" : "Cek kegiatan";
  $("#f-title").value = ev.title || "";
  $("#f-date").value = ev.date || fallbackDate;
  $("#f-time").value = ev.time || "";
  $("#f-loc").value = ev.location || "";
  $("#f-cat").value = ev.category || "Pribadi";
  $("#f-dl").checked = !!ev.deadline;
  $("#f-del").hidden = !ev.id;
  $("#dlg").showModal();
}
export const readEventForm = () => ({
  title: $("#f-title").value.trim(), date: $("#f-date").value, time: $("#f-time").value,
  location: $("#f-loc").value.trim(), category: $("#f-cat").value, deadline: $("#f-dl").checked,
});

export function showNoteForm(n) {
  $("#ndlg-title").textContent = n.id ? "Ubah catatan" : "Catatan baru";
  $("#n-title").value = n.title || "";
  $("#n-date").value = n.date || ymd(new Date());
  $("#n-cat").value = n.category || "Pribadi";
  $("#n-text").value = n.text || "";
  $("#n-del").hidden = !n.id;
  $("#ndlg").showModal();
}
export const readNoteForm = () => ({ title: $("#n-title").value.trim(), date: $("#n-date").value, category: $("#n-cat").value, text: $("#n-text").value.trim() });
