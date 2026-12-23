# Jadwalku

Web agenda bergaya buku jurnal. Tampilan Bulan, Minggu, dan Agenda. Kegiatan bisa ditambah dengan mengetik satu kalimat.

Teknologi: HTML + JavaScript biasa (tanpa build), Firebase (login email + Firestore), fungsi Vercel opsional untuk AI Gemini.

## File
- `index.html`, `style.css`, `app.js`: tampilan dan logika.
- `parser.js`: pembaca kalimat bawaan (tanpa AI).
- `firebase-config.js`: isi dengan config dari Firebase Console.
- `firestore.rules`: aturan keamanan, tempel di Firebase Console.
- `api/parse.js`: pembaca kalimat dengan AI (opsional).

## Pasang
1. Isi `firebase-config.js` dengan firebaseConfig milikmu.
2. Firebase Console, Firestore Database, tab Rules: tempel isi `firestore.rules`, lalu Publish.
3. Upload semua file ke repo GitHub, lalu import repo itu di Vercel dan Deploy (tanpa pengaturan build).
4. Firebase Console, Authentication, tab Settings, Authorized domains: tambahkan domain Vercel-mu (misalnya `jadwalku.vercel.app`).

## AI Gemini (opsional)
Di Vercel, Settings, Environment Variables, tambahkan:
- `GEMINI_API_KEY`: kunci dari Google AI Studio.
- `FIREBASE_API_KEY`: sama dengan `apiKey` di firebase-config.js (dipakai untuk memastikan hanya akun login yang boleh memakai AI).
- `GEMINI_MODEL` (opsional): nama model kalau yang bawaan (`gemini-2.5-flash`) sudah tidak tersedia.

Lalu Redeploy. Kalau AI error atau kuotanya habis, web otomatis memakai pembaca kalimat bawaan.
