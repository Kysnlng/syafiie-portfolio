// Build-time: produces short, muted, looping web MP4s + JPG posters for the hero collage.
//   npm run clips
// 1. If assets/hero-clips/source/ has MP4s, those are used.
// 2. Otherwise a picked set of Drive videos is streamed via the Drive API (alt=media)
//    and only the needed seconds are read by ffmpeg (HTTP range requests).
// Output: assets/hero-clips/clip-XX.mp4 + clip-XX.jpg and data/hero-clips.json
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { loadEnv, ROOT } from './env.mjs';

const env = loadEnv();
const OUT_DIR = path.join(ROOT, 'assets', 'hero-clips');
const SRC_DIR = path.join(OUT_DIR, 'source');
mkdirSync(OUT_DIR, { recursive: true });

const { videos } = JSON.parse(readFileSync(path.join(ROOT, 'data', 'videos.json'), 'utf8'));

// Spread across categories; label chip shown on each card.
const LABELS = { Production: 'Ad edit', Story: 'Story ad', Headtalk: 'Headtalk', Testimonial: 'AI video', Animation: '3D animation', UGC: 'UGC' };
const PICKS = [ // [filename contains, start second]
  ['Sahiyya+.mp4', 0.5], ['Zippo', 2], ['UGC Honey Cream.mp4', 1], ['nak kurangkan ubat', 3],
  ['buahpinggang3D', 4], ['QIS TESTI', 6], ['Kategori5', 5], ['rutin pagi simple', 2],
  ['3bhnselamat', 5], ['5TahunLepas', 8], ['UGC Honey Cream 2', 1], ['Puan', 6],
];

function run(args) { execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' }); }

const jobs = [];
const local = existsSync(SRC_DIR) ? readdirSync(SRC_DIR).filter((f) => /\.mp4$/i.test(f)) : [];
if (local.length) {
  local.forEach((f, i) => jobs.push({ input: path.join(SRC_DIR, f), start: 1, label: 'Video edit', title: f, id: null }));
} else {
  for (const [needle, start] of PICKS) {
    const v = videos.find((x) => x.filename.includes(needle));
    if (!v) { console.warn('  ! pick not found:', needle); continue; }
    jobs.push({
      input: `https://www.googleapis.com/drive/v3/files/${v.driveFileId}?alt=media&key=${env.DRIVE_API_KEY}`,
      start, label: LABELS[v.category], title: v.title, id: v.id, category: v.category,
    });
  }
}

const manifest = [];
jobs.forEach((j, i) => {
  const n = String(i + 1).padStart(2, '0');
  const mp4 = path.join(OUT_DIR, `clip-${n}.mp4`);
  const jpg = path.join(OUT_DIR, `clip-${n}.jpg`);
  process.stdout.write(`clip-${n} ← ${j.title} … `);
  try {
    // 6s, muted, 720px tall, crop to 9:16 so every card is uniform, faststart for instant play.
    run(['-ss', String(j.start), '-t', '6', '-i', j.input, '-an',
      '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,scale=-2:720,fps=25',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-profile:v', 'main', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', mp4]);
    run(['-ss', '0.4', '-i', mp4, '-frames:v', '1', '-q:v', '5', jpg]);
    console.log(`${(statSync(mp4).size / 1024).toFixed(0)} KB`);
    manifest.push({ src: `assets/hero-clips/clip-${n}.mp4`, poster: `assets/hero-clips/clip-${n}.jpg`, label: j.label, title: j.title, videoId: j.id, category: j.category });
  } catch (e) {
    console.log('FAILED');
  }
});
writeFileSync(path.join(ROOT, 'data', 'hero-clips.json'), JSON.stringify(manifest, null, 2));
console.log(`✓ ${manifest.length}/${jobs.length} hero clips`);
