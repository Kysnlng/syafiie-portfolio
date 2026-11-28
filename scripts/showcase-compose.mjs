// Composes the case-study showcase from showcase/desktop-full.png + mobile-full.png.
//   node scripts/showcase-compose.mjs
// Output: showcase/syafiie-site-showcase.png/.jpg (4000px wide, desktop + mobile)
//         showcase/syafiie-showcase-desktop.png/.jpg, showcase/syafiie-showcase-mobile.png/.jpg
// Columns are cut only at "safe" lines (never through a heading, card, clip or the portrait),
// pre-scaled with Lanczos in Sharp, then laid out in HTML and rendered by Playwright so the
// labels use the site's own display font.
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './env.mjs';

const DIR = path.join(ROOT, 'showcase');
const TMP = path.join(ROOT, '.cache', 'showcase');
mkdirSync(TMP, { recursive: true });

const SRC = {
  desktop: { png: path.join(DIR, 'desktop-full.png'), dpr: 2, meta: JSON.parse(readFileSync(path.join(DIR, '.breaks-desktop.json'))) },
  mobile: { png: path.join(DIR, 'mobile-full.png'), dpr: 3, meta: JSON.parse(readFileSync(path.join(DIR, '.breaks-mobile.json'))) },
};

// ---------- 1. choose cut lines ----------
function isSafe(y, rects) { return !rects.some(([a, b]) => y > a - 6 && y < b + 6); }
function cuts(meta, n) {
  const H = meta.height, out = [0];
  for (let i = 1; i < n; i++) {
    const ideal = (H * i) / n;
    let best = null;
    for (let d = 0; d < H * 0.22 && best == null; d += 2) {
      for (const y of [ideal - d, ideal + d]) if (y > out.at(-1) + 200 && y < H - 200 && isSafe(y, meta.rects)) { best = Math.round(y); break; }
    }
    out.push(best ?? Math.round(ideal));
  }
  out.push(H);
  return out;
}
const segs = (c) => c.slice(0, -1).map((y, i) => [y, c[i + 1]]);

// ---------- 2. layout maths ----------
const GAP = 26, GROUP_GAP = 150, MARGIN_X = 150, TOP = 250, BOTTOM = 170;
function plan(groups, { width, colH }) {
  // groups: [{key, n}] → columns with css-px heights; all groups share a max column height (in output px)
  const g = groups.map(({ key, n }) => {
    const m = SRC[key].meta; const s = segs(cuts(m, n));
    return { key, n, segs: s, cssW: m.width, maxCss: Math.max(...s.map(([a, b]) => b - a)) };
  });
  // output px per css px is chosen per group so both groups' tallest column = colH
  const widthFor = (H) => g.reduce((t, x) => t + x.n * x.cssW * (H / x.maxCss) + (x.n - 1) * GAP, 0) + (g.length - 1) * GROUP_GAP + 2 * MARGIN_X;
  let H = colH;
  if (width) { // solve colH for a fixed canvas width (linear)
    const fixed = g.reduce((t, x) => t + (x.n - 1) * GAP, 0) + (g.length - 1) * GROUP_GAP + 2 * MARGIN_X;
    const perH = g.reduce((t, x) => t + (x.n * x.cssW) / x.maxCss, 0);
    H = Math.floor((width - fixed) / perH);
  }
  g.forEach((x) => { x.scale = H / x.maxCss; x.colW = Math.round(x.cssW * x.scale); });
  return { groups: g, colH: H, width: Math.round(width || widthFor(H)), height: H + TOP + BOTTOM };
}

// pick the most legible combination for the main image (bigger desktop scale, columns of similar height)
let bestMain = null;
for (const dn of [2, 3]) for (const mn of [3, 4]) {
  const p = plan([{ key: 'desktop', n: dn }, { key: 'mobile', n: mn }], { width: 4000 });
  const ratio = p.width / p.height;
  const evenness = Math.min(...p.groups.map((x) => Math.min(...x.segs.map(([a, b]) => b - a)) / x.maxCss));
  const score = p.groups[0].scale * evenness * (ratio > 2.8 ? 0.6 : 1);
  console.log(`desktop ${dn} cols × mobile ${mn} cols → ${p.width}×${p.height}, desktop scale ${p.groups[0].scale.toFixed(2)}, evenness ${evenness.toFixed(2)}`);
  if (!bestMain || score > bestMain.score) bestMain = { ...p, score, dn, mn };
}
console.log(`→ using desktop ${bestMain.dn} × mobile ${bestMain.mn}`);

