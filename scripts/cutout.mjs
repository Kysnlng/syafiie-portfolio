// One-off: turns the generated portrait (flat white bg) into a transparent die-cut sticker PNG.
//   node scripts/cutout.mjs <in> <out.png>
// 1) flood-fill near-white from the edges  2) keep the largest opaque blob (the figure)
// 3) add a white die-cut border + thin ink outline by dilating the mask.
import sharp from 'sharp';
const [,, input, output] = process.argv;
const PAD = 40, WHITE = 16, INK = 4;
const src = await sharp(input).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: '#ffffff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { data, info } = src; const { width: w, height: h } = info; const N = w * h;
const isBg = (p) => { const i = p * 4, r = data[i], g = data[i + 1], b = data[i + 2]; return Math.min(r, g, b) >= 232 && Math.max(r, g, b) - Math.min(r, g, b) < 16; };
const bg = new Uint8Array(N); let q = [];
for (let x = 0; x < w; x++) q.push(x, (h - 1) * w + x);
for (let y = 0; y < h; y++) q.push(y * w, y * w + w - 1);
const nb = (p) => { const x = p % w, a = []; if (x > 0) a.push(p - 1); if (x < w - 1) a.push(p + 1); if (p >= w) a.push(p - w); if (p < N - w) a.push(p + w); return a; };
while (q.length) { const p = q.pop(); if (bg[p] || !isBg(p)) continue; bg[p] = 1; for (const k of nb(p)) if (!bg[k]) q.push(k); }
// largest component of non-bg
const comp = new Int32Array(N).fill(-1); let best = -1, bestSize = 0, id = 0;
for (let s = 0; s < N; s++) {
  if (bg[s] || comp[s] !== -1) continue; let size = 0; q = [s]; comp[s] = id;
  while (q.length) { const p = q.pop(); size++; for (const k of nb(p)) if (!bg[k] && comp[k] === -1) { comp[k] = id; q.push(k); } }
  if (size > bestSize) { bestSize = size; best = id; } id++;
}
const fig = new Uint8Array(N); for (let p = 0; p < N; p++) fig[p] = comp[p] === best ? 1 : 0;
// fill interior holes (white shirt pockets etc. touching nothing outside): anything not reachable from edge without crossing fig
const outside = new Uint8Array(N); q = [];
for (let x = 0; x < w; x++) q.push(x, (h - 1) * w + x);
for (let y = 0; y < h; y++) q.push(y * w, y * w + w - 1);
while (q.length) { const p = q.pop(); if (outside[p] || fig[p]) continue; outside[p] = 1; for (const k of nb(p)) if (!outside[k]) q.push(k); }
// distance transform (chamfer) from figure
const d = new Float32Array(N).fill(1e9); for (let p = 0; p < N; p++) if (!outside[p]) d[p] = 0;
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (x) d[p] = Math.min(d[p], d[p - 1] + 1); if (y) d[p] = Math.min(d[p], d[p - w] + 1); if (x && y) d[p] = Math.min(d[p], d[p - w - 1] + 1.414); if (y && x < w - 1) d[p] = Math.min(d[p], d[p - w + 1] + 1.414); }
for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const p = y * w + x; if (x < w - 1) d[p] = Math.min(d[p], d[p + 1] + 1); if (y < h - 1) d[p] = Math.min(d[p], d[p + w] + 1); if (x < w - 1 && y < h - 1) d[p] = Math.min(d[p], d[p + w + 1] + 1.414); if (y < h - 1 && x) d[p] = Math.min(d[p], d[p + w - 1] + 1.414); }
const out = Buffer.alloc(N * 4);
const clamp = (v) => Math.max(0, Math.min(1, v));
for (let p = 0; p < N; p++) {
  const i = p * 4, dist = d[p];
  if (dist === 0) { out[i] = data[i]; out[i + 1] = data[i + 1]; out[i + 2] = data[i + 2]; out[i + 3] = 255; continue; }
  if (dist <= WHITE) { out[i] = out[i + 1] = out[i + 2] = 255; out[i + 3] = 255; continue; }
  const a = clamp(WHITE + INK + 0.5 - dist); // anti-aliased outer ink edge
  out[i] = 0x17; out[i + 1] = 0x13; out[i + 2] = 0x1f; out[i + 3] = Math.round(255 * a);
}
await sharp(out, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 1 }).resize({ width: 680 }).png({ compressionLevel: 9 }).toFile(output);
console.log('ok', output);
