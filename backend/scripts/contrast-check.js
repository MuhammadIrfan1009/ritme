import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const tokensPath = path.join(rootDir, 'frontend/css/tokens.css');

function extractThemeBlock(css, theme) {
  const re = new RegExp(`:root\\[data-theme="${theme}"\\]\\s*\\{([^}]+)\\}`);
  const match = re.exec(css);
  if (!match) {
    throw new Error(`Theme block not found for ${theme}`);
  }
  const map = {};
  const propRe = /(--[a-z0-9-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = propRe.exec(match[1])) !== null) {
    map[m[1].trim()] = m[2].trim();
  }
  return map;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixRgb(fgHex, bgHex, fgPercent) {
  const a = Math.max(0, Math.min(1, fgPercent / 100));
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  return fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)));
}

function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function luminance(hex) {
  const rgb = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(hexA, hexB) {
  const la = luminance(hexA);
  const lb = luminance(hexB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const css = fs.readFileSync(tokensPath, 'utf8');

const TEXT_TOKENS = [
  '--text',
  '--text-sub',
  '--accent-text',
  '--danger',
  '--success',
  '--warning',
  '--cat-akademik',
  '--cat-pekerjaan',
  '--cat-personal',
  '--cat-lainnya',
];
const BG_TOKENS = ['--bg-panel', '--bg-card', '--bg-card-hi'];
const CAT_TOKENS = ['--cat-akademik', '--cat-pekerjaan', '--cat-personal', '--cat-lainnya'];

let anyFail = false;

for (const theme of ['dark', 'light']) {
  const tokens = extractThemeBlock(css, theme);
  const tintPct = parseFloat(tokens['--tint']);

  console.log(`\n=== Tema: ${theme} (tint=${tintPct}%) ===`);
  console.log('Pasangan | FG / BG | Rasio | Syarat | Status');

  function check(label, fgHex, bgHex, minRatio) {
    const ratio = contrastRatio(fgHex, bgHex);
    const ok = ratio >= minRatio;
    if (!ok) anyFail = true;
    console.log(
      `${label} | ${fgHex.toUpperCase()} / ${bgHex.toUpperCase()} | ${ratio.toFixed(2)}:1 | >=${minRatio}:1 | ${ok ? 'LULUS' : 'GAGAL'}`
    );
  }

  for (const fg of TEXT_TOKENS) {
    for (const bg of BG_TOKENS) {
      check(`${fg} on ${bg}`, tokens[fg], tokens[bg], 4.5);
    }
  }

  check('--on-accent on --accent', tokens['--on-accent'], tokens['--accent'], 4.5);

  for (const cat of CAT_TOKENS) {
    const mixedBg = rgbToHex(mixRgb(tokens[cat], tokens['--bg-card'], tintPct));
    check(`${cat} on tint(${cat})/${theme}-card`, tokens[cat], mixedBg, 4.5);
  }

  for (const ui of ['--border-input', '--focus-ring']) {
    for (const bg of ['--bg-panel', '--bg-card']) {
      check(`${ui} on ${bg}`, tokens[ui], tokens[bg], 3.0);
    }
  }
}

if (anyFail) {
  console.log('\nRINGKASAN: Terdapat pasangan GAGAL (lihat tabel di atas).');
} else {
  console.log('\nRINGKASAN: Semua pasangan LULUS.');
}
