# RITME — Panduan UI & Design Tokens

> **Catatan Perubahan Palet:** Palet diubah dari dokumen perencanaan 13.1 atas arahan founder: aksen ungu `#8B7CFF` diganti biru `#1D9BF0`, dan warna warning diselaraskan ke `#FFD400`. Hanya palet warna yang mengikuti gaya X (*Lights Out*); struktur dan istilah mengikuti kebutuhan aplikasi **to-do list**.

## 1. Design Tokens (`frontend/css/tokens.css`)

| Token | Nilai | Penggunaan |
|---|---|---|
| `--color-bg` | `#000000` | Latar utama, top bar, bottom tab bar |
| `--color-surface` | `#16181C` | Kartu, modal, toast, state box |
| `--color-elevated` | `#202327` | Input, badge, avatar latar |
| `--color-text` | `#E7E9EA` | Teks utama, tab aktif |
| `--color-text-secondary` | `#71767B` | Teks sekunder di atas `#000000` (rasio `4.58:1`) |
| `--color-text-subtle` | `#8B98A5` | Teks kecil di atas `surface` (`6.04:1`) dan `elevated` (`5.36:1`) |
| `--color-border` | `#2F3336` | Garis pemisah tipis `1px` |
| `--color-accent` | `#1D9BF0` | Tombol utama, FAB, badge tab, focus ring |
| `--color-accent-hover` | `#1A8CD8` | State hover aksen |
| `--color-accent-pressed` | `#1A7FC4` | State pressed aksen |
| `--color-on-accent` | `#000000` | Teks di atas tombol aksen (`7.00:1` normal, `5.79:1` hover, `4.88:1` pressed) |
| `--color-success` | `#00BA7C` | Status selesai & notifikasi sukses |
| `--color-warning` | `#FFD400` | Prioritas sedang & peringatan |
| `--color-danger` | `#F4212E` | Terlambat, prioritas tinggi, aksi hapus/keluar |
| `--color-hover-overlay` | `rgba(231, 233, 234, 0.03)` | Hover baris/kartu |
| `--color-hover-overlay-strong` | `rgba(231, 233, 234, 0.10)` | Hover item navigasi & tombol ikon |
| `--color-backdrop-modal` | `rgba(91, 112, 131, 0.4)` | Backdrop modal & drawer |

**Catatan Kontras:** Teks sekunder `#71767B` di atas `#16181C` (`3.88:1`) dan `#202327` (`3.44:1`) hanya memenuhi WCAG AA teks besar; untuk teks kecil di atas `surface`/`elevated` gunakan `--color-text-subtle` (`#8B98A5`: `6.04:1` di atas `surface`, `5.36:1` di atas `elevated`, `7.13:1` di atas `#000000`) atau `--color-text` (`#E7E9EA`).

## 2. Kontrak Router (`frontend/js/router.js`)

- Setiap halaman mengekspor `render(container, ctx)` dan opsional `destroy()`.
- Router membuat `AbortController` baru tiap navigasi (`ctx.signal`) dan memanggil `abort()` + `destroy()` saat berpindah rute.
- `render()` dibungkus `try/catch` (error non-abort menampilkan error state *"Coba lagi"*).
- Gunakan `ctx.isCurrent()` atau `ctx.signal.aborted` sebelum menulis hasil async ke DOM.

## 3. Prinsip Antarmuka To-Do (Langkah 5–7)

- **Unit utama adalah BARIS TUGAS:** lingkaran centang di kiri (target sentuh `>= 44px`, ketuk = selesai/batalkan), judul tugas, dan baris meta (chip kategori, chip tanggal seperti *"Hari ini"* / *"Besok"* / *"Terlambat N hari"* berwarna `--color-danger`, ikon/progres subtask).
- **Hindari elemen sosial:** tanpa avatar pada tiap baris tugas, tanpa ikon like/repost/share, tanpa tombol *"Post"*, tanpa tab *"For you / Following"*, dan tanpa metrik gaya sosial.
- **Kepatuhan CSP & Aksesibilitas:** semua data pengguna dirender dengan `textContent` (tanpa `innerHTML`), tanpa inline script/style/event handler, animasi `<= 200ms` dengan `prefers-reduced-motion`, dan fokus selalu terlihat.
