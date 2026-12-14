# Dokumentasi SMKI Andima

SMKI adalah bagian aplikasi Andima untuk tim yang berwenang (terutama tim IT) memantau dan mengelola akun karyawan beserta riwayat aktivitasnya. Dokumen ini menjelaskan implementasi SMKI di repositori **PISD-X-ANDIMA/Andima-SMKI**.

## Update terbaru: database pindah ke Aiven

Database PostgreSQL SMKI sekarang memakai **Aiven PostgreSQL**, tidak lagi Neon. Login tetap lewat **Supabase Auth**.

- Koneksi dari server memakai Prisma dengan adapter `pg` (`@prisma/adapter-pg`) dan sertifikat CA Aiven (`POSTGRES_ADAPTER=pg` dan `POSTGRES_CA_CERT`).
- Nama variabelnya **masih `NEON_DATABASE_URL`** supaya kode lama tidak perlu diubah, tapi isinya URL Aiven. Jangan ganti nama variabelnya.
- **Dashboard SMKI, Log Activity, dan Account Maintain** membaca data dari Aiven saja (`NEXT_PUBLIC_NEON_ACTIVITY_READS=1`). Hak akses tetap diperiksa di server sebelum data dibaca.
- **Login, logout, heartbeat sesi, dan aktivitas** dicatat ke Aiven (`b3_log_login` dan `b1_activity`).
- **Buat, edit, aktif/nonaktif, dan hapus akun** tetap disimpan di Supabase, lalu disalin ke Aiven lewat `/api/smki/accounts/sync`, jadi data akun di kedua database tetap sama. Untuk hapus akun, kalau salah satu database gagal, penghapusan dibatalkan di keduanya.
- Data login dan aktivitas yang tertinggal di Supabase sudah disinkronkan ke Aiven.
- Paket baru: `pg` dan `@prisma/adapter-pg`. Setelah `git pull`, jalankan `npm install` atau `npm ci`.
- `POSTGRES_ADAPTER=neon` dan flag bernilai `0` masih bisa dipakai untuk kembali ke jalur lama.

Perubahan lain yang ikut di update ini:

- Data Dashboard SMKI dibaca lewat endpoint server baru `/api/smki/dashboard`.
- Riwayat Log Activity bisa menggabungkan data Supabase dan Aiven (mode hybrid) atau membaca Aiven saja.
- Kalender filter tanggal: dropdown bulan memakai warna abu-abu aplikasi, dan kalender tidak menutup sendiri ketika jendela browser kehilangan fokus (misalnya saat dites dengan Katalon).
- Sidebar SMKI dan efek hover profil dirapikan.
- Scan wajah pada lupa password lebih stabil: 8 frame wajah, batas deteksi 0,5, dan skor kecocokan memakai nilai tengah seperti absensi HRMS.

## Fitur

| Fitur | Halaman | Keterangan |
| --- | --- | --- |
| Dashboard SMKI | `/smki/dashboard` | Daftar kandidat yang diterima, pembuatan atau aktivasi akun, dan ringkasan akun karyawan. |
| Log Activity | `/smki/dashboard?tab=log-activity` | Daftar akun beserta aktivitas dan riwayat login/logout, pencarian, filter departemen, filter rentang tanggal, dan detail per akun. |
| Account Maintain | `/smki/account-maintain` | Pencarian akun, edit profil, aktif/nonaktif, dan hapus akun sesuai izin. |
| Login, register, lupa password | `/login`, `/register`, `/forgot-password` | Lupa password memakai verifikasi email dan scan wajah. |
| Profil dan bahasa | `/profile` | Halaman profil serta pilihan bahasa Indonesia dan Inggris. Teks dinamis dapat diterjemahkan dengan Azure Translator. |

Menu dan tindakan yang tersedia bergantung pada akun, departemen, dan kebijakan akses database. Menu yang terlihat belum tentu berarti pengguna punya izin di database.

## Kebutuhan

- Node.js **24.x** (diuji dengan 24.14.1) dan npm **11.x** (diuji dengan 11.11.0).
- Git.
- Akses ke project Supabase (URL, anon key, dan service role key).
- URL koneksi dan sertifikat CA **Aiven PostgreSQL**.
- `psql` hanya diperlukan untuk menjalankan SQL secara manual.

