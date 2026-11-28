/* Muhammad Syafiie — portfolio runtime.
   Reads only data/videos.json, data/hero-clips.json and data/config.js (no API keys). */

const CFG = window.SITE_CONFIG || { whatsappNumber: '60000000000', whatsappIsPlaceholder: true };
const CATS = ['Production', 'Story', 'Headtalk', 'Testimonial', 'Animation', 'UGC'];
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const mq = (q) => window.matchMedia(q).matches;
const reduceMotion = mq('(prefers-reduced-motion: reduce)');
const lowPower = reduceMotion || navigator.connection?.saveData || mq('(max-width: 640px)') || (navigator.deviceMemory && navigator.deviceMemory <= 2);

/* ---------------- i18n ---------------- */
const T = {
  en: {
    skip: 'Skip to portfolio', 'nav.work': 'Portfolio', 'nav.contact': 'Contact',
    roles: 'Video Editor | Content Editor | Content Creator',
    offer: 'I edit videos for ads and content, including AI video production.',
    'cta.chat': 'Chat on WhatsApp', 'cta.chatShort': 'Chat', 'cta.work': 'View my work', 'cta.likeThis': "Like this? Let's make yours",
    'note.me': "that's me!", 'note.reel': 'tap any clip to watch',
    'work.videos': 'videos', 'work.title': 'Portfolio', 'view.reel': 'Reel', 'view.grid': 'Grid', more: 'Load more',
    'contact.l1': 'Got a video', 'contact.l2': 'to make?', 'contact.sub': "Brands and creators, let's work together.",
    top: 'Back to top', 'lb.hint': 'Swipe or use ← → to browse · Esc to close',
    all: 'All',
    rolesList: ['Video Editor', 'Content Editor', 'Content Creator'],
    desc: {
      All: 'Every edit in one place.',
      Production: 'Product and brand ads, edited to sell.',
      Story: 'Story-led ads that hook early and hold attention.',
      Headtalk: 'Talking-head videos cut for pace and retention.',
      Testimonial: 'AI-generated people talking to camera.',
      Animation: 'Animated and 3D explainer ads.',
      UGC: 'Creator-style videos that feel native to social.',
    },
    catName: (c) => c,
    wa: 'Hi Syafiie, I saw your portfolio and I\'d like to work with you.',
    waVideo: (t) => `Hi Syafiie, I saw "${t}" in your portfolio and I'd like a video like this.`,
    clipLabels: { 'Ad edit': 'Ad edit', 'Story ad': 'Story ad', Headtalk: 'Headtalk', 'AI video': 'AI video', '3D animation': '3D animation', UGC: 'UGC' },
    watch: 'Watch', of: 'of', pageTitle: 'Muhammad Syafiie · Video Editor',
  },
  ms: {
    skip: 'Langkau ke portfolio', 'nav.work': 'Portfolio', 'nav.contact': 'Hubungi',
    roles: 'Editor Video | Editor Kandungan | Pencipta Kandungan',
    offer: 'Saya edit video untuk iklan dan kandungan, termasuk penghasilan video AI.',
    'cta.chat': 'Chat di WhatsApp', 'cta.chatShort': 'Chat', 'cta.work': 'Lihat hasil kerja', 'cta.likeThis': 'Suka? Jom buat untuk anda',
    'note.me': 'ini saya!', 'note.reel': 'tekan klip untuk tonton',
    'work.videos': 'video', 'work.title': 'Portfolio', 'view.reel': 'Reel', 'view.grid': 'Grid', more: 'Lagi',
    'contact.l1': 'Ada video', 'contact.l2': 'nak dibuat?', 'contact.sub': 'Jenama dan kreator, jom kerja sama.',
    top: 'Ke atas', 'lb.hint': 'Leret atau guna ← → · Esc untuk tutup',
    all: 'Semua',
    rolesList: ['Editor Video', 'Editor Kandungan', 'Pencipta Kandungan'],
    desc: {
      All: 'Semua hasil suntingan di satu tempat.',
      Production: 'Iklan produk dan jenama, disunting untuk menjual.',
      Story: 'Iklan bercerita yang menarik perhatian dari awal.',
      Headtalk: 'Video talking-head dengan rentak yang kekalkan penonton.',
      Testimonial: 'Watak AI bercakap terus ke kamera.',
      Animation: 'Iklan animasi dan 3D.',
      UGC: 'Video gaya kreator yang terasa asli di media sosial.',
    },
    catName: (c) => ({ Production: 'Produksi', Story: 'Cerita', Animation: 'Animasi', Testimonial: 'Testimoni' }[c] || c),
    wa: 'Hi Syafiie, saya dah tengok portfolio anda dan nak bekerjasama.',
    waVideo: (t) => `Hi Syafiie, saya nampak "${t}" dalam portfolio anda dan nak video macam ni.`,
    clipLabels: { 'Ad edit': 'Edit iklan', 'Story ad': 'Iklan cerita', Headtalk: 'Headtalk', 'AI video': 'Video AI', '3D animation': 'Animasi 3D', UGC: 'UGC' },
    watch: 'Tonton', of: 'daripada', pageTitle: 'Muhammad Syafiie · Editor Video',
  },
};
let lang = (localStorage.getItem('lang') || (navigator.language || '').toLowerCase().startsWith('ms') && 'ms') || 'en';
if (!T[lang]) lang = 'en';
const t = (k) => T[lang][k];

