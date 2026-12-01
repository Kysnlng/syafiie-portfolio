// Production build for static hosts (Vercel, Netlify, Cloudflare Pages…):
// copies ONLY the files the site needs into dist/ (no scripts, no .env, no reports).
//   node scripts/build-dist.mjs        (Vercel runs this — see vercel.json)
// The Drive sync is NOT run here: data/works.json and assets/ are committed, so the
// host needs no API key. Run `npm run sync:drive` locally, commit, push.
import { cpSync, existsSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './env.mjs';

const DIST = path.join(ROOT, 'dist');

// 1) WhatsApp number: uses WHATSAPP_NUMBER from .env or the host's environment variables;
//    if neither is set, the committed data/config.js is kept as is.
execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'write-config.mjs')], { stdio: 'inherit' });

// 2) copy the public files
const PUBLIC = [
  'index.html',
  'css',
  'js',
  'data/config.js', 'data/works.json', 'data/hero-clips.json',
  'assets/favicon.svg', 'assets/og.jpg', 'assets/fonts', 'assets/works', 'assets/hero-clips',
  'assets/syafiie-cartoon.png', 'assets/syafiie-cartoon.webp', 'assets/syafiie-cartoon-360.webp', 'assets/syafiie-cartoon-480.webp',
];
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
const missing = [];
for (const p of PUBLIC) {
  const src = path.join(ROOT, p);
  if (!existsSync(src)) { missing.push(p); continue; }
  cpSync(src, path.join(DIST, p), { recursive: true });
}
if (missing.length) { console.error(`✗ Missing files: ${missing.join(', ')}`); process.exit(1); }

const size = (dir) => readdirSync(dir).reduce((t, f) => { const s = statSync(path.join(dir, f)); return t + (s.isDirectory() ? size(path.join(dir, f)) : s.size); }, 0);
console.log(`✓ dist/ ready (${(size(DIST) / 1024 / 1024).toFixed(1)} MB)`);