## Instalasi dan menjalankan

```bash
git clone https://github.com/PISD-X-ANDIMA/Andima-SMKI.git
cd Andima-SMKI
npm ci
```

`npm ci` menjalankan `prisma generate` melalui `postinstall`. Prisma Client dibuat di `lib/generated/prisma` dan tidak disimpan di Git.

Salin `.env.example` menjadi `.env.local` di root project, lalu isi nilainya dari pengelola proyek:

```dotenv
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Database PostgreSQL SMKI (Aiven). Nama variabel masih NEON_, isinya URL Aiven.
NEON_DATABASE_URL=
POSTGRES_ADAPTER=pg
POSTGRES_CA_CERT=

# Flag fitur (1 = nyala, 0 = mati)
NEXT_PUBLIC_NEON_ACTIVITY_READS=1
NEXT_PUBLIC_NEON_ACTIVITY_EVENTS=1
NEXT_PUBLIC_NEON_LOGIN_HISTORY=1
NEXT_PUBLIC_NEON_ACTIVITY_HYBRID=0

# Opsional: terjemahan teks dinamis
AZURE_TRANSLATOR_KEY=
AZURE_TRANSLATOR_REGION=
```

Catatan pengisian:

- `NEON_DATABASE_URL` berformat `postgresql://USER:PASSWORD@HOST:PORT/defaultdb?sslmode=require`.
- `POSTGRES_CA_CERT` diambil dari console Aiven (halaman Overview layanan PostgreSQL, bagian CA certificate). Tulis dalam **satu baris di dalam tanda kutip**, dengan setiap baris baru diganti `\n`.
- `SUPABASE_SERVICE_ROLE_KEY` dan `NEON_DATABASE_URL` hanya untuk server: jangan ditambahkan awalan `NEXT_PUBLIC_` dan jangan disimpan di Git.

Jalankan server development:

```bash
npm run dev
```

Buka `http://localhost:3000` (kalau port 3000 terpakai, lihat alamat yang tertulis di terminal), login dengan akun yang berwenang, lalu masuk ke SMKI. Restart server setelah mengubah `.env.local`.

## Build dan pengujian

```bash
npm run build                    # build production
npm run start                    # menjalankan hasil build
npm run lint                     # pemeriksaan kode
node --test tests/unit/*.test.mjs
```

- Tes unit memakai data tiruan (mock), jadi tidak menyentuh database asli. Hasil lulus tidak menggantikan pengujian login, hak akses, dan operasi akun dengan akun sungguhan.
- Tes integrasi di `tests/integration/` memakai **database PostgreSQL lokal khusus tes**, bukan Aiven. Tes ini otomatis dilewati kalau `SMKI_TEST_DATABASE_URL` tidak diisi:

  ```bash
  SMKI_TEST_DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/smki_test node --test tests/integration/*.test.mjs
  ```

  Jangan isi `SMKI_TEST_DATABASE_URL` dengan URL Aiven, karena tes ini menulis dan menghapus data.
- Lint project masih memiliki temuan lama yang belum seluruhnya diperbaiki.

### Catatan untuk Katalon

Kalender filter tanggal memakai tombol biasa, bukan `<select>`, jadi semua bagiannya bisa diklik lewat ID:

```text
activity-start-date                  buka kalender tanggal mulai (Log Activity)
activity-start-date-month            buka daftar bulan
activity-start-date-month-12         pilih bulan (1 sampai 12)
activity-start-date-day-2026-12-09   pilih tanggal
activity-start-date-previous-month   bulan sebelumnya
activity-start-date-next-month       bulan berikutnya
activity-start-date-clear            hapus tanggal
```

Untuk tanggal akhir, ganti awalannya menjadi `activity-end-date`. Pilih bulan dengan klik, bukan "Select Option". Gunakan "Wait For Element Visible" sebelum mengklik filter, karena halaman menampilkan tampilan loading dulu sampai data selesai dimuat.