const waHref = (text) => `https://wa.me/${CFG.whatsappNumber}?text=${encodeURIComponent(text)}`;
if (CFG.whatsappIsPlaceholder) console.warn('[portfolio] WHATSAPP_NUMBER is a placeholder — set it in .env and run `npm run config`.');

function applyLang() {
  document.documentElement.lang = lang === 'ms' ? 'ms' : 'en';
  document.title = t('pageTitle');
  $$('[data-i18n]').forEach((el) => { const v = t(el.dataset.i18n); if (typeof v === 'string') el.textContent = v; });
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $$('[data-wa]:not([data-wa-ctx])').forEach((a) => { a.href = waHref(t('wa')); });
  $('.fab').setAttribute('aria-label', t('cta.chat'));
  $('[data-roles]').innerHTML = t('rolesList').map((r) => `<li>${r}</li>`).join('');
  $$('.clip__chip').forEach((c) => { c.textContent = t('clipLabels')[c.dataset.label] || c.dataset.label; });
  if (state.videos.length) { renderChips(); updateDesc(); refreshCardTags(); }
  if (lb.index > -1) lbUpdateMeta();
}
$$('[data-lang]').forEach((b) => b.addEventListener('click', () => { lang = b.dataset.lang; localStorage.setItem('lang', lang); applyLang(); }));

/* ---------------- Intro: split name into chars ---------------- */
$$('.hero__name .word').forEach((w, li) => {
  const text = w.textContent; w.textContent = ''; w.setAttribute('aria-label', text);
  [...text].forEach((ch, ci) => { const s = document.createElement('span'); s.className = 'char'; s.setAttribute('aria-hidden', 'true'); s.textContent = ch; s.style.setProperty('--ci', ci); s.style.setProperty('--li', li); w.append(s); });
});
void document.body.offsetWidth; // commit the hidden state, then start the reveal
setTimeout(() => document.documentElement.classList.remove('is-loading'), 40);

