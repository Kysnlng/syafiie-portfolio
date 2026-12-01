// Builds the link-preview image (WhatsApp, Facebook, LinkedIn, X): assets/og.jpg, 1200×630.
//   node scripts/make-og.mjs      (needs Microsoft Edge or set PW_CHANNEL=chrome)
// Rendered as HTML with the site's own fonts, colours, sticker and hero-clip posters.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT } from './env.mjs';

const file = (p) => 'file:///' + path.join(ROOT, p).replace(/\\/g, '/');
const clips = JSON.parse(readFileSync(path.join(ROOT, 'data', 'hero-clips.json'), 'utf8')).filter((c) => !c.wide);
const posters = clips.slice(0, 4).map((c) => ({ src: file(c.poster), label: { ai: 'AI video', ai3d: 'AI · 3D', aiugc: 'AI · UGC', ads: 'Video ad', marketing: 'Marketing', content: 'Content' }[c.label] || c.label }));
const DOMAIN = 'syafiiemokhtarportfolio.com';

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Archivo; src: url(${file('assets/fonts/archivo.woff2')}) format('woff2'); font-weight: 700 900; font-stretch: 100% 125%; }
@font-face { font-family: 'DM Sans'; src: url(${file('assets/fonts/dmsans.woff2')}) format('woff2'); font-weight: 400 700; }
@font-face { font-family: Caveat; src: url(${file('assets/fonts/caveat.woff2')}) format('woff2'); font-weight: 600; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; overflow: hidden; }
body { position: relative; background: #F3EEE5; color: #17131F; font-family: 'DM Sans', sans-serif; }
body::before { content: ''; position: absolute; inset: 0; opacity: .35; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 .09 0 0 0 0 .07 0 0 0 0 .12 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }
.left { position: absolute; left: 60px; top: 70px; width: 640px; z-index: 3; }
.roles { display: flex; align-items: center; gap: 12px; font: 500 19px/1 'DM Sans'; color: #6A6274; }
.rec { display: inline-flex; align-items: center; gap: 7px; padding: 6px 11px 6px 10px; border-radius: 6px; background: #17131F; color: #F3EEE5; font: 700 13px/1 'DM Sans'; letter-spacing: .14em; }
.rec i { width: 9px; height: 9px; border-radius: 50%; background: #FF4A1C; }
h1 { margin-top: 28px; font: 900 80px/.86 Archivo; font-stretch: 118%; letter-spacing: -.035em; text-transform: uppercase; }
h1 span { display: block; }
h1 .accent { color: #FF4A1C; display: flex; align-items: flex-end; gap: 18px; }
h1 .bin { font: 600 38px/1 Caveat; text-transform: none; letter-spacing: 0; color: #17131F; transform: rotate(-5deg) translateY(-14px); }
.offer { margin-top: 26px; max-width: 560px; font: 500 24px/1.32 'DM Sans'; letter-spacing: -.01em; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 26px; max-width: 640px; }
.chips span { height: 34px; padding: 0 13px; display: inline-flex; align-items: center; border-radius: 999px; border: 1.5px solid rgba(23,19,31,.18); background: rgba(255,255,255,.5); font: 600 15px/1 'DM Sans'; }
.chips span:first-child { background: #17131F; color: #F3EEE5; border-color: #17131F; }
.foot { position: absolute; left: 0; right: 0; bottom: 0; height: 62px; background: #FF4A1C; z-index: 4; display: flex; align-items: center; justify-content: space-between; padding: 0 64px; }
.foot::before { content: ''; position: absolute; left: 0; right: 0; top: -15px; height: 16px; background: #FF4A1C;
  clip-path: polygon(0 60%,4% 20%,8% 70%,12% 30%,17% 80%,21% 25%,26% 65%,31% 15%,35% 70%,40% 35%,45% 85%,49% 30%,54% 60%,58% 10%,63% 70%,67% 30%,72% 75%,77% 25%,81% 65%,86% 20%,90% 70%,95% 35%,100% 60%,100% 100%,0 100%); }
.domain { font: 800 24px/1 Archivo; font-stretch: 110%; letter-spacing: -.01em; color: #17131F; }
.wa { display: inline-flex; align-items: center; gap: 10px; height: 40px; padding: 0 18px; border-radius: 999px; background: #17131F; color: #F3EEE5; font: 700 17px/1 'DM Sans'; }
.wa svg { width: 20px; height: 20px; }
.strip { position: absolute; left: 712px; top: 96px; display: flex; gap: 12px; transform: rotate(-6deg); z-index: 1; }
.clip { position: relative; flex: none; width: 128px; height: 228px; border-radius: 16px; overflow: hidden; box-shadow: 0 18px 34px -16px rgba(23,19,31,.55); }
.clip:nth-child(even) { transform: translateY(26px); }
.clip img { width: 100%; height: 100%; object-fit: cover; display: block; }
.clip b { position: absolute; left: 8px; top: 8px; display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px 5px 7px; border-radius: 999px; background: rgba(23,19,31,.7); color: #fff; font: 600 12px/1 'DM Sans'; }
.clip b::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #FF4A1C; }
.sticker { position: absolute; right: 34px; top: 176px; width: 300px; transform: rotate(4deg); z-index: 3; filter: drop-shadow(0 22px 26px rgba(23,19,31,.32)); }
.spark { position: absolute; z-index: 3; }
</style></head><body>
<div class="left">
  <p class="roles"><span class="rec"><i></i>REC</span>Video Editor | Content Editor | Content Creator</p>
  <h1><span>Muhammad</span><span class="accent">Syafiie<em class="bin">bin Mokhtar</em></span></h1>
  <p class="offer">I edit videos for ads and content, including AI video production.</p>
  <div class="chips"><span>AI Video</span><span>Video Editing</span><span>Video Ads</span><span>Social Media Content</span><span>Design</span></div>
</div>
<div class="strip">${posters.map((p) => `<div class="clip"><img src="${p.src}"><b>${p.label}</b></div>`).join('')}</div>
<img class="sticker" src="${file('assets/syafiie-cartoon.webp')}">
<svg class="spark" style="right:30px;top:150px;width:50px;height:50px" viewBox="0 0 40 40"><path d="M20 0c1.6 10.6 8.4 18.4 20 20-11.6 1.6-18.4 9.4-20 20-1.6-10.6-8.4-18.4-20-20C11.6 18.4 18.4 10.6 20 0Z" fill="#FFD84D" stroke="#17131F" stroke-width="2.2" stroke-linejoin="round"/></svg>
<svg class="spark" style="right:300px;top:330px;width:32px;height:32px" viewBox="0 0 40 40"><path d="m20 2 4.6 11.6L37 12l-8.8 9.2L33 33l-13-6-13 6 4.8-11.8L3 12l12.4 1.6Z" fill="#FF4A1C" stroke="#17131F" stroke-width="2.2" stroke-linejoin="round"/></svg>
<div class="foot"><span class="domain">${DOMAIN}</span>
  <span class="wa"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12.04 2a9.93 9.93 0 0 0-8.5 15.06L2 22l5.06-1.5A9.94 9.94 0 1 0 12.04 2Zm4.5 12c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.17-.29.19-.53.06a6.7 6.7 0 0 1-3.32-2.9c-.25-.43.25-.4.71-1.33.08-.16.04-.3-.02-.42l-.75-1.8c-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.86 2.04 4.76 4.76 0 0 0 1 2.53 10.9 10.9 0 0 0 4.17 3.68c1.55.67 2.16.73 2.93.61.47-.07 1.46-.6 1.66-1.17.2-.58.2-1.07.15-1.17-.06-.1-.22-.17-.47-.29Z"/></svg>Chat on WhatsApp</span></div>
</body></html>`;

const tmp = path.join(ROOT, '.cache', 'og.html');
writeFileSync(tmp, html);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto('file:///' + tmp.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const png = await page.screenshot({ type: 'png' });
await browser.close();
const out = path.join(ROOT, 'assets', 'og.jpg');
await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(out);   // WhatsApp prefers < 300 KB
console.log(`✓ assets/og.jpg 1200×630 (${Math.round(statSync(out).size / 1024)} KB)`);