## Database dan layanan

| Komponen | Peran pada SMKI |
| --- | --- |
| Supabase Auth | Login, sesi, logout, dan validasi identitas pengguna. |
| Supabase PostgreSQL dan Data API | Penyimpanan utama akun (`b2_register`), kandidat, dan profil. Juga dipakai sebagai cadangan kalau flag Aiven dimatikan. |
| Aiven PostgreSQL | Data Dashboard SMKI, Log Activity, Account Maintain, log login, aktivitas, dan salinan data akun. |
| Prisma Client dan adapter `pg` | Menjalankan query SQL ke Aiven dari server (`POSTGRES_ADAPTER=pg`). Adapter Neon masih tersedia dengan `POSTGRES_ADAPTER=neon`. |
| Azure Translator | Opsional, untuk menerjemahkan teks dinamis lewat endpoint server. |

Tabel yang dipakai: `b2_register`, `d2_accepted_employees`, `b1_activity`, `b3_log_login`, `d3_positions`, dan `d3_departments`.

### Flag fitur

| Flag | Fungsi |
| --- | --- |
| `NEXT_PUBLIC_NEON_ACTIVITY_READS` | Dashboard SMKI, Log Activity, dan Account Maintain membaca dari Aiven saja. Otomatis menyalakan pembacaan riwayat login dari Aiven. |
| `NEXT_PUBLIC_NEON_ACTIVITY_EVENTS` | Aktivitas dicatat ke Aiven, dan perubahan akun disalin ke Aiven. |
| `NEXT_PUBLIC_NEON_LOGIN_HISTORY` | Login, logout, dan heartbeat sesi dicatat ke Aiven. |
| `NEXT_PUBLIC_NEON_ACTIVITY_HYBRID` | Cara lama: riwayat dibaca dari Supabase lalu digabung dengan Aiven. Tidak dipakai kalau `ACTIVITY_READS=1`. |

Flag `NEXT_PUBLIC_` dimasukkan saat build, sehingga perubahan memerlukan restart `npm run dev` atau build dan deploy ulang. Kalau ada masalah dengan Aiven, ubah flag menjadi `0` lalu deploy ulang untuk kembali ke jalur Supabase.

Database Aiven dipakai bersama tim MID, CRM, CCR, dan HRMS dengan batas sekitar **20 koneksi**. Untuk pengguna sedikit masih aman; kalau muncul error koneksi penuh, gunakan connection pool Aiven.

### Endpoint internal

| Endpoint | Metode | Kegunaan |
| --- | --- | --- |
| `/api/smki/dashboard` | GET | Data Dashboard SMKI dari Aiven. |
| `/api/smki/activity-history` | GET | Riwayat aktivitas dan login untuk Log Activity. |
| `/api/smki/accounts` | GET | Daftar akun untuk Account Maintain. |
| `/api/smki/accounts/sync` | POST, DELETE | Menyalin perubahan akun ke Aiven, dan menghapus akun di Supabase dan Aiven sekaligus. |
| `/api/activity` | POST | Mencatat aktivitas pengguna. |
| `/api/login-log`, `/api/login-log/heartbeat`, `/api/login-log/logout` | POST | Mencatat login, status sesi aktif, dan logout. |
| `/api/password-reset` | POST | Cek email, verifikasi wajah, dan ganti password pada lupa password. |
| `/api/translate` | POST | Terjemahan teks dinamis melalui Azure. |

Semua endpoint SMKI menolak permintaan tanpa login (status 401) dan memeriksa hak akses SMKI di server.

## SQL dan migrasi database

Repository ini **belum memiliki baseline Prisma Migrate** atau folder `prisma/migrations`. `prisma generate` hanya membuat client dan tidak menjalankan migrasi.

SQL yang tersedia:

| File | Target | Kegunaan |
| --- | --- | --- |
| `supabase/migrations/202610130001_activity_logging.sql` | Supabase | Perubahan tabel log aktivitas. |
| `supabase/manual/*.sql` | Supabase | Skrip izin hapus akun dan akses Account Maintain. |
| `supabase/sql/close-stale-login-logs.sql` | Supabase | Menutup sesi login yang sudah tidak aktif (versi lama). |
| `aiven/sql/close-stale-login-logs.sql` | Aiven | Jadwal `pg_cron` setiap menit yang mengisi jam logout untuk sesi yang tidak aktif lebih dari 1 menit. |

