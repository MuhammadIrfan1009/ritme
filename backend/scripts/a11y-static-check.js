import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const frontendDir = path.join(rootDir, 'frontend');

function parseTokens(cssText) {
  const tokens = {};
  const regex = /--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g;
  let m;
  while ((m = regex.exec(cssText)) !== null) {
    tokens[`--${m[1]}`] = m[2].toUpperCase();
  }
  return tokens;
}

function luminance(hex) {
  const rgb = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(hexA, hexB) {
  const la = luminance(hexA);
  const lb = luminance(hexB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const tokensCss = fs.readFileSync(path.join(frontendDir, 'css/tokens.css'), 'utf8');
const tokens = parseTokens(tokensCss);

const pairs = [
  ['--text', '--bg'],
  ['--text', '--surface'],
  ['--text', '--elevated'],
  ['--text-muted', '--bg'],
  ['--text-muted', '--surface'],
  ['--text-muted', '--elevated'],
  ['--text-subtle', '--bg'],
  ['--text-subtle', '--surface'],
  ['--text-subtle', '--elevated'],
  ['--primary-text', '--primary'],
  ['--primary-text', '--primary-hover'],
  ['--primary-text', '--primary-pressed'],
  ['--success', '--bg'],
  ['--success', '--surface'],
  ['--warning', '--bg'],
  ['--warning', '--surface'],
  ['--danger', '--bg'],
  ['--danger', '--surface'],
];

console.log('=== Tabel Kontras WCAG 2.1 (tokens.css) ===');
console.log('Pasangan | Nilai | Rasio | Status (>=4.5:1)');
for (const [fg, bg] of pairs) {
  const ratio = contrastRatio(tokens[fg], tokens[bg]);
  const status = ratio >= 4.5 ? 'LULUS' : 'DI BAWAH 4.5:1';
  console.log(`${fg} / ${bg} | ${tokens[fg]} / ${tokens[bg]} | ${ratio.toFixed(2)}:1 | ${status}`);
}

console.log('\n=== Pemeriksaan Statis HTML & CSS ===');
const htmlFiles = fs.readdirSync(frontendDir).filter((f) => f.endsWith('.html')).sort();
for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(frontendDir, file), 'utf8');
  const hasLangId = /<html[^>]*\blang="id"/.test(html);
  const hasViewport = /<meta[^>]*\bname="viewport"/.test(html);
  console.log(`HTML ${file}: lang="id"=${hasLangId}, meta-viewport=${hasViewport}`);
}

const cssDir = path.join(frontendDir, 'css');
const cssFiles = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css')).sort();
let hasReducedMotion = false;
let hasFocusVisible = false;
let hasTouchToken = false;
const outlineNoneHits = [];

for (const file of cssFiles) {
  const css = fs.readFileSync(path.join(cssDir, file), 'utf8');
  if (css.includes('prefers-reduced-motion')) hasReducedMotion = true;
  if (css.includes(':focus-visible')) hasFocusVisible = true;
  if (css.includes('--touch-target-min')) hasTouchToken = true;

  const lines = css.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (/outline\s*:\s*(none|0)\b/i.test(line)) {
      outlineNoneHits.push(`${file}:${idx + 1}: ${line.trim()}`);
    }
  });
}

console.log(`CSS prefers-reduced-motion=${hasReducedMotion}, :focus-visible=${hasFocusVisible}, --touch-target-min=${hasTouchToken}`);
console.log(`CSS outline:none/0 hits (${outlineNoneHits.length}): ${outlineNoneHits.join(' | ')}`);