// ---------- 3. slice + resize columns ----------
async function slices(p) {
  for (const x of p.groups) {
    const { png, dpr } = SRC[x.key];
    x.files = [];
    for (let i = 0; i < x.segs.length; i++) {
      const [a, b] = x.segs[i];
      const out = path.join(TMP, `${x.key}-${x.n}-${p.colH}-${i}.png`);
      const h = Math.round((b - a) * x.scale);
      await sharp(png).extract({ left: 0, top: a * dpr, width: x.cssW * dpr, height: (b - a) * dpr })
        .resize(x.colW, h, { kernel: 'lanczos3' }).sharpen({ sigma: 0.5 }).png().toFile(out);
      x.files.push({ file: out, h });
    }
  }
}

// ---------- 4. render ----------
const fontCss = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=DM+Sans:opsz,wght@9..40,400..700&display=block';
function html(p) {
  let x = MARGIN_X;
  const cols = [], labels = [];
  for (const gr of p.groups) {
    const groupW = gr.n * gr.colW + (gr.n - 1) * GAP;
    labels.push(`<div class="label" style="left:${x}px;width:${groupW}px"><span class="dot"></span>${gr.key === 'desktop' ? 'Desktop' : 'Mobile'}<span class="meta">${gr.key === 'desktop' ? '1440 px' : '390 px'}</span></div>`);
    gr.files.forEach((f, i) => {
      cols.push(`<img class="col ${gr.key}" src="file:///${f.file.replace(/\\/g, '/')}" style="left:${x + i * (gr.colW + GAP)}px;top:${TOP}px;width:${gr.colW}px;height:${f.h}px">`);
    });
    x += groupW + GROUP_GAP;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${fontCss}"><style>
    html,body{margin:0;width:${p.width}px;height:${p.height}px;overflow:hidden}
    body{position:relative;background:#EDE5D8;font-family:'DM Sans',sans-serif;color:#17131F}
    .bg{position:absolute;inset:-12%;filter:blur(110px) saturate(1.05);background:
      radial-gradient(38% 46% at 12% 18%, #FFC9A8 0%, transparent 70%),
      radial-gradient(34% 40% at 88% 14%, #FFE7A3 0%, transparent 70%),
      radial-gradient(46% 52% at 72% 92%, #FF8A5C 0%, transparent 72%),
      radial-gradient(40% 48% at 22% 96%, #C9B8E8 0%, transparent 72%),
      radial-gradient(60% 60% at 50% 50%, #F6EFE4 0%, transparent 80%),
      linear-gradient(160deg,#F3E9DB,#EBD9C6)}
    .grain{position:absolute;inset:0;opacity:.18;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 .1 0 0 0 0 .08 0 0 0 0 .12 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
    .title{position:absolute;left:${MARGIN_X}px;top:78px;font:800 46px/1 'Archivo';font-stretch:115%;letter-spacing:-.02em;text-transform:uppercase;display:flex;align-items:center;gap:18px}
    .title .rec{width:18px;height:18px;border-radius:50%;background:#FF4A1C}
    .title small{font:600 26px/1 'DM Sans';text-transform:none;letter-spacing:0;color:#6A6274;margin-left:10px}
    .label{position:absolute;top:${TOP - 70}px;display:flex;align-items:center;gap:12px;font:800 30px/1 'Archivo';font-stretch:112%;letter-spacing:.02em;text-transform:uppercase}
    .label .dot{width:12px;height:12px;border-radius:50%;background:#FF4A1C}
    .label .meta{font:600 22px/1 'DM Sans';letter-spacing:.04em;color:#6A6274;text-transform:none;margin-left:6px}
    .col{position:absolute;display:block;border-radius:22px;box-shadow:0 2px 4px rgba(23,19,31,.06),0 30px 60px -22px rgba(23,19,31,.42),0 0 0 1px rgba(23,19,31,.06);image-rendering:auto}
    .col.mobile{border-radius:30px}
  </style></head><body><div class="bg"></div><div class="grain"></div>
  <div class="title"><span class="rec"></span>Muhammad Syafiie bin Mokhtar<small>Video Editor | Content Editor | Content Creator</small></div>
  ${labels.join('')}${cols.join('')}</body></html>`;
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
async function render(p, name) {
  await slices(p);
  const file = path.join(TMP, `${name}.html`);
  writeFileSync(file, html(p));
  const page = await browser.newPage({ viewport: { width: p.width, height: p.height }, deviceScaleFactor: 1 });
  await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
  const png = path.join(DIR, `${name}.png`);
  await page.screenshot({ path: png });
  await page.close();
  await sharp(png).resize({ width: Math.min(2000, p.width) }).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(DIR, `${name}.jpg`));
  console.log(`✓ showcase/${name}.png  ${p.width}×${p.height}  (+ .jpg)`);
}

await render(bestMain, 'syafiie-site-showcase');
await render(plan([{ key: 'desktop', n: bestMain.dn }], { width: 4000 }), 'syafiie-showcase-desktop');
await render(plan([{ key: 'mobile', n: bestMain.mn }], { colH: 2300 }), 'syafiie-showcase-mobile');
await browser.close();