Skrip-skrip ini **tidak dijalankan otomatis** oleh aplikasi. Sebelum menjalankan:

1. Baca seluruh isinya dan pastikan target database-nya benar.
2. Cek apakah perubahan itu sudah pernah diterapkan.
3. Siapkan backup dan rollback, terutama di Aiven yang dipakai bersama tim lain.
4. Jalankan per file lewat SQL Editor atau `psql`, jangan seluruh folder sekaligus.
5. Catat hasilnya dan cek ulang fitur yang terkait.

## Pencarian

Pencarian dan filter memakai logika aplikasi dan query database. **Elasticsearch belum terintegrasi.**

## Kendala umum

| Gejala | Penyebab yang mungkin |
| --- | --- |
| Data dashboard atau Log Activity kosong | `NEON_DATABASE_URL`, `POSTGRES_CA_CERT`, atau flag belum diisi, atau server belum di-restart setelah `.env.local` diubah. |
| Error `POSTGRES_CA_CERT belum diatur` | `POSTGRES_ADAPTER=pg` tetapi sertifikat belum diisi. |
| Error sertifikat (`SELF_SIGNED_CERT_IN_CHAIN`) | Format `POSTGRES_CA_CERT` salah. Pastikan satu baris, di dalam tanda kutip, dengan pemisah `\n`. |
| Error `Atur sertifikat melalui POSTGRES_CA_CERT` | URL database berisi `sslrootcert`, `sslcert`, atau `sslkey`. Hapus parameter itu dari URL. |
| Error `Variabel Supabase tidak ditemukan` | `NEXT_PUBLIC_SUPABASE_URL` atau `NEXT_PUBLIC_SUPABASE_ANON_KEY` belum diisi. |
| Perubahan flag tidak berpengaruh | Flag `NEXT_PUBLIC_` dibaca saat build. Restart `npm run dev` atau deploy ulang. |

## Versi dependency utama

| Software atau paket | Versi |
| --- | --- |
| Node.js / npm yang diuji lokal | 24.14.1 / 11.11.0 |
| Next.js / React / React DOM | 16.3.5 / 19.2.8 / 19.2.8 |
| Supabase SSR / supabase-js | 0.12.7 / 2.117.3 |
| Prisma / Prisma Client / adapter Neon / adapter pg | 7.8.0 |
| pg (driver PostgreSQL) | 8.23.1 |
| @neon/auth | 0.8.2, untuk jalur percobaan |
| TypeScript / ESLint | 5.9.3 / 9.39.5 |
| Tailwind CSS / Lucide React | 4.3.3 / 1.48.0 |
| ua-parser-js / @vladmandic/human | 1.0.41 / 3.3.6 |

`ua-parser-js` dipakai untuk mencatat informasi browser pada aktivitas, sedangkan `@vladmandic/human` dipakai pada verifikasi wajah untuk lupa password.

## Struktur project

```text
app/smki/dashboard/         Dashboard SMKI dan navigasi
app/smki/account-maintain/  Pengelolaan akun
app/smki/log-activity/      Data, model, dan tampilan riwayat aktivitas
app/api/smki/               Endpoint dashboard, riwayat, akun, dan sinkron akun
app/api/activity/           Endpoint pencatatan aktivitas
app/api/login-log/          Endpoint login, heartbeat, dan logout
app/forgot-password/        Lupa password dengan scan wajah
components/                 Komponen bersama (sidebar, kalender, filter, bahasa)
lib/                        Autentikasi, koneksi database (lib/neon.ts), dan helper
query/                      Query pencatatan aktivitas
prisma/                     Konfigurasi Prisma Client
supabase/                   SQL untuk Supabase
aiven/sql/                  SQL untuk Aiven
tests/unit/                 Tes dengan data tiruan
tests/integration/          Tes dengan PostgreSQL lokal
```