/* ---------------- Helpers ---------------- */
const fmtDur = (s) => (s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
const ratioOf = (v) => (v.width && v.height ? v.width / v.height : 9 / 16);
const posterOf = (v) => v.poster || v.thumbnail;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6Z"/></svg>';

// image with graceful fallback: local poster → Drive thumbnail → styled placeholder
function attachImg(img, v) {
  img.dataset.loading = '';
  img.addEventListener('load', () => img.removeAttribute('data-loading'), { once: true });
  img.addEventListener('error', function onErr() {
    if (img.dataset.fallback !== 'drive' && v.thumbnail && img.src !== v.thumbnail) { img.dataset.fallback = 'drive'; img.src = v.thumbnail; return; }
    img.removeEventListener('error', onErr);
    const ph = document.createElement('span'); ph.className = 'card__ph'; ph.innerHTML = PH_SVG; img.replaceWith(ph);
  });
}

function cardHTML(v) {
  const wide = ratioOf(v) > 1;
  return `
    ${wide ? `<img class="card__bgblur" src="${esc(posterOf(v))}" alt="" loading="lazy" aria-hidden="true">` : ''}
    <img class="card__img" src="${esc(posterOf(v))}" alt="" loading="lazy" decoding="async">
    <span class="card__top"><span class="tag" data-cat="${v.category}">${esc(t('catName')(v.category))}</span>${v.duration ? `<span class="dur">${fmtDur(v.duration)}</span>` : ''}</span>
    <span class="card__bottom"><span class="card__title">${esc(v.title)}</span><span class="card__play" aria-hidden="true"><svg class="ico"><use href="#i-play"/></svg></span></span>`;
}
function makeCard(v, tag = 'button') {
  const el = document.createElement(tag);
  el.className = 'card' + (ratioOf(v) > 1 ? ' card--fit' : '');
  if (tag === 'button') el.type = 'button';
  el.dataset.id = v.id;
  el.style.setProperty('--ar', `${v.width || 9} / ${v.height || 16}`);
  el.setAttribute('aria-label', `${t('watch')}: ${v.title} (${t('catName')(v.category)}${v.duration ? ', ' + fmtDur(v.duration) : ''})`);
  el.innerHTML = cardHTML(v);
  attachImg($('.card__img', el), v);
  return el;
}
function refreshCardTags() {
  $$('.card .tag[data-cat]').forEach((el) => { el.textContent = t('catName')(el.dataset.cat); });
}

/* ---------------- State ---------------- */
const state = { videos: [], mixed: [], cat: 'All', view: 'reel', gridShown: 12, list: [] };
const GRID_PAGE = 12;

async function boot() {
  const [vRes, cRes] = await Promise.all([fetch('data/videos.json'), fetch('data/hero-clips.json').catch(() => null)]);
  const data = await vRes.json();
  state.videos = data.videos;
  // 'All' interleaves categories so the first cards show range (Production, Story, Headtalk, …)
  const buckets = CATS.map((c) => state.videos.filter((v) => v.category === c));
  state.mixed = [];
  for (let i = 0; buckets.some((b) => b[i]); i++) buckets.forEach((b) => b[i] && state.mixed.push(b[i]));
  $('[data-count-all]').textContent = state.videos.length;
  const clips = cRes && cRes.ok ? await cRes.json() : [];
  buildReel(clips.length ? clips : state.videos.slice(0, 10).map((v) => ({ poster: posterOf(v), label: 'Video edit', videoId: v.id })));
  renderChips(); setCategory('All', false);
}

/* ---------------- Hero reel ---------------- */
function buildReel(clips) {
  const rows = $$('.reel__row');
  const half = Math.ceil(clips.length / 2);
  const sets = [clips.slice(0, half), clips.slice(half)];
  if (lowPower) $('.reel').classList.add('mobile-kenburns');
  rows.forEach((row, r) => {
    const track = $('.reel__track', row);
    let items = sets[r].length ? sets[r] : clips;
    // repeat so one half of the track is wider than any screen; track = items x2 for seamless loop
    while (items.length < 8) items = items.concat(items);
    const all = items.concat(items);
    track.style.setProperty('--dur', `${items.length * (lowPower ? 5.5 : 7)}s`);
    all.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'clip';
      if (i >= items.length) { b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1; }
      const v = state.videos.find((x) => x.id === c.videoId);
      b.setAttribute('aria-label', v ? `${t('watch')}: ${v.title}` : c.label);
      b.innerHTML = `<img src="${c.poster}" alt="" loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async"><span class="clip__chip" data-label="${esc(c.label)}">${esc((t('clipLabels') || {})[c.label] || c.label)}</span><span class="clip__play" aria-hidden="true"><svg class="ico"><use href="#i-play"/></svg></span>`;
      if (!lowPower && c.src) {
        const vid = document.createElement('video');
        Object.assign(vid, { muted: true, loop: true, playsInline: true, preload: 'none', poster: c.poster });
        vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.dataset.src = c.src;
        vid.addEventListener('playing', () => b.classList.add('is-playing'));
        b.prepend(vid);
      }
      b.addEventListener('click', () => { if (v) openLightbox(state.videos.indexOf(v), state.videos); });
      track.append(b);
    });
  });
  if (!lowPower) {
    // play only clips on screen; pause the rest (saves CPU/battery)
    const io = new IntersectionObserver((entries) => entries.forEach(({ target: vid, isIntersecting }) => {
      if (isIntersecting) { if (!vid.src) vid.src = vid.dataset.src; vid.play().catch(() => {}); } else vid.pause();
    }), { rootMargin: '0px 200px' });
    $$('.reel video').forEach((v) => io.observe(v));
  }
}

