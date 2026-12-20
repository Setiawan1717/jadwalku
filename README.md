# Jadwalku

Kalender kegiatan pribadi yang diisi dari satu kalimat santai, misalnya
"nanti malem jam 20.00 ngobrol sama kaka di Kopi Studio Sigura Gura".
Agenda, tanggal, jam, lokasi, dan dengan siapa terbaca otomatis, lalu bisa dicek sebelum disimpan.

- `index.html`: halaman (tampilan hari, minggu, bulan, cari, ubah, hapus).
- `parser.js`: pembaca kalimat bahasa Indonesia.
- Data tersimpan di browser (localStorage), jadi tiap HP/browser punya jadwalnya sendiri.

Situs statis tanpa build: cukup import repo ini di Vercel dengan Framework Preset "Other".
