export const CATS = ["Kuliah", "BEM", "Kerja web", "Pribadi"];

const KW = [
  ["BEM", /\b(bem|rapat|proker|kementerian|lpj|organisasi|kopma|pmii|rayon|kabinet|musyawarah|raker|kharisma|komipa)\b/i],
  ["Kuliah", /\b(kuliah|kelas|tugas|praktikum|prak|uts|uas|dosen|kuis|skripsi|seminar|responsi|asistensi)\b/i],
  ["Kerja web", /\b(web|website|klien|client|editing|edit|desain|landing|upwork|deploy|video)\b/i],
];

const DAYS = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6 };
const MONTHS = {
  januari: 0, jan: 0, februari: 1, feb: 1, maret: 2, mar: 2, april: 3, apr: 3, mei: 4,
  juni: 5, jun: 5, juli: 6, jul: 6, agustus: 7, agu: 7, agt: 7, september: 8, sep: 8,
  oktober: 9, okt: 9, november: 10, nov: 10, desember: 11, des: 11,
};
const MON_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");

export const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function guessCategory(text) {
  for (const [cat, re] of KW) if (re.test(text)) return cat;
  return "Pribadi";
}

export function parseSentence(text, now = new Date()) {
  let s = " " + String(text || "").trim() + " ";
  const out = { title: "", date: "", time: "", location: "", category: "Pribadi", deadline: false };
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const cut = (m) => { s = s.slice(0, m.index) + " " + s.slice(m.index + m[0].length); };

  out.deadline = /\b(deadline|dl|batas akhir)\b/i.test(s);

  // jam
  let m = s.match(/\b(?:jam|pukul|pkl)\.?\s*(\d{1,2})(?:[.:](\d{2}))?\s*(pagi|siang|sore|malam)?/i);
  if (!m) m = s.match(/\b(\d{1,2})[.:](\d{2})\s*(pagi|siang|sore|malam)?(?!\d)/i);
  if (m) {
    let h = +m[1];
    const mi = +(m[2] || 0);
    const per = (m[3] || "").toLowerCase();
    if (per === "malam") { if (h === 12) h = 0; else if (h < 12 && h >= 5) h += 12; }
    else if (per === "sore" && h < 12) h += 12;
    else if (per === "siang" && h >= 1 && h <= 4) h += 12;
    if (h <= 23 && mi <= 59) { out.time = `${pad(h)}:${pad(mi)}`; cut(m); }
  }

  // tanggal
  let d = null;
  if ((m = s.match(/\bhari ini\b/i))) { d = base; cut(m); }
  else if ((m = s.match(/\bbesok\b/i))) { d = addDays(base, 1); cut(m); }
  else if ((m = s.match(/\blusa\b/i))) { d = addDays(base, 2); cut(m); }
  else if ((m = s.match(/\bkemarin\b/i))) { d = addDays(base, -1); cut(m); }
  else if ((m = s.match(/\bminggu depan\b/i))) { d = addDays(base, 7); cut(m); }
  else if ((m = s.match(new RegExp(`\\b(?:tanggal|tgl)?\\s*(\\d{1,2})\\s+(${MON_RE})\\b(?:\\s+(\\d{4}))?`, "i")))) {
    const day = +m[1], mon = MONTHS[m[2].toLowerCase()];
    let yr = m[3] ? +m[3] : base.getFullYear();
    d = new Date(yr, mon, day);
    if (!m[3] && d < base) d = new Date(yr + 1, mon, day);
    cut(m);
  } else if ((m = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    let yr = m[3] ? +m[3] : base.getFullYear();
    if (yr < 100) yr += 2000;
    d = new Date(yr, +m[2] - 1, +m[1]);
    if (!m[3] && d < base) d = new Date(yr + 1, +m[2] - 1, +m[1]);
    cut(m);
  } else if ((m = s.match(/\b(?:tanggal|tgl)\s+(\d{1,2})\b/i))) {
    d = new Date(base.getFullYear(), base.getMonth(), +m[1]);
    if (d < base) d = new Date(base.getFullYear(), base.getMonth() + 1, +m[1]);
    cut(m);
  } else if ((m = s.match(/\b(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)\b(\s+depan)?/i))) {
    const target = DAYS[m[1].toLowerCase()];
    let delta = (target - base.getDay() + 7) % 7;
    if (delta === 0) delta = 7;
    d = addDays(base, delta);
    cut(m);
  }
  out.date = ymd(d || base);

  // lokasi
  m = s.match(/\s(?:di|ke|@)\s+(.+?)\s*$/i);
  if (m && m.index > 0 && s.slice(0, m.index).trim()) {
    out.location = m[1].replace(/[.,;]+$/, "").trim();
    s = s.slice(0, m.index);
  }

  // judul
  let title = s
    .replace(/^\s*(tolong|ingatkan( aku)?|catat|jadwalkan|tambah(kan)?( kegiatan)?)\s+/i, "")
    .replace(/\b(pada|pd|tanggal|tgl|hari|jam|pukul|pkl)\s*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "");
  if (!title) title = "Kegiatan";
  out.title = title.charAt(0).toUpperCase() + title.slice(1);
  out.category = guessCategory(text);
  return out;
}