/* ---------------- Portfolio: chips ---------------- */
function counts() { const c = { All: state.videos.length }; CATS.forEach((k) => { c[k] = state.videos.filter((v) => v.category === k).length; }); return c; }
function renderChips() {
  const c = counts();
  $('.chips').innerHTML = ['All', ...CATS].filter((k) => c[k]).map((k) => `
    <button class="chip" role="tab" type="button" data-cat="${k}" aria-selected="${k === state.cat}" aria-controls="work">
      ${k === 'All' ? t('all') : t('catName')(k)}<span class="chip__n">${c[k]}</span></button>`).join('');
  $$('.chip').forEach((b) => b.addEventListener('click', () => setCategory(b.dataset.cat)));
}
function updateDesc() {
  const name = state.cat === 'All' ? t('all') : t('catName')(state.cat);
  $('.cat-desc').innerHTML = `<b>${esc(name)}</b> — ${esc(t('desc')[state.cat])}`;
}
function setCategory(cat, scroll = true) {
  state.cat = cat;
  state.list = cat === 'All' ? state.mixed : state.videos.filter((v) => v.category === cat);
  $$('.chip').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === cat)));
  const active = $(`.chip[data-cat="${cat}"]`);
  if (active && scroll) active.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  updateDesc();
  state.gridShown = GRID_PAGE;
  renderCarousel(); renderGrid();
}

/* ---------------- Carousel (centre-focus) ---------------- */
const track = $('.carousel__track');
let carIndex = 0;
function renderCarousel() {
  track.innerHTML = '';
  state.list.forEach((v, i) => {
    const card = makeCard(v);
    card.addEventListener('click', (e) => {
      if (track.dataset.dragged === '1') { e.preventDefault(); return; }
      if (i !== carIndex) { goTo(i); return; } // first tap focuses a side card
      openLightbox(i, state.list);
    });
    track.append(card);
  });
  $('[data-car-n]').textContent = String(state.list.length).padStart(2, '0');
  carIndex = 0; track.scrollLeft = 0;
  const start = state.list.length > 2 ? 1 : 0; // neighbours on both sides from the start
  requestAnimationFrame(() => { goTo(start, true); focusFx(); });
}
function cards() { return $$('.card', track); }
function goTo(i, instant = false) {
  const cs = cards(); if (!cs.length) return;
  i = Math.max(0, Math.min(cs.length - 1, i));
  const c = cs[i];
  const left = c.offsetLeft + c.offsetWidth / 2 - track.clientWidth / 2;
  track.scrollTo({ left, behavior: instant || reduceMotion ? 'auto' : 'smooth' });
}
let fxRaf = 0;
function focusFx() {
  fxRaf = 0;
  const cs = cards(); if (!cs.length) return;
  const mid = track.scrollLeft + track.clientWidth / 2;
  let best = 0, bestD = Infinity;
  cs.forEach((c, i) => {
    const center = c.offsetLeft + c.offsetWidth / 2;
    const d = Math.abs(center - mid);
    const n = Math.min(1, d / (c.offsetWidth * 1.15));
    c.style.setProperty('--s', (1 - n * 0.2).toFixed(3));
    c.style.setProperty('--b', (1 - n * 0.55).toFixed(3));
    c.style.setProperty('--sat', (1 - n * 0.35).toFixed(3));
    if (d < bestD) { bestD = d; best = i; }
  });
  if (best !== carIndex || !cs[best].classList.contains('is-active')) {
    cs.forEach((c, i) => { c.classList.toggle('is-active', i === best); c.tabIndex = i === best ? 0 : -1; });
    carIndex = best;
  }
  $('[data-car-i]').textContent = String(carIndex + 1).padStart(2, '0');
  $('[data-car="prev"]').disabled = carIndex === 0;
  $('[data-car="next"]').disabled = carIndex === cs.length - 1;
}
track.addEventListener('scroll', () => { if (!fxRaf) fxRaf = requestAnimationFrame(focusFx); }, { passive: true });
window.addEventListener('resize', () => { focusFx(); goTo(carIndex, true); if (lb.index > -1) sizeFrame(); });
$('[data-car="prev"]').addEventListener('click', () => goTo(carIndex - 1));
$('[data-car="next"]').addEventListener('click', () => goTo(carIndex + 1));
track.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); goTo(carIndex + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(carIndex - 1); }
  else if (e.key === 'Enter' && e.target === track) openLightbox(carIndex, state.list);
});
// mouse drag-to-scroll (touch uses native swipe + scroll-snap)
(() => {
  let down = false, startX = 0, startL = 0, moved = 0;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; down = true; moved = 0; startX = e.clientX; startL = track.scrollLeft; track.dataset.dragged = '0'; });
  window.addEventListener('pointermove', (e) => {
    if (!down) return; const dx = e.clientX - startX; moved = Math.max(moved, Math.abs(dx));
    if (moved > 6) { track.classList.add('is-dragging'); track.scrollLeft = startL - dx; track.dataset.dragged = '1'; }
  });
  window.addEventListener('pointerup', () => {
    if (!down) return; down = false;
    if (track.classList.contains('is-dragging')) { track.classList.remove('is-dragging'); goTo(carIndex); setTimeout(() => { track.dataset.dragged = '0'; }, 50); }
  });
})();

