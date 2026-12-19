# RITME

Aplikasi produktivitas pribadi berbasis web (HTML5, CSS3, Vanilla JS ES Modules + Node.js/Express).

## Struktur Proyek

- `frontend/` — Aset statis frontend (`css/`, `js/api`, `js/auth`, `js/components`, `js/pages`, `js/utils`, `assets/`)
- `backend/` — Server Express (`src/config`, `src/middleware`, `src/routes`, `src/controllers`, `src/services`, `src/schemas`)
- `database/` — Skema dan migrasi database
- `docs/` — Dokumentasi proyek

## Prasyarat

- Node.js >= 20

## Cara Menjalankan

1. Masuk ke folder `backend` dan instal dependensi:

   ```bash
   cd backend
   npm install
   ```

2. Salin `.env.example` menjadi `.env` di root proyek (atau di `backend/.env`) lalu isi semua nilai environment:

   ```bash
   cp .env.example .env
   ```

   Variabel wajib:
   - `PORT`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`

   Variabel opsional:
   - `SUPABASE_SERVICE_ROLE_KEY` — hanya diperlukan kelak jika ada fitur administratif (mis. hapus akun); **tidak boleh** dipakai pada request pengguna.

3. Jalankan server:

   ```bash
   cd backend
   npm start
   ```

## Menguji Endpoint Health

```bash
curl http://localhost:3000/api/health
```

Respons yang diharapkan:

```json
{"success":true,"data":{"status":"ok"}}
```
