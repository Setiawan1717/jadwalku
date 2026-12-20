/* Pembaca kalimat jadwal (cadangan tanpa AI). Bahasa Indonesia sehari-hari. */
(function (root) {
  const DAYS = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, sabtu: 6 };
  const MONTHS = { januari: 1, jan: 1, februari: 2, feb: 2, pebruari: 2, maret: 3, mar: 3, april: 4, apr: 4, mei: 5, juni: 6, jun: 6, juli: 7, jul: 7, agustus: 8, agu: 8, agt: 8, ags: 8, september: 9, sep: 9, sept: 9, oktober: 10, okt: 10, november: 11, nov: 11, nopember: 11, desember: 12, des: 12 };
  const NUMW = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, duabelas: 12, setengah: 0.5 };
  const pad = n => String(n).padStart(2, '0');
  const ymd = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
  const toUTC = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const fromUTC = t => ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  const addDays = (s, n) => { const t = toUTC(s); t.setUTCDate(t.getUTCDate() + n); return fromUTC(t); };
  const addMonths = (s, n) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, last)); return fromUTC(t); };
  const dowOf = s => toUTC(s).getUTCDay();
  const num = v => (v in NUMW ? NUMW[v] : parseFloat(String(v).replace(',', '.')));

  const DAYRX = 'senin|selasa|rabu|kamis|jum\'?at|jumaat|sabtu|ahad|minggu';
  const MONRX = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
  const STOP = 'jam|pukul|pkl|sama|bareng|bersama|dengan|untuk|buat|besok|besuk|nanti|lusa|tanggal|tgl|pada|sampai|sampe|hingga|selama|hari|minggu|senin|selasa|rabu|kamis|jumat|sabtu|pagi|siang|sore|malam|malem|catatan|bawa|soal|tentang|bahas|terus|trus|lalu|habis|abis|setelah';

  const CATS = [
    ['ibadah', /\b(sholat|shalat|salat|ngaji|kajian|jumatan|tarawih|misa|ibadah|pengajian)\b/i],
    ['kuliah', /\b(kuliah|kelas|praktikum|dosen|kampus|ujian|uts|uas|kuis|bimbingan|skripsi|seminar|asistensi|tugas)\b/i],
    ['rapat', /\b(rapat|meeting|meet|rapat|koordinasi|evaluasi|musyawarah|briefing|diskusi|kumpul organisasi|bem|kopma|pmii|hima)\b/i],
    ['kerja', /\b(kerja|klien|client|project|proyek|deadline|ngoding|coding|edit|ngedit|shopeefood|ngojek|narik|ngajar|les|tutor)\b/i],
    ['olahraga', /\b(olahraga|lari|jogging|gym|futsal|badminton|renang|sepeda|basket|voli|senam)\b/i],
    ['nongkrong', /\b(ngopi|nongkrong|ngobrol|makan|nonton|main|jalan|ketemu|kopi|cafe|kafe|warung|mall|date|kencan)\b/i],
    ['pribadi', /\b(dokter|potong rambut|cukur|belanja|laundry|bayar|servis|service|bengkel|tidur|istirahat|pulang)\b/i],
  ];

  function hour12(h, min, period, hasPeriod) {
    if (period) {
      if (period === 'pagi' || period === 'subuh') { if (h === 12) h = 0; }
      else if (period === 'siang') { if (h >= 1 && h <= 5) h += 12; }
      else if (period === 'sore') { if (h < 12) h += 12; }
      else if (period === 'malam') { if (h === 12) h = 0; else if (h >= 5 && h < 12) h += 12; }
      else if (period === 'dini') { if (h === 12) h = 0; }
    } else if (!hasPeriod && h >= 1 && h <= 5) {
      h += 12; // "jam 3" tanpa keterangan biasanya sore
    }
    return h;
  }

  function cap(s) {
    if (!s) return s;
    if (s !== s.toLowerCase()) return s; // pengguna sudah menulis huruf besar sendiri
    return s.replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  }

  function parse(text, now) {
    // now: {y,m,d,h,min} dalam zona waktu pengguna
    const today = ymd(now.y, now.m, now.d);
    let w = ' ' + String(text || '').replace(/\s+/g, ' ').trim() + ' ';
    const out = { title: '', date: today, start: '', end: '', location: '', with: '', notes: '', category: 'lainnya', guessed: [] };
    let dateSet = false;
    const cut = (rx, fn) => { let found = false; w = w.replace(rx, (...a) => { found = true; const r = fn ? fn(...a) : undefined; return r === undefined ? ' ' : r; }); return found; };

    // Catatan eksplisit
    cut(/\s(?:catatan|note|ket|keterangan)\s*[:\-]\s*(.+)$/i, (m, n) => { out.notes = n.trim(); });
    cut(/[,;]?\s(?:jangan lupa\s+)?(bawa\s+[^,.;]+)/i, (m, n) => { out.notes = (out.notes ? out.notes + '; ' : '') + n.trim(); });

    // ---------- Tanggal ----------
    cut(/\s(\d{1,2}|satu|dua|tiga|empat|lima|enam|tujuh)\s+(hari|minggu|pekan|bulan)\s+(lagi|ke ?depan)\b/i, (m, n, u) => {
      const k = num(n.toLowerCase());
      out.date = /bulan/i.test(u) ? addMonths(today, k) : addDays(today, /hari/i.test(u) ? k : 7 * k);
      dateSet = true;
    });
    if (!dateSet) cut(new RegExp(/\s(?:(?:tanggal|tgl)\.?\s*)?(\d{1,2})\s+(MON)\.?(?:\s+(\d{4}))?(?=\W)/.source.replace('MON', MONRX), 'i'), (m, d, mo, y) => {
      const mm = MONTHS[mo.toLowerCase()];
      let yy = y ? +y : now.y;
      let s = ymd(yy, mm, +d);
      if (!y && s < today) s = ymd(yy + 1, mm, +d);
      out.date = s; dateSet = true;
    });
    if (!dateSet) cut(/\s(?:(?:tanggal|tgl)\.?\s*)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\W)/i, (m, d, mo, y) => {
      let yy = y ? (+y < 100 ? 2000 + +y : +y) : now.y;
      let s = ymd(yy, +mo, +d);
      if (!y && s < today) s = ymd(yy + 1, +mo, +d);
      out.date = s; dateSet = true;
    });
    if (!dateSet) cut(/\s(?:tanggal|tgl)\.?\s*(\d{1,2})(?=\W)/i, (m, d) => {
      let s = ymd(now.y, now.m, +d);
      if (s < today) s = addMonths(ymd(now.y, now.m, 1), 1).slice(0, 8) + pad(+d);
      out.date = s; dateSet = true;
    });
    if (!dateSet) cut(/\s(?:minggu|pekan)\s+depan\b/i, () => { out.date = addDays(today, 7); dateSet = true; });
    if (!dateSet) cut(/\sbulan\s+depan\b/i, () => { out.date = addMonths(today, 1); dateSet = true; });
    if (!dateSet) cut(new RegExp('\\s(?:hari\\s+)?(' + DAYRX + ')(\\s+(?:depan|besok|ini))?(?=\\W)', 'i'), (m, dn, mod) => {
      // "minggu" tanpa "hari" dan tanpa keterangan bisa berarti pekan; tetap anggap hari Minggu
      const key = dn.toLowerCase().replace(/'/g, '').replace('jumaat', 'jumat');
      const target = DAYS[key];
      let diff = (target - dowOf(today) + 7) % 7;
      if (mod && /depan|besok/i.test(mod) && diff === 0) diff = 7;
      out.date = addDays(today, diff); dateSet = true;
    });
    if (!dateSet) cut(/\s(lusa)\b/i, () => { out.date = addDays(today, 2); dateSet = true; });
    if (!dateSet) cut(/\s(besok|besuk|bsk|esok)\b/i, () => { out.date = addDays(today, 1); dateSet = true; });
    if (!dateSet) cut(/\s(kemarin|kemaren)\b/i, () => { out.date = addDays(today, -1); dateSet = true; });
    cut(/\s(hari ini|sekarang|ntar|entar|nanti|nnti|tadi)\b/i, () => { dateSet = true; });
    cut(/\s(?:pada\s+)?hari\b(?=\s)/i);

    // ---------- Waktu ----------
    let period = '';
    const pm = w.match(/\s(pagi|siang|sore|malam|malem|mlm|subuh|dini hari)\b/i);
    if (pm) { period = pm[1].toLowerCase(); if (/^m/.test(period)) period = 'malam'; if (/dini/.test(period)) period = 'dini'; }
    cut(/\s(?:ini\s+)?(pagi|siang|sore|malam|malem|mlm|subuh|dini hari)(?:\s+hari)?\b/gi);

    let sh = null, sm = 0, eh = null, em = 0;
    const T = '(setengah\\s+)?(\\d{1,2})(?:[.:](\\d{2}))?';
    // rentang
    cut(new RegExp('\\s(?:jam|pukul|pkl\\.?)\\s*' + T + '\\s*(?:-|–|sampai|sampe|s\\.?d\\.?|hingga|ke)\\s*(?:jam\\s*|pukul\\s*)?' + T + '(?=\\D|$)', 'i'), (m, h1, a, b, h2, c, d) => {
      sh = +a; sm = b ? +b : 0; if (h1) { sh -= 1; sm = 30; }
      eh = +c; em = d ? +d : 0; if (h2) { eh -= 1; em = 30; }
    });
    if (sh === null) cut(new RegExp('\\s(?:jam|pukul|pkl\\.?)\\s*' + T + '(?=\\D|$)', 'i'), (m, h1, a, b) => {
      sh = +a; sm = b ? +b : 0; if (h1) { sh -= 1; sm = 30; }
    });
    if (sh === null) cut(/\s(\d{1,2})[.:](\d{2})(?=\D|$)/, (m, a, b) => { sh = +a; sm = +b; });
    if (sh === null && period) cut(/\s(\d{1,2})(?=\s*$)/, (m, a) => { if (+a <= 12) { sh = +a; } else return m; });
    // akhir
    if (eh === null) cut(new RegExp('\\s(?:sampai|sampe|hingga|s\\.?d\\.?)\\s*(?:jam|pukul)?\\s*' + T + '(?=\\D|$)', 'i'), (m, h1, a, b) => {
      eh = +a; em = b ? +b : 0; if (h1) { eh -= 1; em = 30; }
    });
    let durMin = 0;
    cut(/\s(?:selama|kurang lebih|sekitar)?\s*(\d+(?:[.,]\d+)?|satu|dua|tiga|empat|lima|setengah)\s*jam(?:an)?(?:\s+(\d+)\s*menit)?(?=\W)/i, (m, n, mm) => {
      durMin = Math.round(num(n.toLowerCase()) * 60) + (mm ? +mm : 0);
    });
    if (!durMin) cut(/\s(?:selama\s*)?(\d+)\s*menit(?=\W)/i, (m, n) => { durMin = +n; });

    const hasPeriod = !!period;
    if (sh !== null && sh <= 24) {
      const explicit24 = sh > 12 || sh === 0;
      if (!explicit24) sh = hour12(sh, sm, period, hasPeriod);
      if (sh === 24) sh = 0;
      out.start = pad(sh) + ':' + pad(sm);
    } else if (period) {
      const def = { pagi: '08:00', subuh: '04:30', siang: '12:00', sore: '16:00', malam: '19:00', dini: '01:00' }[period];
      out.start = def; out.guessed.push('jam');
    }
    if (eh !== null && eh <= 24) {
      if (eh <= 12 && eh !== 0) {
        const startH = sh === null ? 0 : sh;
        let e = eh;
        if (e < startH) e += 12;
        if (e < startH) e = eh; // tetap tak masuk akal, biarkan
        eh = e;
      }
      if (eh === 24) eh = 0;
      out.end = pad(eh) + ':' + pad(em);
    } else if (durMin && out.start) {
      const [h, m] = out.start.split(':').map(Number);
      const t = h * 60 + m + durMin;
      out.end = pad(Math.floor(t / 60) % 24) + ':' + pad(t % 60);
    }

    // ---------- Bersama siapa ----------
    const wm = w.match(new RegExp('\\s(?:sama|bareng|bersama|dengan|ama|ma|sm)\\s+(.+?)(?=\\s+(?:di|ke|dekat|' + STOP + ')\\b|[,.;!?]|\\s*$)', 'i'));
    if (wm) out.with = cap(wm[1].trim().replace(/\s+(?:dan|&)\s+/gi, ', '));

    // ---------- Lokasi ----------
    cut(new RegExp('\\s(?:di|ke|dekat|lokasi|tempat)\\s*:?\\s+((?!sana\\b|situ\\b|mana\\b).+?)(?=\\s+(?:' + STOP + ')\\b|[,.;!?]|\\s*$)', 'i'), (m, loc) => {
      if (!out.location) out.location = cap(loc.trim());
    });

    // ---------- Judul ----------
    let t = w.replace(/[,.;!?]+/g, ' ').replace(/\s+/g, ' ').trim();
    const FILL = /^(?:nanti|ntar|aku|saya|gue|gua|gw|aku\s+tuh|kayaknya|kyknya|rencananya|rencana|mau|akan|bakal|pengen|pingin|pengin|ingin|harus|wajib|perlu|ada|ada\s+acara|acara|agenda|ikut|jadwal|tolong|ingetin|ingatkan|catat|tambahin|tambahkan)\b\s*/i;
    let guard = 0;
    while (FILL.test(t) && guard++ < 8) t = t.replace(FILL, '');
    t = t.replace(/\s+(?:yang|yg|untuk|buat|itu|ya|yah|dong|deh|nih)$/i, '').trim();
    if (!t) t = out.with ? 'Ketemu ' + out.with : 'Kegiatan';
    out.title = t.charAt(0).toUpperCase() + t.slice(1);

    const blob = text + ' ' + out.location;
    for (const [c, rx] of CATS) if (rx.test(blob)) { out.category = c; break; }
    return out;
  }

  const api = { parse, addDays, addMonths, dowOf, ymd, pad };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pembaca = api;
})(typeof window !== 'undefined' ? window : globalThis);