/* ---------------- Grid ---------------- */
function renderGrid() {
  const ul = $('.grid'); ul.innerHTML = '';
  state.list.slice(0, state.gridShown).forEach((v, i) => ul.append(gridItem(v, i, i)));
  $('.more').hidden = state.gridShown >= state.list.length;
}
function gridItem(v, i, stagger) {
  const li = document.createElement('li');
  if (ratioOf(v) > 1) li.className = 'wide';
  li.style.setProperty('--i', stagger % GRID_PAGE);
  const card = makeCard(v); card.addEventListener('click', () => openLightbox(i, state.list));
  li.append(card); return li;
}
$('.more').addEventListener('click', () => {
  const ul = $('.grid'); const from = state.gridShown;
  state.gridShown += GRID_PAGE;
  state.list.slice(from, state.gridShown).forEach((v, k) => ul.append(gridItem(v, from + k, k)));
  $('.more').hidden = state.gridShown >= state.list.length;
  $('.card', ul.children[from])?.focus({ preventScroll: true });
});
$$('[data-view]').forEach((b) => b.addEventListener('click', () => {
  state.view = b.dataset.view;
  $$('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $$('[data-view-pane]').forEach((p) => { p.hidden = p.dataset.viewPane !== state.view; });
  if (state.view === 'reel') requestAnimationFrame(() => { goTo(carIndex, true); focusFx(); });
  else renderGrid();
}));

/* ---------------- Lightbox ---------------- */
const lbEl = $('.lb');
const lb = { index: -1, list: [], lastFocus: null };
const frame = $('.lb__frame');

function openLightbox(i, list) {
  lb.list = list; lb.lastFocus = document.activeElement;
  lbEl.hidden = false; document.body.classList.add('lb-open');
  requestAnimationFrame(() => lbEl.classList.add('is-open'));
  showVideo(i);
  $('[data-lb="close"].round').focus({ preventScroll: true });
}
function closeLightbox() {
  lbEl.classList.remove('is-open');
  $('iframe', frame)?.remove();
  lb.index = -1;
  setTimeout(() => { lbEl.hidden = true; document.body.classList.remove('lb-open'); }, 300);
  lb.lastFocus?.focus?.({ preventScroll: true });
}
function sizeFrame() {
  const v = lb.list[lb.index]; if (!v) return;
  const r = ratioOf(v);
  const stage = $('.lb__stage');
  const navW = mq('(max-width: 640px)') ? 0 : 2 * (52 + 28);
  const maxW = Math.min(stage.clientWidth - navW, 1400);
  const maxH = stage.clientHeight;
  let w = maxH * r, h = maxH;
  if (w > maxW) { w = maxW; h = w / r; }
  frame.style.width = `${Math.floor(w)}px`; frame.style.height = `${Math.floor(h)}px`;
}
function lbUpdateMeta() {
  const v = lb.list[lb.index];
  $('[data-lb-cat]').textContent = t('catName')(v.category);
  $('[data-lb-count]').textContent = `${String(lb.index + 1).padStart(2, '0')} / ${String(lb.list.length).padStart(2, '0')}`;
  $('.lb__title').textContent = v.title;
  $('[data-wa-ctx]').href = waHref(t('waVideo')(v.title));
}
function showVideo(i) {
  const n = lb.list.length;
  lb.index = (i + n) % n;
  const v = lb.list[lb.index];
  lbUpdateMeta();
  sizeFrame();
  $('iframe', frame)?.remove();
  const poster = $('.lb__poster'); poster.src = posterOf(v);
  // Iframe is created only now (never preloaded) → full Drive playback
  const ifr = document.createElement('iframe');
  ifr.src = `https://drive.google.com/file/d/${v.driveFileId}/preview`;
  ifr.allow = 'autoplay; fullscreen; picture-in-picture';
  ifr.allowFullscreen = true;
  ifr.title = v.title;
  ifr.referrerPolicy = 'strict-origin-when-cross-origin';
  ifr.addEventListener('load', () => ifr.classList.add('is-loaded'), { once: true });
  frame.append(ifr);
  // pre-warm neighbour posters only
  [lb.index - 1, lb.index + 1].forEach((k) => { const nv = lb.list[(k + n) % n]; if (nv) new Image().src = posterOf(nv); });
}
lbEl.addEventListener('click', (e) => {
  // click on empty space around the player closes it
  if (e.target.matches('.lb__panel, .lb__stage, .lb__bar, .lb__foot')) { closeLightbox(); return; }
  const a = e.target.closest('[data-lb]')?.dataset.lb;
  if (a === 'close') closeLightbox(); else if (a === 'prev') showVideo(lb.index - 1); else if (a === 'next') showVideo(lb.index + 1);
});
document.addEventListener('keydown', (e) => {
  if (lbEl.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  else if (e.key === 'ArrowRight') showVideo(lb.index + 1);
  else if (e.key === 'ArrowLeft') showVideo(lb.index - 1);
  else if (e.key === 'Tab') { // focus trap
    const f = $$('button, a[href]', lbEl).filter((x) => x.offsetParent);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
// swipe (anywhere outside the Drive player, which captures its own touches)
(() => {
  let x0 = null, y0 = null;
  lbEl.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  lbEl.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) showVideo(lb.index + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) closeLightbox();
  }, { passive: true });
})();

/* ---------------- Floating WhatsApp ---------------- */
(() => {
  const fab = $('.fab');
  let pastHero = false, atContact = false;
  // mobile: always visible (footer leaves room). desktop: after the hero, hidden over the closing CTA.
  const upd = () => fab.classList.toggle('is-visible', mq('(max-width: 640px)') || (pastHero && !atContact));
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; upd(); }).observe($('.hero__ctas'));
  new IntersectionObserver(([e]) => { atContact = e.isIntersecting; upd(); }, { threshold: 0.15 }).observe($('.contact'));
  window.addEventListener('resize', upd);
  upd();
})();

/* ---------------- Reveal on scroll ---------------- */
(() => {
  const els = $$('.work__head, .chips, .cat-desc, .carousel, .contact__title, .contact__sub, .contact .btn--xl, .contact__roles');
  els.forEach((el) => el.classList.add('reveal'));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => io.observe(el));
})();

$('[data-year]').textContent = new Date().getFullYear();
applyLang();
boot().catch((err) => { console.error(err); $('.cat-desc').textContent = 'Could not load videos.json'; });
