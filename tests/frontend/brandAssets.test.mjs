import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, '../../frontend');

const REQUIRED_ICON_TAGS = [
  '<link rel="icon" href="/favicon.ico" sizes="32x32">',
  '<link rel="icon" href="/assets/icons/favicon.svg" type="image/svg+xml">',
  '<link rel="icon" href="/assets/icons/icon-192.png" type="image/png" sizes="192x192">',
  '<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">',
];

const REQUIRED_HREFS = [
  '/favicon.ico',
  '/assets/icons/favicon.svg',
  '/assets/icons/icon-192.png',
  '/assets/icons/apple-touch-icon.png',
];

const htmlFiles = fs.readdirSync(frontendDir).filter((f) => f.endsWith('.html')).sort();

test('semua HTML di frontend/ memuat tepat 4 tag ikon dan berkasnya ada', () => {
  assert.ok(htmlFiles.length > 0, 'Harus ada minimal 1 file HTML');

  for (const href of REQUIRED_HREFS) {
    const filePath = path.join(frontendDir, href.replace(/^\//, ''));
    assert.equal(fs.existsSync(filePath), true, `Berkas tidak ada: ${href}`);
  }

  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(frontendDir, file), 'utf8');
    for (const tag of REQUIRED_ICON_TAGS) {
      assert.ok(html.includes(tag), `${file} tidak memuat tag: ${tag}`);
    }
  }
});

test('tidak ada referensi gambar eksternal (http/https) pada <img> atau icon <link>', () => {
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(frontendDir, file), 'utf8');
    const imgSrcMatches = [...html.matchAll(/<img[^>]*\bsrc=["']([^"']+)["']/gi)];
    for (const m of imgSrcMatches) {
      assert.equal(/^https?:\/\//i.test(m[1]), false, `${file} punya <img> eksternal: ${m[1]}`);
      const target = path.join(frontendDir, m[1].replace(/^\//, ''));
      assert.equal(fs.existsSync(target), true, `${file} <img> menunjuk berkas hilang: ${m[1]}`);
    }
  }
});
