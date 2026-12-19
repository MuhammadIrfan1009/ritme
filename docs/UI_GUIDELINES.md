# RITME — Panduan UI & Design Tokens (Calm Focus)

> **Catatan Perubahan:** Atas arahan founder (U2–U4a), sistem desain **Calm Focus** menggantikan arah mono-styled sebelumnya (`#09090B` / `#FAFAFA`) dan font Geist. Warna diatur lewat token semantik tema gelap dan terang di [`frontend/css/tokens.css`](../frontend/css/tokens.css); font utama kembali ke **Inter** (400–800).

## 1. Token Warna Semantik (`frontend/css/tokens.css`)

| Token | Gelap | Terang | Penggunaan |
|---|---|---|---|
| `--bg-outer` | `#060708` | `#E9E7E1` | Latar luar di balik panel terpisah |
| `--bg-panel` | `#101216` | `#F7F6F2` | Permukaan panel sidebar & area utama |
| `--bg-card` | `#171A20` | `#FFFFFF` | Kartu, modal, toast |
| `--bg-card-hi` | `#1E222A` | `#EFEDE6` | Hover navigasi, badge netral, track kontrol |
| `--border` | `#262A33` | `#DAD7CE` | Pemisah baris/form yang benar-benar perlu |
| `--border-input` | `#5A606C` | `#8C8A82` | Garis tepi input/select/textarea |
| `--track` | `#262A33` | `#E3E0D8` | Track progress bar |
| `--text` | `#ECEEF1` | `#17181C` | Teks utama |
| `--text-sub` | `#8D94A0` | `#5E6472` | Teks sekunder, label, ikon tidak aktif |
| `--accent` / `--on-accent` | `#8B7CFF` / `#0E0F13` | `#5B49E0` / `#FFFFFF` | Aksi utama (CTA, FAB, indikator aktif) |
| `--accent-soft` / `--accent-text` | `rgba(139,124,255,0.16)` / `#A99FFF` | `rgba(91,73,224,0.10)` / `#4A39CC` | Latar & teks item navigasi aktif, avatar |
| `--danger` / `--success` / `--warning` | `#FF7A7A` / `#3FD0A0` / `#F5B14A` | `#C62A2A` / `#0F7F5E` / `#A86400` | Makna status & prioritas |
| `--cat-akademik` / `--cat-pekerjaan` / `--cat-personal` / `--cat-lainnya` | `#6AB0FF` / `#F5B14A` / `#3FD0A0` / `#A0A7B4` | `#1F6FD6` / `#A86400` / `#0F7F5E` / `#5E6472` | Badge kategori (`color-mix` dengan `--tint`) |
| `--focus-ring` | `#8B7CFF` | `#5B49E0` | Outline `:focus-visible` |
| `--overlay` | `rgba(0,0,0,0.6)` | `rgba(23,24,28,0.4)` | Backdrop modal/drawer |
| `--shadow-pop` | `none` | `0 8px 30px rgba(23,24,28,0.12)` | Bayangan pop-over hanya pada mode terang |

## 2. Tipografi, Spasi, dan Radius

- **Font:** `Inter, system-ui, -apple-system, "Segoe UI", sans-serif` (400–800).
- **Skala huruf:** H1 `34px/1.1` (bobot `800`, `-0.03em`; `28px` di `<768px`), H2 `22px` (`800`, `-0.02em`), body `15px`, meta `13px`, badge `12px` (`600`), mikro `11px`.
- **Skala spasi:** `--space-1..8` = `4, 8, 12, 16, 24, 32, 40, 48 px`.
- **Radius:** `--radius-sm: 10px`, `--radius-md: 14px`, `--radius-lg: 16px`, `--radius-pill: 999px`.

## 3. Kerangka & Responsivitas

- **Desktop (`>=1024px`):** Dua panel `--bg-panel` di atas `--bg-outer` (`padding: 8px`, `gap: 8px`, `radius: 16px`, tanpa border). Sidebar `240px`, konten utama `max-width: 1200px` di tengah.
- **Tablet (`768–1023px`):** Sidebar `72px` ikon-saja (label tersembunyi, `aria-label` tetap ada).
- **Smartphone (`<768px`):** Panel penuh tanpa jarak luar, bottom nav `64px + safe-area` (ikon `22px` + label `11px`), FAB bulat `56px`. Tanpa horizontal overflow di `320px`.
- **Item AI Assistant:** Non-interaktif (`aria-disabled="true"`, tanpa `href`) dengan lencana `"Segera hadir"`.
- **Toggle tema:** Tombol ikon matahari/bulan ringkas di footer sidebar (flip Terang/Gelap); kontrol penuh `Terang / Gelap / Sistem` tersedia di `#/settings`.

## 4. Komponen & Ikon

- **Ikon (`frontend/js/components/icons.js`):** Dibangun lewat `document.createElementNS` (tanpa `innerHTML`), `stroke: currentColor`, `stroke-width: 1.8`, `viewBox="0 0 24 24"`.
- **Kontrol:** Tombol pill (`min-height: 44px`, CTA utama `48px`), input/select/textarea `48px`, search bar pill `48px`, progress bar `8px` (`6px` untuk subtugas).
- **Aturan keamanan & aksesibilitas:** Tanpa `innerHTML` untuk data pengguna (`textContent` saja), tanpa `style="..."` atau `<style>` inline, tanpa `onclick=`, tanpa warna hardcode di luar `tokens.css` (kecuali logo resmi Google), target sentuh minimal `44px`, dan fokus terlihat memakai `--focus-ring`.
