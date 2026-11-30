// Captures clean full-page screenshots of the running site for the showcase image.
//   (server must be running: npm run dev)   node scripts/showcase-capture.mjs
// Output: showcase/desktop-full.png (1440 @2x), showcase/mobile-full.png (390 @3x)
//         showcase/.breaks-*.json (rects used to cut columns at safe places)
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './env.mjs';

const URL = process.env.SITE_URL || 'http://localhost:5173/';
const OUT = path.join(ROOT, 'showcase');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });

async function capture(name, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: 'light', reducedMotion: 'no-preference', locale: 'en-US' });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('lang', 'en'); } catch {} });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await sleep(2600); // intro finishes (< 2s)

  // force eager loading, then slowly scroll the whole page to trigger lazy-load + reveal animations
  await page.evaluate(() => document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; }));
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    const step = Math.round(innerHeight * 0.4);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 260)); }
    scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 500));
    scrollTo(0, 0);
  });
  // the portfolio renders when it nears the viewport and builds long carousels in idle chunks: wait for all cards
  await page.waitForFunction(() => { const n = Number(document.querySelector('[data-car-n]')?.textContent || 0); return n > 0 && document.querySelectorAll('.carousel__track .card').length >= n; }, null, { timeout: 15000 });
  await page.evaluate(() => document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; }));
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
  await sleep(1200);

  // freeze the page on a good frame & make fixed elements screenshot-safe
  const fab = await page.evaluate((desktop) => {
    document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-in'));
    document.querySelectorAll('video').forEach((v) => v.pause());
    const vh = innerHeight;
    // lock viewport-relative sizes so the tall capture doesn't stretch them
    const track = document.querySelector('.carousel__track');
    const active = track.querySelector('.card.is-active');
    if (active) track.style.setProperty('--h', `${active.offsetHeight}px`);
    const css = document.createElement('style');
    css.textContent = `
      *, *::before, *::after { transition: none !important; }
      .reel__track, .spark, .rec-dot, .mobile-kenburns .clip img { animation-play-state: paused !important; }
      body { position: relative; }
      body::before { position: absolute !important; }  /* paper grain covers the whole page once */
      .lb { display: none !important; }`;
    document.head.append(css);
    // floating WhatsApp button: show it once, where it sits on the first screen
    const f = document.querySelector('.fab');
    // desktop: the button only appears after the hero, so it isn't part of the top-of-page view
    if (desktop) { f.classList.remove('is-visible'); f.style.display = 'none'; }
    const visible = f.classList.contains('is-visible');
    if (visible) {
      const r = f.getBoundingClientRect();
      Object.assign(f.style, { position: 'absolute', top: `${r.top}px`, bottom: 'auto', transform: 'none' });
    }
    return { visible, vh };
  }, name === 'desktop');
  await sleep(300);

  const breaks = await page.evaluate(() => {
    const sel = 'h1, h2, p, a.btn, .sticker, .clip, .card, .chip, .chips, .view-toggle, .lang, .nav, .contact__roles li, .footer, .carousel, .tear, .note, .hero__services, .pillars, .pillar, .work__bar, .tags, .cat-cta';
    const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.bottom + scrollY)]; };
    const rects = [...document.querySelectorAll(sel)].map(box).filter(([a, b]) => b > a);
    // keep groups together: chips + their description, heading + toggle
    // heading → pillar cards → chips → description/toggle stay in one column
    rects.push([box(document.querySelector('.work__head'))[0], box(document.querySelector('.work__bar'))[1]]);
    const sections = [...document.querySelectorAll('.hero, .reel, .work, .pillars, .work__body, .carousel, .cat-cta, .contact, .contact__inner, .footer')].map((e) => Math.round(e.getBoundingClientRect().top + scrollY));
    return { height: document.documentElement.scrollHeight, width: document.documentElement.clientWidth, rects, sections };
  });
  writeFileSync(path.join(OUT, `.breaks-${name}.json`), JSON.stringify({ ...breaks, fab }, null, 1));

  await page.screenshot({ path: path.join(OUT, `${name}-full.png`), fullPage: true, animations: 'disabled' });
  console.log(`✓ showcase/${name}-full.png  (${breaks.width}×${breaks.height} css px)`);
  await ctx.close();
}

await capture('desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await capture('mobile', {
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
});
await browser.close();
