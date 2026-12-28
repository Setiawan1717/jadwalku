// Lapisan data DEMO: hanya memori. Tidak boleh mengimpor atau memanggil apa pun yang
// menyentuh jaringan, database, atau penyimpanan browser.
import { ymd } from "../../parser.js";

const addDays = (n) => { const t = new Date(); return ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() + n)); };

function sampleEvents([a, b]) {
  const mk = (i, date, time, title, location, category, owner, extra = {}) =>
    ({ id: `contoh-${i}`, date, time, title, location, category, owner, deadline: false, done: false, ...extra });
  return [
    mk(1, addDays(0), "08:30", "Kuliah Fisika Dasar", "Gedung C3", "Kuliah", a),
    mk(2, addDays(0), "19:00", "Rapat panitia", "Sekretariat", "BEM", b),
    mk(3, addDays(1), "15:30", "Revisi desain website klien", "", "Kerja web", a),
    mk(4, addDays(2), "10:00", "Kumpul laporan praktikum", "", "Kuliah", a, { deadline: true }),
    mk(5, addDays(4), "", "Belanja bulanan", "", "Pribadi", b),
  ];
}

function sampleNotes([a, b]) {
  const mk = (i, date, title, category, owner, text) => ({ id: `catatan-${i}`, date, title, category, owner, text, createdAt: i });
  return [
    mk(1, addDays(-1), "Rapat panitia seminar", "BEM", b, "Pemateri: Bu Sinta.\nAula dipesan pukul 08.00.\nKonsumsi 60 kotak."),
    mk(2, addDays(-3), "Catatan kuliah Fisika", "Kuliah", a, "Kuis minggu depan: bab gerak lurus."),
    mk(3, addDays(-5), "Permintaan klien", "Kerja web", a, "Warna utama diganti hijau.\nTambah halaman galeri."),
  ];
}

function table(rows) {
  const listeners = new Set();
  let n = 0;
  const emit = () => listeners.forEach((cb) => cb(rows.map((r) => ({ ...r }))));
  return {
    subscribe(cb) { listeners.add(cb); emit(); return () => listeners.delete(cb); },
    async add(v) { rows.push({ ...v, id: `baru-${++n}` }); emit(); },
    async update(id, v) { const r = rows.find((x) => x.id === id); if (r) Object.assign(r, v); emit(); },
    async remove(id) { const i = rows.findIndex((x) => x.id === id); if (i >= 0) rows.splice(i, 1); emit(); },
  };
}

export function createMemoryData({ names, onLocked }) {
  const events = table(sampleEvents(names));
  const notes = table(sampleNotes(names));
  return {
    savedText: "Ditambahkan. Ini demo, jadi tidak disimpan.",
    renderAfterSave: true,
    subscribeEvents: (next) => events.subscribe(next),
    subscribeNotes: (next) => notes.subscribe(next),
    addEvent: events.add,
    updateEvent: events.update,
    deleteEvent: events.remove,
    addNote: notes.add,
    updateNote: notes.update,
    deleteNote: notes.remove,
    parse: async () => ({}), // selalu pakai pembaca kalimat bawaan
    locked: onLocked, // fitur khusus versi asli (AI, pengingat)
    push: null,
  };
}
