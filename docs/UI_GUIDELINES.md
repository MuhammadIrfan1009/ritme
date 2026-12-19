# RITME — Panduan UI & Design Tokens (Mono-Styled)

> **Catatan Perubahan Palet:** Arah visual diperbarui mengikuti gaya *mono-styled* (referensi Figma UI Kit kompatibel Shadcn UI) untuk tampilan aplikasi to-do yang bersih dan bebas dekorasi berlebih. Arahan warna X (#000000 / biru `#1D9BF0`) dan palet awal 13.1 (`#8B7CFF`) **digantikan** oleh palet monokrom berikut.

## 1. Design Tokens (`frontend/css/tokens.css`)

| Token | Nilai | Penggunaan |
|---|---|---|
| `--bg` | `#09090B` | Latar utama aplikasi |
| `--surface` | `#0F0F11` | Panel, kartu, modal, toast, baris tugas |
| `--elevated` | `#18181B` | Kontrol sekunder, item navigasi aktif, wadah segmented |
| `--border` | `#27272A` | Border `1px` panel, kartu, input, pemisah baris |
| `--border-strong` | `#3F3F46` | Border penekanan & hover kontrol |
| `--text` | `#FAFAFA` | Teks utama, ikon aktif, fokus ring (`outline: 2px solid #FAFAFA`) |
| `--text-muted` | `#A1A1AA` | Teks sekunder & label metadata (`7.47:1` di atas `--surface`) |
| `--text-subtle` | `#8B8B94` | Teks tersier (`5.67:1` di atas `--surface`, `5.25:1` di atas `--elevated`) |
| `--primary` / `--primary-text` | `#FAFAFA` / `#09090B` | Tombol aksi utama monokrom (`19.06:1`) |
| `--success` / `--warning` / `--danger` | `#00BA7C` / `#FFD400` / `#F4212E` | Hanya untuk makna status (titik, teks, ikon, border error) |

- **Tipografi & Skala:** `Inter, system-ui, sans-serif`; dasar `14px`; skala `12 / 14 / 16 / 20 / 24 px`; label bobot `500`, judul bobot `600`; jarak kelipatan `4px`.
- **Radius & Tinggi Kontrol:** `--radius-sm: 6px`, `--radius: 8px`, `--radius-lg: 12px`, `--radius-full: 9999px`; tinggi kontrol `36px` (desktop) dan `44px` (layar sentuh/mobile).

## 2. Kontrak Router (`frontend/js/router.js`)

- Setiap halaman mengekspor `render(container, ctx)` dan opsional `destroy()`.
- Router membuat elemen halaman baru per navigasi, menyediakan `ctx.signal` (`AbortController`), membungkus `render()` dalam `try/catch`, dan mengecek `ctx.isCurrent()` sebelum menulis async ke DOM.

## 3. Prinsip Antarmuka To-Do

- **Baris tugas:** pemisah `1px`, checkbox bulat (`--radius-full`, terisi `#FAFAFA` dengan centang `#09090B` saat selesai), judul `14px`, metadata `12px` muted, badge outline `1px` tanpa latar berwarna, dan prioritas tinggi saja yang memakai warna semantik (`--danger`).
- **Larangan:** tanpa gradien, tanpa `box-shadow` dekoratif, tanpa `backdrop-filter`/blur, tanpa glassmorphism, tanpa ubin ikon berwarna, tanpa emoji sebagai ikon, dan transisi hanya `100-150ms` (`background-color`, `border-color`, `opacity`) dengan menghormati `prefers-reduced-motion`.
