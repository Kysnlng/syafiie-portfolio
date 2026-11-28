// Build-time: saves a small WebP poster for every Drive video to assets/posters/<driveFileId>.webp.
// Source: Drive thumbnail (sz=w800); falls back to grabbing a frame from the video itself.
//   npm run posters            (skips posters that already exist)
//   npm run posters -- --force
// The site falls back to Drive's thumbnail URL, then to a styled placeholder.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { loadEnv, ROOT } from './env.mjs';

const env = loadEnv();
const force = process.argv.includes('--force');
const DIR = path.join(ROOT, 'assets', 'posters');
mkdirSync(DIR, { recursive: true });
const file = path.join(ROOT, 'data', 'videos.json');
const data = JSON.parse(readFileSync(file, 'utf8'));
const failed = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const v of data.videos) {
  const out = path.join(DIR, `${v.driveFileId}.webp`);
  const rel = `assets/posters/${v.driveFileId}.webp`;
  if (!force && existsSync(out)) { v.poster = rel; continue; }
  const at = v.duration ? Math.min(3, Math.max(0.5, v.duration * 0.15)) : 1.5;
  const url = `https://www.googleapis.com/drive/v3/files/${v.driveFileId}?alt=media&key=${env.DRIVE_API_KEY}`;
  const enc = ['-frames:v', '1', '-vf', 'scale=480:-2', '-c:v', 'libwebp', '-quality', '72', out];
  const ff = (args) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args, ...enc], { stdio: 'pipe', timeout: 120000 });
  // 1st choice: Drive's own thumbnail (light, no key). 2nd: grab a frame from the video (key, rate-limited).
  const thumb = () => ff(['-i', `https://drive.google.com/thumbnail?id=${v.driveFileId}&sz=w800`]);
  const frame = () => ff(['-ss', String(at), '-i', url]);
  try {
    try { thumb(); } catch { try { frame(); } catch { console.log('  …rate-limited, waiting 60s'); await sleep(60000); frame(); } }
    await sleep(400);
    v.poster = rel;
    console.log(`✓ ${v.title} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
  } catch {
    failed.push(v.title);
    console.log(`✗ ${v.title} — will use Drive thumbnail`);
  }
}
writeFileSync(file, JSON.stringify(data, null, 2));
console.log(`Posters: ${data.videos.length - failed.length}/${data.videos.length}`, failed.length ? failed : '');
