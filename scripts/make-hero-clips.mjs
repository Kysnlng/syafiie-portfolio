// Build-time: short, muted, looping hero clips + posters (max 8).
//   npm run clips
// Mix: 3 AI videos, 3 ads/marketing, 2 video content. Only Drive files under 80 MB are used.
// ffmpeg reads just the needed seconds over HTTP (range requests). Vertical → 540p, horizontal → 720p.
// Output: assets/hero-clips/clip-XX.mp4 + clip-XX.webp, data/hero-clips.json
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import sharp from 'sharp';
import { loadEnv, ROOT } from './env.mjs';

const env = loadEnv();
const OUT = path.join(ROOT, 'assets', 'hero-clips');
mkdirSync(OUT, { recursive: true });
const { items } = JSON.parse(readFileSync(path.join(ROOT, 'data', 'works.json'), 'utf8'));
const MAX_BYTES = 1.5 * 1024 * 1024;

// [drive file id, start second, chip label key]  — chosen for variety; all files < 80 MB
const PICKS = [
  ['1_-FmX_dAKHL2p6bxSkhkGojsfOfIV5KW', 0.5, 'ai'],        // AI · Production · Sahiyya+ (3.5 MB)
  ['1U79-54Yac9k2tbUq6u-pJPI61T7oJeN4', 4, 'ads'],          // Video Ads 01 (12 MB)
  ['1HcfDNBtEAPmXt6Pils-iG9ntXAZnQ4VE', 6, 'ai3d'],         // AI · Animation · 3 Bulan Selamat (77 MB)
  ['1AymjYdDuMJ9NhNa5PYqObMLzl0BRB6QU', 8, 'content'],      // Video Content · Shake It Off (8.8 MB)
  ['1gDsIbjpM7drdJIv-4xA-Psm-Bmzwr4AS', 10, 'marketing'],   // Video Marketing · Promo Ilmoore 3 (17 MB, 16:9)
  ['1NgooWRe116V5yZgiwC1z8U0Bc6vBThqi', 3, 'aiugc'],        // AI · UGC · Nak Kurangkan Ubat (24 MB)
  ['1v5I4X_FcfZf6MW3Yetu3nFKHo7WbFQbp', 5, 'ads'],          // Video Ads 03 (28 MB)
  ['1M7dncSD0tYGmZwy_ILGaDOvaVTV0dVf-', 6, 'content'],      // Video Content · Tips Kesihatan 1 (30 MB)
];

const run = (args) => new Promise((res, rej) => execFile(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { timeout: 240000 }, (e) => (e ? rej(e) : res())));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const f of readdirSync(OUT)) rmSync(path.join(OUT, f));
const manifest = [];
let n = 0;
for (const [id, start, label] of PICKS) {
  const item = items.find((x) => x.driveFileId === id && x.type === 'video');
  if (!item) { console.warn('  ! not in works.json:', id); continue; }
  n++;
  const name = `clip-${String(n).padStart(2, '0')}`;
  const mp4 = path.join(OUT, `${name}.mp4`);
  const wide = item.width > item.height;
  const vf = wide ? 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=25' : 'scale=540:960:force_original_aspect_ratio=increase,crop=540:960,fps=25';
  const url = `https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true&key=${env.DRIVE_API_KEY}`;
  process.stdout.write(`${name} ← ${item.title} … `);
  let ok = false;
  for (let attempt = 1; attempt <= 5 && !ok; attempt++) {
    for (const crf of [30, 33, 36]) {        // tighten quality until it fits the 1.5 MB budget
      try {
        await run(['-ss', String(start), '-t', '5', '-i', url, '-an', '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
        ok = true;
        if (statSync(mp4).size <= MAX_BYTES) break;
      } catch { ok = false; break; }
    }
    if (!ok) await sleep(2000 * 2 ** attempt + Math.random() * 1000);   // backoff on Drive throttling
  }
  if (!ok) { console.log('FAILED'); n--; continue; }
  const poster = path.join(OUT, `${name}.webp`);
  const tmp = path.join(OUT, `${name}.tmp.jpg`);
  await run(['-ss', '0.3', '-i', mp4, '-frames:v', '1', '-q:v', '3', tmp]);
  await sharp(tmp).webp({ quality: 72 }).toFile(poster);
  const posterSm = path.join(OUT, `${name}-sm.webp`);                        // small poster for the reel cards
  await sharp(tmp).resize({ width: wide ? 400 : 300 }).webp({ quality: 70 }).toFile(posterSm); rmSync(tmp);
  console.log(`${(statSync(mp4).size / 1024).toFixed(0)} KB`);
  manifest.push({ src: `assets/hero-clips/${name}.mp4`, poster: `assets/hero-clips/${name}.webp`, posterSm: `assets/hero-clips/${name}-sm.webp`, label, wide, workId: item.id });
}
writeFileSync(path.join(ROOT, 'data', 'hero-clips.json'), JSON.stringify(manifest, null, 2));
console.log(`✓ ${manifest.length} hero clips`);
