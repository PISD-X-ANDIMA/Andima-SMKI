# Dokumentasi SMKI Andima

SMKI merupakan bagian dari aplikasi Andima untuk membantu tim yang berwenang memantau akun karyawan dan riwayat aktivitas. Dokumen ini menjelaskan implementasi SMKI di workspace **Andima-MID / PISD-B**; versi pada branch terpisah di repositori Andima-SMKI dapat berbeda.

## Fitur

- **Dashboard SMKI**: daftar kandidat yang diterima, aktivasi/pembuatan akun, serta riwayat akun karyawan.
- **Account Maintains**: pencarian dan pengelolaan profil, status aktif, serta penghapusan akun sesuai izin database.
- **Log Activity**: daftar akun beserta aktivitas, riwayat login/logout, pencarian, filter departemen dan rentang tanggal, serta detail per akun.
- **Profil dan bahasa**: halaman profil dan pilihan bahasa Indonesia/Inggris. Terjemahan teks dinamis dapat menggunakan Azure Translator.

Tampilan dan tindakan yang tersedia bergantung pada akun, departemen, dan kebijakan akses database. Beberapa fitur memerlukan akun tim IT atau hak khusus; jangan menganggap menu yang terlihat sebagai izin database.

## Kebutuhan

- Node.js **24.14.1** dan npm **11.11.0** digunakan saat pemeriksaan lokal; Vercel menggunakan Node.js 24.x.
- Git dan akses proyek Supabase untuk environment yang dituju.
- Connection string Neon diperlukan hanya untuk jalur Neon yang diaktifkan.
- `psql` hanya diperlukan apabila menjalankan SQL secara manual.

## Instalasi dan menjalankan

```bash
git clone https://github.com/MID-B/PISD-B.git
cd PISD-B
npm ci
```

Perintah `npm ci` menjalankan `prisma generate` melalui `postinstall`. Prisma Client dibuat di `lib/generated/prisma` dan tidak disimpan di Git. Buat `.env.local` di root project, kemudian isi nilai yang sesuai dari pengelola lingkungan:

```dotenv
# Supabase Auth dan Data API
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Opsional: jalur pembacaan atau pencatatan Neon yang telah diuji
NEON_DATABASE_URL=
NEXT_PUBLIC_NEON_ACTIVITY_READS=0
NEXT_PUBLIC_NEON_ACTIVITY_EVENTS=0
NEXT_PUBLIC_NEON_LOGIN_HISTORY=0

# Opsional: terjemahan teks dinamis
AZURE_TRANSLATOR_KEY=
AZURE_TRANSLATOR_REGION=
```

Gunakan project development atau branch database terisolasi untuk pengujian. `SUPABASE_SERVICE_ROLE_KEY` dan `NEON_DATABASE_URL` adalah rahasia server: jangan membagikannya, menambahkan awalan `NEXT_PUBLIC_`, atau memasukkannya ke Git. Flag Neon di atas terpisah satu sama lain dan dapat mengubah sumber atau pencatatan data; jangan mengaktifkannya tanpa memeriksa isi data, izin, dan alur yang bersangkutan.

```bash
npm run dev
```

Buka `http://localhost:3000`, login dengan akun yang berwenang, lalu masuk ke SMKI. Halaman yang tersedia di implementasi ini antara lain `/smki/dashboard` dan `/smki/account-maintain`. Restart server setelah mengubah environment.

## Build dan pengujian

```bash
npm run build
npm run start
npm run lint
node --test tests/unit/activity.test.mjs tests/unit/activity-accounts.test.mjs tests/unit/account-maintenance.test.mjs tests/unit/smki-dashboard.test.mjs tests/unit/smki-language.test.mjs
```

`npm run start` menjalankan hasil build production. Tes di atas memakai mock; hasil lulus tidak menggantikan pengujian login, kebijakan akses, dan operasi akun pada database yang benar. Lint project masih memiliki temuan yang belum seluruhnya diperbaiki; jalankan kembali untuk memperoleh status terbaru.

## Database dan layanan

