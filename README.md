# Orbit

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

## Pengingat notifikasi
- Tombol "Nyalakan pengingat" di web mendaftarkan HP ke Firebase Cloud Messaging.
- `api/notify.js` (Vercel) dipanggil cron tiap 5 menit, mengirim notifikasi 1 jam, 30 menit, dan 10 menit sebelum kegiatan.
- Env Vercel: `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`, dan `GEMINI_API_KEY` + `FIREBASE_API_KEY` untuk pembaca AI.
- `VAPID_KEY` diisi di `firebase-config.js`.

## Tiga mode
- `/` mode biasa (data asli).
- `/admin` panel admin. Password dicek di server (`api/admin.js`).
- `/demo` demo: data contoh di memori saja, tidak tersambung ke database atau API.

### Password admin
- Di Vercel tambahkan `ADMIN_PASSWORD` (minimal 8 karakter, pakai minimal 12), lalu Redeploy.
- Setelah "Ganti password" di panel, hash password baru disimpan di Firestore `adminConfig/auth` dan `ADMIN_PASSWORD` tidak dipakai lagi.
- Lupa password: hapus dokumen `adminConfig/auth` di Firebase Console. Password kembali ke `ADMIN_PASSWORD`.
- Terblokir: hapus dokumen `adminConfig/limit-...`, atau tunggu 15 menit.
- Nomor WhatsApp demo diisi di `contact.js`.