| Komponen | Peran pada SMKI |
| --- | --- |
| Supabase Auth | Login, sesi, logout, dan validasi identitas pengguna. |
| Supabase PostgreSQL dan Data API | Profil dan pengelolaan akun, kandidat, aktivitas, serta riwayat login untuk alur yang masih memakai Supabase. |
| Neon PostgreSQL dan Prisma | Jalur opsional yang telah disiapkan untuk pembacaan atau pencatatan aktivitas/login tertentu. Tidak otomatis aktif hanya karena URL tersedia. |
| Azure Translator | Layanan opsional untuk menerjemahkan teks dinamis melalui endpoint server. |

Tabel yang dipakai meliputi `b2_register`, `d2_accepted_employees`, `b1_activity`, `b3_log_login`, `d3_positions`, dan `d3_departments`. Hak akses tabel dan kebijakan RLS harus sesuai dengan project dan peran pengguna yang dituju.

Endpoint internal yang relevan mencakup `/api/activity`, `/api/login-log/heartbeat`, `/api/login-log/logout`, dan endpoint kata sandi. `/api/smki/activity-history` serta `/api/smki/accounts` digunakan oleh jalur Neon tertentu ketika flag terkait aktif.

## Migrasi database

Repository ini **belum memiliki baseline Prisma Migrate lengkap** atau folder `prisma/migrations`. `prisma generate` hanya membuat client; perintah tersebut tidak menjalankan migrasi.

SQL terkait SMKI tersedia di:

- `supabase/migrations/202610130001_activity_logging.sql` untuk perubahan log aktivitas.
- `supabase/manual/` untuk skrip akses Account Maintains.
- `supabase/sql/close-stale-login-logs.sql` untuk pemeliharaan riwayat login.
- `neon/` untuk skrip percobaan Neon Auth dan query perbandingan data.

Skrip tersebut tidak otomatis diterapkan aplikasi. Sebelum menjalankan, baca seluruh isi dan prasyaratnya, identifikasi project dan branch, periksa apakah perubahan sudah diterapkan, siapkan backup dan rollback, lalu uji pada lingkungan terisolasi. Skrip Supabase dapat dijalankan melalui SQL Editor atau `psql` pada target yang benar; jangan menjalankan seluruh folder sebagai satu paket. Untuk SQL Neon gunakan koneksi direct/unpooled. Catat hasil penerapan dan verifikasi fungsi serta kebijakan akses setelahnya. Status penerapan seluruh skrip pada database production belum diverifikasi.

## Pencarian

Pencarian dan filter yang ada menggunakan logika aplikasi dan query database. **Elasticsearch belum terintegrasi**: repository tidak menyediakan konfigurasi cluster, indeks, atau endpoint Elasticsearch untuk SMKI.

## Versi dependency utama

Versi berikut berasal dari `package-lock.json` pada workspace ini; dependency lengkap tersedia di `package.json` dan lockfile.

| Software atau paket | Versi |
| --- | --- |
| Node.js / npm yang diuji lokal | 24.14.1 / 11.11.0 |
| Next.js / React / React DOM | 16.3.5 / 19.2.8 / 19.2.8 |
| Supabase SSR / supabase-js | 0.12.7 / 2.117.3 |
| Prisma / Prisma Client / adapter Neon | 7.8.0 |
| @neon/auth | 0.8.2, untuk jalur percobaan |
| TypeScript / ESLint | 5.9.3 / 9.39.5 |
| Tailwind CSS / Lucide React | 4.3.3 / 1.48.0 |
| ua-parser-js / @vladmandic/human | 1.0.41 / 3.3.6 |

`ua-parser-js` digunakan untuk informasi browser pada aktivitas; `@vladmandic/human` digunakan pada alur verifikasi wajah untuk lupa kata sandi.

## Struktur terkait SMKI

```text
app/smki/dashboard/         Dashboard dan navigasi SMKI
app/smki/account-maintain/  Pengelolaan akun
app/smki/log-activity/      Data, model, dan tampilan riwayat
app/api/activity/           Endpoint pencatatan aktivitas
app/api/login-log/          Endpoint riwayat sesi
app/api/smki/               Endpoint alternatif terkait Neon
components/                 Komponen bersama, termasuk sidebar
lib/ dan query/             Autentikasi, koneksi dan query
supabase/ dan neon/         SQL dan pemeriksaan manual
tests/unit/                 Tes dengan mock
```
