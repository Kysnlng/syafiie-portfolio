/* Muhammad Syafiie — portfolio runtime.
   Reads only data/works.json, data/hero-clips.json and data/config.js (no API keys, no Drive thumbnails). */

const CFG = window.SITE_CONFIG || { whatsappNumber: '60000000000', whatsappIsPlaceholder: true };
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const mq = (q) => window.matchMedia(q).matches;
const reduceMotion = mq('(prefers-reduced-motion: reduce)');
const conn = navigator.connection || {};
const slowNet = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
const postersOnly = reduceMotion || slowNet;                // hero: posters instead of video
const isPhone = () => mq('(max-width: 640px)');
const PAGE = 6;                                             // first N items, then "Load more"

/* ---------------- structure ---------------- */
const PILLARS = {
  video: ['all', 'ai-video', 'video-ads', 'video-marketing', 'video-content', 'talent-on-camera'],
  social: ['content-creation'],
  design: ['all', 'ig-thumbnails', 'posters-banners', 'ad-designs'],
};
const HASH = { video: 'video', social: 'social-media', design: 'design' };   // pillar hashes

/* ---------------- i18n ---------------- */
const T = {
  en: {
    skip: 'Skip to portfolio', 'nav.work': 'Portfolio', 'nav.contact': 'Contact',
    roles: 'Video Editor | Content Editor | Content Creator',
    offer: 'I edit videos for ads and content, including AI video production.',
    'svc.ai': 'AI Video', 'svc.edit': 'Video Editing', 'svc.ads': 'Video Ads', 'svc.social': 'Social Media Content', 'svc.design': 'Design',
    'cta.chat': 'Chat on WhatsApp', 'cta.chatShort': 'Chat', 'cta.work': 'View my work', 'cta.likeThis': "Like this? Let's make yours",
    'note.me': "that's me!", 'note.reel': 'tap any clip to watch',
    'work.works': 'works', 'work.title': 'Portfolio', 'view.reel': 'Reel', 'view.grid': 'Grid', more: 'Load more',
    'contact.l1': 'Got a video', 'contact.l2': 'to make?', 'contact.sub': "Brands and creators, let's work together.",
    top: 'Back to top', 'lb.hint': 'Swipe or use ← → to browse · Esc to close', 'lb.hintImg': 'Tap to zoom · Swipe or use ← → · Esc to close',
    all: 'All', youtube: 'YouTube', openYT: 'Opens YouTube in a new tab', zoom: 'View', watch: 'Watch',
    pillar: { video: 'Video', social: 'Social Media', design: 'Design' },
    unit: { video: (n) => `${n} videos`, social: (n) => `${n} posts`, design: (n) => `${n} designs` },
    cat: { 'ai-video': 'AI Video', 'video-ads': 'Video Ads', 'video-marketing': 'Video Marketing', 'video-content': 'Video Content', 'talent-on-camera': 'Talent On Camera', 'content-creation': 'Content Creation', 'ig-thumbnails': 'IG Thumbnails', 'posters-banners': 'Posters & Banners', 'ad-designs': 'Ad Designs' },
    tag: { Production: 'Production', Story: 'Story', Headtalk: 'Headtalk', Testimonial: 'Testimonial', Animation: 'Animation', UGC: 'UGC', YouTube: 'YouTube' },
    desc: {
      'video:all': 'Every video project in one place.',
      'ai-video': 'AI-generated videos: talking people, stories, animation and UGC-style ads.',
      'video-ads': 'Short ads edited to stop the scroll and sell.',
      'video-marketing': 'Promo and campaign videos for brands and events.',
      'video-content': 'Regular video content for social media and YouTube.',
      'talent-on-camera': 'Syafiie in front of the camera.',
      'content-creation': 'Social media posts created for clients.',
      'design:all': 'Thumbnails, posters, banners and ad designs.',
      'ig-thumbnails': 'Instagram post covers and thumbnails.',
      'posters-banners': 'Posters and banners for print and digital.',
      'ad-designs': 'Static ad designs for campaigns.',
    },
    ctaText: {
      'video:all': 'Need a video for your brand?', 'ai-video': 'Want AI videos for your brand?', 'video-ads': 'Need video ads for your brand?',
      'video-marketing': 'Need marketing videos for your business?', 'video-content': 'Need regular video content?', 'talent-on-camera': 'Need someone on camera?',
      'content-creation': 'Need social media content?', 'design:all': 'Need design work?', 'ig-thumbnails': 'Need eye-catching thumbnails?',
      'posters-banners': 'Need posters or banners?', 'ad-designs': 'Need ad designs for a campaign?',
    },
    rolesList: ['Video Editor', 'Content Editor', 'Content Creator'],
    wa: "Hi Syafiie, I saw your portfolio and I'd like to work with you.",
    waItem: (title) => `Hi Syafiie, I saw "${title}" in your portfolio and I'd like something like this.`,
    waCat: (cat) => `Hi Syafiie, I saw your ${cat} work and I'm interested. Can we talk?`,
    clipLabels: { ai: 'AI video', ai3d: 'AI · 3D', aiugc: 'AI · UGC', ads: 'Video ad', marketing: 'Marketing', content: 'Content' },
    pageTitle: 'Muhammad Syafiie · Video Editor',
  },
  ms: {
    skip: 'Langkau ke portfolio', 'nav.work': 'Portfolio', 'nav.contact': 'Hubungi',
    roles: 'Editor Video | Editor Kandungan | Pencipta Kandungan',
    offer: 'Saya edit video untuk iklan dan kandungan, termasuk penghasilan video AI.',
    'svc.ai': 'Video AI', 'svc.edit': 'Suntingan Video', 'svc.ads': 'Video Iklan', 'svc.social': 'Kandungan Media Sosial', 'svc.design': 'Reka Bentuk',
    'cta.chat': 'Chat di WhatsApp', 'cta.chatShort': 'Chat', 'cta.work': 'Lihat hasil kerja', 'cta.likeThis': 'Suka? Jom buat untuk anda',
    'note.me': 'ini saya!', 'note.reel': 'tekan klip untuk tonton',
    'work.works': 'hasil kerja', 'work.title': 'Portfolio', 'view.reel': 'Reel', 'view.grid': 'Grid', more: 'Lagi',
    'contact.l1': 'Ada video', 'contact.l2': 'nak dibuat?', 'contact.sub': 'Jenama dan kreator, jom kerja sama.',
    top: 'Ke atas', 'lb.hint': 'Leret atau guna ← → · Esc untuk tutup', 'lb.hintImg': 'Tekan untuk zum · Leret atau guna ← → · Esc untuk tutup',
    all: 'Semua', youtube: 'YouTube', openYT: 'Buka YouTube di tab baharu', zoom: 'Lihat', watch: 'Tonton',
    pillar: { video: 'Video', social: 'Media Sosial', design: 'Reka Bentuk' },
    unit: { video: (n) => `${n} video`, social: (n) => `${n} hantaran`, design: (n) => `${n} reka bentuk` },
    cat: { 'ai-video': 'Video AI', 'video-ads': 'Video Iklan', 'video-marketing': 'Video Pemasaran', 'video-content': 'Kandungan Video', 'talent-on-camera': 'Bakat Depan Kamera', 'content-creation': 'Penciptaan Kandungan', 'ig-thumbnails': 'Thumbnail IG', 'posters-banners': 'Poster & Banner', 'ad-designs': 'Reka Bentuk Iklan' },
    tag: { Production: 'Produksi', Story: 'Cerita', Headtalk: 'Headtalk', Testimonial: 'Testimoni', Animation: 'Animasi', UGC: 'UGC', YouTube: 'YouTube' },
    desc: {
      'video:all': 'Semua projek video di satu tempat.',
      'ai-video': 'Video janaan AI: watak bercakap, cerita, animasi dan iklan gaya UGC.',
      'video-ads': 'Iklan pendek yang disunting untuk menarik perhatian dan menjual.',
      'video-marketing': 'Video promosi dan kempen untuk jenama dan acara.',
      'video-content': 'Kandungan video berkala untuk media sosial dan YouTube.',
      'talent-on-camera': 'Syafiie di depan kamera.',
      'content-creation': 'Hantaran media sosial yang dihasilkan untuk klien.',
      'design:all': 'Thumbnail, poster, banner dan reka bentuk iklan.',
      'ig-thumbnails': 'Muka depan dan thumbnail hantaran Instagram.',
      'posters-banners': 'Poster dan banner untuk cetakan dan digital.',
      'ad-designs': 'Reka bentuk iklan statik untuk kempen.',
    },
    ctaText: {
      'video:all': 'Perlukan video untuk jenama anda?', 'ai-video': 'Nak video AI untuk jenama anda?', 'video-ads': 'Perlukan video iklan untuk jenama anda?',
      'video-marketing': 'Perlukan video pemasaran untuk bisnes anda?', 'video-content': 'Perlukan kandungan video yang konsisten?', 'talent-on-camera': 'Perlukan bakat di depan kamera?',
      'content-creation': 'Perlukan kandungan media sosial?', 'design:all': 'Perlukan kerja reka bentuk?', 'ig-thumbnails': 'Perlukan thumbnail yang menarik?',
      'posters-banners': 'Perlukan poster atau banner?', 'ad-designs': 'Perlukan reka bentuk iklan untuk kempen?',
    },
    rolesList: ['Editor Video', 'Editor Kandungan', 'Pencipta Kandungan'],
    wa: 'Hi Syafiie, saya dah tengok portfolio anda dan nak bekerjasama.',
    waItem: (title) => `Hi Syafiie, saya nampak "${title}" dalam portfolio anda dan nak yang macam ni.`,
    waCat: (cat) => `Hi Syafiie, saya nampak kerja ${cat} anda dan berminat. Boleh kita bincang?`,
    clipLabels: { ai: 'Video AI', ai3d: 'AI · 3D', aiugc: 'AI · UGC', ads: 'Video iklan', marketing: 'Pemasaran', content: 'Kandungan' },
    pageTitle: 'Muhammad Syafiie · Editor Video',
  },
};
let lang = 'en';
try { lang = localStorage.getItem('lang') || ((navigator.language || '').toLowerCase().startsWith('ms') ? 'ms' : 'en'); } catch {}
if (!T[lang]) lang = 'en';
const t = (k) => T[lang][k];
const catName = (c) => (c === 'all' ? t('all') : t('cat')[c] || c);
const tagName = (g) => t('tag')[g] || g;
const descKey = () => (state.cat === 'all' ? `${state.pillar}:all` : state.cat);

const waHref = (text) => `https://wa.me/${CFG.whatsappNumber}?text=${encodeURIComponent(text)}`;
if (CFG.whatsappIsPlaceholder) console.warn('[portfolio] WHATSAPP_NUMBER is a placeholder — set it in .env and run `npm run config`.');

function applyLang() {
  document.documentElement.lang = lang === 'ms' ? 'ms' : 'en';
  document.title = t('pageTitle');
  $$('[data-i18n]').forEach((el) => { const v = t(el.dataset.i18n); if (typeof v === 'string') el.textContent = v; });
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $$('[data-wa]:not([data-wa-ctx]):not([data-wa-cat])').forEach((a) => { a.href = waHref(t('wa')); });
  $('.fab').setAttribute('aria-label', t('cta.chat'));
  $('[data-roles]').innerHTML = t('rolesList').map((r) => `<li>${r}</li>`).join('');
  $$('.clip__chip').forEach((c) => { c.textContent = t('clipLabels')[c.dataset.label] || c.dataset.label; });
  if (state.items.length) { renderPillars(); renderChips(); renderTags(); updateTexts(); refreshCardLabels(); }
  if (lb.index > -1) lbUpdateMeta();
}
$$('[data-lang]').forEach((b) => b.addEventListener('click', () => { lang = b.dataset.lang; try { localStorage.setItem('lang', lang); } catch {} applyLang(); }));

/* intro (name split + reveal) runs inline in index.html so it never waits for this file */

/* ---------------- helpers ---------------- */
const fmtDur = (s) => (s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
const ratioOf = (v) => (v.width && v.height ? v.width / v.height : 9 / 16);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6Z"/></svg>';
const interleave = (groups) => { const out = []; for (let i = 0; groups.some((g) => g[i]); i++) groups.forEach((g) => g[i] && out.push(g[i])); return out; };

/* ---------------- shared card component ---------------- */
function labelFor(v) {
  if (v.type === 'youtube') return t('youtube');
  if (v.category === 'ai-video' && v.tag) return `AI · ${tagName(v.tag)}`;
  return catName(v.category);
}
function makeCard(v, { fit = 'auto' } = {}) {
  const yt = v.type === 'youtube';
  const el = document.createElement(yt ? 'a' : 'button');
  const wide = ratioOf(v) > 1.05;
  el.className = `card card--${v.type}${wide && v.type !== 'image' ? ' card--fit' : ''}`;
  if (yt) { el.href = v.youtubeUrl; el.target = '_blank'; el.rel = 'noopener noreferrer'; } else el.type = 'button';
  el.dataset.id = v.id;
  el.style.setProperty('--ar', `${v.width || 9} / ${v.height || 16}`);
  const action = yt ? t('openYT') : v.type === 'image' ? t('zoom') : t('watch');
  const w = v.thumbW || 640, h = v.thumbH || Math.round(640 / ratioOf(v));
  const img = v.thumb ? `<img class="card__img" src="${esc(v.thumb)}" alt="" width="${w}" height="${h}" loading="lazy" decoding="async">` : `<span class="card__ph">${PH_SVG}</span>`;
  const icon = yt ? 'i-ext' : v.type === 'image' ? 'i-zoom' : 'i-play';
  el.innerHTML = `
    ${wide && v.thumb && v.type !== 'image' ? `<img class="card__bgblur" src="${esc(v.thumb)}" alt="" width="${w}" height="${h}" loading="lazy" decoding="async" aria-hidden="true">` : ''}
    ${img}
    <span class="sr-only">${esc(action)}: </span>
    <span class="card__top"><span class="tag${yt ? ' tag--yt' : ''}" data-label>${yt ? '<svg class="ico"><use href="#i-yt"/></svg>' : ''}${esc(labelFor(v))}</span>${v.duration ? `<span class="dur">${fmtDur(v.duration)}</span>` : ''}</span>
    <span class="card__bottom"><span class="card__title">${esc(v.title)}</span><span class="card__play" aria-hidden="true"><svg class="ico"><use href="#${icon}"/></svg></span></span>`;
  const im = $('.card__img', el);
  if (im) im.addEventListener('error', () => { const ph = document.createElement('span'); ph.className = 'card__ph'; ph.innerHTML = PH_SVG; im.replaceWith(ph); }, { once: true });
  return el;
}
function refreshCardLabels() {
  $$('.card[data-id]').forEach((c) => { const v = state.byId[c.dataset.id]; const l = $('[data-label]', c); if (v && l) l.lastChild.textContent = labelFor(v); });
}
// clicking a card: YouTube opens a new tab (native link), others open the lightbox
function activate(v, list) {
  if (v.type === 'youtube') return;
  const viewable = list.filter((x) => x.type !== 'youtube');
  openLightbox(viewable.indexOf(v), viewable);
}

/* ---------------- state ---------------- */
const state = { items: [], byId: {}, pillar: 'video', cat: 'all', tag: 'all', view: 'reel', shown: PAGE, list: [] };

async function boot() {
  const [wRes, cRes] = await Promise.all([fetch('data/works.json'), fetch('data/hero-clips.json').catch(() => null)]);
  const data = await wRes.json();
  state.items = data.items;
  state.items.forEach((x) => { state.byId[x.id] = x; });
  $('[data-count-all]').textContent = state.items.length;
  const clips = cRes && cRes.ok ? await cRes.json() : [];
  buildReel(clips);
  // phones and refreshes never auto-scroll (decided in index.html before the page renders);
  // a deep link (#ai-video …) still pre-selects its category, and on desktop a fresh deep link scrolls to it
  const noAutoScroll = !!window.__noAutoScroll;
  const fromHash = routeFromHash(window.__initialHash || location.hash);
  const first = () => { if (!state.rendered) select(fromHash || { pillar: 'video', cat: 'all' }, { scroll: false, instant: true, updateHash: false }); };
  if (fromHash) { first(); if (!noAutoScroll) setTimeout(() => scrollToWork(true), 60); return; }
  renderPillars(); renderChips(); updateTexts();
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); first(); } }, { rootMargin: '250px 0px' });
  io.observe($('#work'));
}

function itemsOf(pillar, cat) {
  const inPillar = state.items.filter((x) => x.pillar === pillar);
  if (cat !== 'all') {
    const list = inPillar.filter((x) => x.category === cat);
    // AI Video: mix the sub-types so the first cards show the range
    return cat === 'ai-video' ? interleave([...new Set(list.map((x) => x.tag))].map((g) => list.filter((x) => x.tag === g))) : list;
  }
  // "All": AI first, then alternate the other categories
  const order = PILLARS[pillar].filter((c) => c !== 'all');
  return interleave(order.map((c) => itemsOf(pillar, c)));
}
function currentList() {
  const list = itemsOf(state.pillar, state.cat);
  return state.tag === 'all' ? list : list.filter((x) => x.tag === state.tag);
}

/* ---------------- routing (plain hash deep links) ---------------- */
function routeFromHash(h) {
  const key = decodeURIComponent((h || '').replace(/^#/, '')).toLowerCase();
  if (!key) return null;
  const pillar = Object.keys(HASH).find((p) => HASH[p] === key);
  if (pillar) return { pillar, cat: PILLARS[pillar][0] };
  for (const [p, cats] of Object.entries(PILLARS)) if (cats.includes(key) && key !== 'all') return { pillar: p, cat: key };
  if (key === 'social' || key === 'content-creation') return { pillar: 'social', cat: 'content-creation' };
  return null;
}
const hashFor = () => (state.cat === 'all' || PILLARS[state.pillar].length === 1 ? HASH[state.pillar] : state.cat);
window.addEventListener('hashchange', () => { const r = routeFromHash(location.hash); if (r) { select(r, { updateHash: false }); scrollToWork(); } });
document.addEventListener('click', (e) => {          // in-page links: categories (hero chips) and #work / #contact / #top
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const href = a.getAttribute('href');
  const r = routeFromHash(href);
  if (r) { e.preventDefault(); select(r); scrollToWork(); return; }
  const target = href === '#top' ? document.body : href.length > 1 && document.getElementById(href.slice(1));
  if (!target) return;
  e.preventDefault();                                 // no #fragment in the URL → a refresh never jumps down
  if (href === '#top') window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
});
// safety net: if the browser still jumps on load before the visitor touches anything, go back to the top
if (window.__noAutoScroll) {
  let touched = false;
  ['touchstart', 'wheel', 'keydown', 'pointerdown'].forEach((ev) => window.addEventListener(ev, () => { touched = true; }, { once: true, passive: true }));
  const top = () => { if (!touched && scrollY > 0) window.scrollTo(0, 0); };
  window.addEventListener('load', () => { top(); setTimeout(top, 150); setTimeout(top, 600); }, { once: true });
}

/* ---------------- level 1: pillars ---------------- */
function renderPillars() {
  $('.pillars').innerHTML = Object.keys(PILLARS).map((p) => {
    const n = state.items.filter((x) => x.pillar === p).length;
    return `<button class="pillar pillar--${p}" role="tab" type="button" data-pillar="${p}" aria-selected="${p === state.pillar}">
      <span class="pillar__name">${esc(t('pillar')[p])}</span>
      <span class="pillar__count">${esc(t('unit')[p](n))}</span>
      <svg class="pillar__arrow ico" aria-hidden="true"><use href="#i-right"/></svg></button>`;
  }).join('');
  $$('.pillar').forEach((b) => b.addEventListener('click', () => { select({ pillar: b.dataset.pillar, cat: PILLARS[b.dataset.pillar][0] }); scrollToWork(); }));
}

/* ---------------- level 2: chips + tags ---------------- */
function renderChips() {
  const cats = PILLARS[state.pillar];
  const wrap = $('.chips');
  wrap.hidden = cats.length < 2;
  wrap.innerHTML = cats.map((c) => {
    const n = itemsOf(state.pillar, c).length;
    return n ? `<button class="chip" role="tab" type="button" data-cat="${c}" aria-selected="${c === state.cat}">${esc(catName(c))}<span class="chip__n">${n}</span></button>` : '';
  }).join('');
  $$('.chip', wrap).forEach((b) => b.addEventListener('click', () => select({ pillar: state.pillar, cat: b.dataset.cat })));
}
function renderTags() {
  const list = itemsOf(state.pillar, state.cat);
  const tags = state.cat === 'ai-video' ? [...new Set(list.map((x) => x.tag).filter(Boolean))].sort() : [];   // only AI Video has sub-types
  const box = $('.tags');
  box.hidden = tags.length < 2;
  if (box.hidden) return;
  box.innerHTML = ['all', ...tags].map((g) => {
    const n = g === 'all' ? list.length : list.filter((x) => x.tag === g).length;
    return `<button class="tagf" type="button" data-tag="${esc(g)}" aria-pressed="${g === state.tag}">${esc(g === 'all' ? t('all') : tagName(g))} <span>${n}</span></button>`;
  }).join('');
  $$('.tagf', box).forEach((b) => b.addEventListener('click', () => { state.tag = b.dataset.tag; renderTags(); renderContent(); }));
}
function updateTexts() {
  $('.cat-desc').innerHTML = `<b>${esc(state.cat === 'all' ? t('pillar')[state.pillar] : catName(state.cat))}</b> — ${esc(t('desc')[descKey()] || '')}`;
  $('.cat-cta__text').textContent = t('ctaText')[descKey()] || '';
  const label = state.cat === 'all' ? t('pillar')[state.pillar] : catName(state.cat);
  $('[data-wa-cat]').href = waHref(t('waCat')(label));
}

/* ---------------- selection + transition ---------------- */
let switchTimer = 0;
function select({ pillar, cat }, { scroll = true, instant = false, updateHash = false } = {}) {
  const changed = pillar !== state.pillar || cat !== state.cat;
  state.rendered = true;
  state.pillar = pillar; state.cat = cat; state.tag = 'all'; state.shown = PAGE;
  renderPillars(); renderChips(); renderTags(); updateTexts();
  const chip = $(`.chip[data-cat="${cat}"]`);
  if (chip && scroll) chip.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  if (updateHash) history.replaceState(null, '', `#${hashFor()}`);
  const stage = $('.stage');
  clearTimeout(switchTimer);
  if (instant || !changed || reduceMotion) { renderContent(); return; }
  stage.classList.add('is-switching');
  switchTimer = setTimeout(() => { renderContent(); requestAnimationFrame(() => stage.classList.remove('is-switching')); }, 160);
}
function scrollToWork(instant) {
  const body = $('#work-body');
  const target = $('.pillars').getBoundingClientRect().top + scrollY - 16;
  const y = body.getBoundingClientRect().top;
  if (instant || y < 0 || y > innerHeight * 0.6) window.scrollTo({ top: target, behavior: instant || reduceMotion ? 'auto' : 'smooth' });
}

/* ---------------- level 3: content ---------------- */
function layoutFor(list) {
  if (list.length <= 2) return 'featured';
  if (list.every((x) => x.type === 'image')) return 'masonry';
  return state.view;                                  // videos: reel (carousel) or grid
}
function renderContent() {
  state.list = currentList();
  const layout = layoutFor(state.list);
  $$('[data-pane]').forEach((p) => {
    p.hidden = p.dataset.pane !== layout;
    if (p.hidden) (p.dataset.pane === 'reel' ? track : p.dataset.pane === 'grid' ? $('.grid') : p).innerHTML = '';   // keep the DOM small
  });
  $('.view-toggle').hidden = !(layout === 'reel' || layout === 'grid');
  if (layout === 'reel') renderCarousel();
  if (layout === 'grid') renderGrid();
  if (layout === 'masonry') renderMasonry();
  if (layout === 'featured') renderFeatured();
  updateMore(layout);
}
function updateMore(layout) {
  const btn = $('.more');
  btn.hidden = !(layout === 'grid' || layout === 'masonry') || state.shown >= state.list.length;
}
$('.more').addEventListener('click', () => {
  const from = state.shown; state.shown += PAGE * 2;
  const layout = layoutFor(state.list);
  if (layout === 'grid') appendGrid(from); else appendMasonry(from);
  updateMore(layout);
});
$$('[data-view]').forEach((b) => b.addEventListener('click', () => {
  state.view = b.dataset.view; state.shown = PAGE;
  $$('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  renderContent();
}));

/* carousel (centre-focus, videos) */
const track = $('.carousel__track');
let carIndex = 0;
let carJob = 0;
function renderCarousel() {
  track.innerHTML = '';
  const list = state.list, job = ++carJob;
  const add = (from, to) => {
    const frag = document.createDocumentFragment();
    list.slice(from, to).forEach((v, k) => {
      const i = from + k;
      const card = makeCard(v);
      card.addEventListener('click', (e) => {
        if (track.dataset.dragged === '1') { e.preventDefault(); return; }
        if (i !== carIndex) { e.preventDefault(); goTo(i); return; }   // first tap centres a side card
        activate(v, list);
      });
      frag.append(card);
    });
    track.append(frag);
  };
  // first cards now, the rest in small idle chunks (keeps the main thread free)
  add(0, 8);
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 16));
  const more = (from) => { if (job !== carJob || from >= list.length) return; add(from, from + 10); focusFx(); idle(() => more(from + 10)); };
  idle(() => more(8));
  $('[data-car-n]').textContent = String(state.list.length).padStart(2, '0');
  carIndex = 0; track.scrollLeft = 0;
  const start = state.list.length > 2 ? 1 : 0;
  requestAnimationFrame(() => { goTo(start, true); focusFx(); });
}
const cards = () => $$('.card', track);
function goTo(i, instant = false) {
  const cs = cards(); if (!cs.length) return;
  i = Math.max(0, Math.min(cs.length - 1, i));
  const c = cs[i];
  track.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - track.clientWidth / 2, behavior: instant || reduceMotion ? 'auto' : 'smooth' });
}
let fxRaf = 0;
function focusFx() {
  fxRaf = 0;
  const cs = cards(); if (!cs.length || $('.carousel').hidden) return;
  const mid = track.scrollLeft + track.clientWidth / 2;
  let best = 0, bestD = Infinity;
  cs.forEach((c, i) => {
    const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
    if (d < bestD) { bestD = d; best = i; }
    if (d > track.clientWidth) {                                // far away: CSS defaults, no per-frame style work
      if (c.dataset.fx) { c.style.removeProperty('--s'); c.style.removeProperty('--dim'); delete c.dataset.fx; }
      return;
    }
    const n = Math.min(1, d / (c.offsetWidth * 1.15));
    c.style.setProperty('--s', (1 - n * 0.2).toFixed(3));      // transform
    c.style.setProperty('--dim', (n * 0.55).toFixed(3));       // opacity of a dark overlay
    c.dataset.fx = '1';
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
$('[data-car="prev"]').addEventListener('click', () => goTo(carIndex - 1));
$('[data-car="next"]').addEventListener('click', () => goTo(carIndex + 1));
track.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); goTo(carIndex + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(carIndex - 1); }
});
(() => {   // mouse drag-to-scroll (touch uses native swipe + scroll-snap)
  let down = false, startX = 0, startL = 0, moved = 0;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; down = true; moved = 0; startX = e.clientX; startL = track.scrollLeft; track.dataset.dragged = '0'; });
  track.addEventListener('dragstart', (e) => e.preventDefault());
  window.addEventListener('pointermove', (e) => {
    if (!down) return; const dx = e.clientX - startX; moved = Math.max(moved, Math.abs(dx));
    if (moved > 6) { track.classList.add('is-dragging'); track.scrollLeft = startL - dx; track.dataset.dragged = '1'; }
  });
  window.addEventListener('pointerup', () => {
    if (!down) return; down = false;
    if (track.classList.contains('is-dragging')) { track.classList.remove('is-dragging'); goTo(carIndex); setTimeout(() => { track.dataset.dragged = '0'; }, 50); }
  });
})();

/* grid (videos) */
function gridItem(v, stagger) {
  const li = document.createElement('li');
  if (ratioOf(v) > 1.05) li.className = 'wide';
  li.style.setProperty('--i', stagger);
  const card = makeCard(v); card.addEventListener('click', () => activate(v, state.list));
  li.append(card); return li;
}
function renderGrid() { $('.grid').innerHTML = ''; appendGrid(0); }
function appendGrid(from) {
  const ul = $('.grid');
  state.list.slice(from, state.shown).forEach((v, k) => ul.append(gridItem(v, k)));
  if (from) $('.card', ul.children[from])?.focus({ preventScroll: true });
}

/* masonry (images, real aspect ratios, stable when loading more) */
let masonryCols = 0;
const colCount = () => { const w = $('.masonry').clientWidth || innerWidth; return w < 560 ? 2 : w < 900 ? 3 : 4; };
function renderMasonry() {
  const box = $('.masonry'); masonryCols = colCount();
  box.innerHTML = Array.from({ length: masonryCols }, () => '<div class="masonry__col"></div>').join('');
  appendMasonry(0);
}
function appendMasonry(from) {
  const cols = $$('.masonry__col');
  const heights = cols.map((c) => c.offsetHeight);
  state.list.slice(from, state.shown).forEach((v, k) => {
    const i = heights.indexOf(Math.min(...heights));
    const card = makeCard(v); card.style.setProperty('--i', k);
    card.addEventListener('click', () => activate(v, state.list));
    cols[i].append(card);
    heights[i] += 1 / ratioOf(v) + 0.05;     // relative height units
  });
  if (from) $$('.masonry .card').find((c) => c.dataset.id === state.list[from]?.id)?.focus({ preventScroll: true });
}
let resizeT = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    if (!$('.masonry').hidden && colCount() !== masonryCols) renderMasonry();
    if (!$('.carousel').hidden) { focusFx(); goTo(carIndex, true); }
    if (lb.index > -1) sizeFrame();
  }, 120);
});

/* featured (≤ 2 items) */
function renderFeatured() {
  const box = $('.featured'); box.innerHTML = '';
  state.list.forEach((v) => { const c = makeCard(v); c.classList.add('card--featured'); c.addEventListener('click', () => activate(v, state.list)); box.append(c); });
}

/* ---------------- hero reel ---------------- */
function buildReel(clips) {
  if (!clips.length) return;
  const rows = $$('.reel__row');
  const sets = [clips.filter((_, i) => i % 2 === 0), clips.filter((_, i) => i % 2 === 1)];
  if (postersOnly) $('.reel').classList.add('mobile-kenburns');
  rows.forEach((row, r) => {
    const tr = $('.reel__track', row);
    let set = sets[r].length ? sets[r] : clips;
    while (set.length < 6) set = set.concat(set);
    const all = set.concat(set);                       // ×2 for a seamless loop
    tr.style.setProperty('--dur', `${set.length * 7}s`);
    all.forEach((c, i) => {
      const v = state.byId[c.workId];
      const b = document.createElement('button');
      b.type = 'button'; b.className = `clip${c.wide ? ' clip--wide' : ''}`;
      if (i >= set.length) { b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1; }
      b.innerHTML = `<img src="${c.posterSm || c.poster}" alt="" width="${c.wide ? 400 : 300}" height="${c.wide ? 400 : 533}" loading="lazy" decoding="async"><span class="clip__chip" data-label="${esc(c.label)}">${esc(t('clipLabels')[c.label] || c.label)}</span><span class="sr-only">${v ? ` · ${esc(t('watch'))}: ${esc(v.title)}` : ''}</span><span class="clip__play" aria-hidden="true"><svg class="ico"><use href="#i-play"/></svg></span>`;
      if (!postersOnly) {
        const vid = document.createElement('video');
        Object.assign(vid, { muted: true, loop: true, playsInline: true, preload: 'none', poster: c.posterSm || c.poster });
        vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.dataset.src = c.src;
        vid.addEventListener('playing', () => b.classList.add('is-playing'));
        b.prepend(vid);
      }
      b.addEventListener('click', () => { if (v) activate(v, itemsOf(v.pillar, v.category)); });
      tr.append(b);
    });
  });
  if (postersOnly) return;
  // play only clips on screen; on phones at most 4 at once
  const visible = new Set();
  const sync = () => {
    const limit = isPhone() ? 4 : 8;
    const vids = $$('.reel video');
    let playing = 0;
    vids.forEach((vid) => {
      if (visible.has(vid) && playing < limit) { playing++; if (!vid.src) vid.src = vid.dataset.src; if (vid.paused) vid.play().catch(() => {}); }
      else if (!vid.paused) vid.pause();
    });
  };
  let syncT = 0;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => (isIntersecting ? visible.add(target) : visible.delete(target)));
    clearTimeout(syncT); syncT = setTimeout(sync, 80);
  }, { rootMargin: '0px 120px' });
  const start = () => $$('.reel video').forEach((v) => io.observe(v));
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1));
  let started = false;
  const go = () => { if (started) return; started = true; idle(start, { timeout: 2000 }); };
  // phones: clips start on the first scroll/touch (posters until then), or after 8 s; desktop: shortly after load
  const later = () => {
    if (!isPhone()) { setTimeout(go, 600); return; }
    ['scroll', 'touchstart', 'pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, go, { once: true, passive: true }));
    setTimeout(go, 8000);
  };
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) $$('.reel video').forEach((v) => v.pause()); else sync(); });
}

/* ---------------- lightbox (video + image) ---------------- */
const lbEl = $('.lb');
const lb = { index: -1, list: [], lastFocus: null, zoom: false };
const frame = $('.lb__frame');
const lbImg = $('.lb__img');

function openLightbox(i, list) {
  if (i < 0) return;
  lb.list = list; lb.lastFocus = document.activeElement;
  lbEl.hidden = false; document.body.classList.add('lb-open');
  requestAnimationFrame(() => lbEl.classList.add('is-open'));
  show(i);
  $('[data-lb="close"].round').focus({ preventScroll: true });
}
function closeLightbox() {
  lbEl.classList.remove('is-open');
  $('iframe', frame)?.remove();                       // destroy the player
  lb.index = -1; setZoom(false);
  setTimeout(() => { lbEl.hidden = true; document.body.classList.remove('lb-open'); lbImg.removeAttribute('src'); }, 300);
  lb.lastFocus?.focus?.({ preventScroll: true });
}
function sizeFrame() {
  const v = lb.list[lb.index]; if (!v) return;
  const r = ratioOf(v);
  const stage = $('.lb__stage');
  const navW = isPhone() ? 0 : 2 * (52 + 28);
  const maxW = Math.min(stage.clientWidth - navW, 1600);
  const maxH = stage.clientHeight;
  let w = maxH * r, h = maxH;
  if (w > maxW) { w = maxW; h = w / r; }
  frame.style.width = `${Math.floor(w)}px`; frame.style.height = `${Math.floor(h)}px`;
}
function lbUpdateMeta() {
  const v = lb.list[lb.index];
  $('[data-lb-cat]').textContent = labelFor(v);
  $('[data-lb-count]').textContent = `${String(lb.index + 1).padStart(2, '0')} / ${String(lb.list.length).padStart(2, '0')}`;
  $('.lb__title').textContent = v.title;
  $('[data-wa-ctx]').href = waHref(t('waItem')(v.title));
  $('[data-lb-hint]').textContent = v.type === 'image' ? t('lb.hintImg') : t('lb.hint');
}
function show(i) {
  const n = lb.list.length;
  lb.index = (i + n) % n;
  const v = lb.list[lb.index];
  setZoom(false);
  lbUpdateMeta(); sizeFrame();
  $('iframe', frame)?.remove();
  const poster = $('.lb__poster'); poster.src = v.thumb || '';
  frame.classList.toggle('is-image', v.type === 'image');
  if (v.type === 'image') {
    lbImg.hidden = false; lbImg.classList.remove('is-loaded');
    lbImg.onload = () => lbImg.classList.add('is-loaded');
    lbImg.src = v.full || v.thumb; lbImg.alt = v.title;
  } else {
    lbImg.hidden = true; lbImg.removeAttribute('src');
    const ifr = document.createElement('iframe');                  // created only now; one at a time
    ifr.src = `https://drive.google.com/file/d/${v.driveFileId}/preview`;
    ifr.allow = 'autoplay; fullscreen; picture-in-picture';
    ifr.allowFullscreen = true; ifr.title = v.title;
    ifr.referrerPolicy = 'strict-origin-when-cross-origin';
    ifr.addEventListener('load', () => ifr.classList.add('is-loaded'), { once: true });
    frame.append(ifr);
  }
  [lb.index - 1, lb.index + 1].forEach((k) => { const nv = lb.list[(k + n) % n]; if (nv) new Image().src = nv.type === 'image' ? nv.full || nv.thumb : nv.thumb; });
}
function setZoom(on, e) {
  lb.zoom = on && lb.list[lb.index]?.type === 'image';
  frame.classList.toggle('is-zoomed', lb.zoom);
  if (lb.zoom && e) panTo(e);
  if (!lb.zoom) lbImg.style.transformOrigin = '50% 50%';
}
function panTo(e) {
  const r = frame.getBoundingClientRect();
  const p = e.touches ? e.touches[0] : e;
  lbImg.style.transformOrigin = `${((p.clientX - r.left) / r.width) * 100}% ${((p.clientY - r.top) / r.height) * 100}%`;
}
frame.addEventListener('click', (e) => { if (lb.list[lb.index]?.type === 'image') setZoom(!lb.zoom, e); });
frame.addEventListener('pointermove', (e) => { if (lb.zoom) panTo(e); });
frame.addEventListener('touchmove', (e) => { if (lb.zoom) { panTo(e); e.preventDefault(); } }, { passive: false });
lbEl.addEventListener('click', (e) => {
  if (e.target.matches('.lb__panel, .lb__stage, .lb__bar, .lb__foot')) { closeLightbox(); return; }
  const a = e.target.closest('[data-lb]')?.dataset.lb;
  if (a === 'close') closeLightbox(); else if (a === 'prev') show(lb.index - 1); else if (a === 'next') show(lb.index + 1);
});
document.addEventListener('keydown', (e) => {
  if (lbEl.hidden) return;
  if (e.key === 'Escape') { if (lb.zoom) setZoom(false); else closeLightbox(); }
  else if (e.key === 'ArrowRight') show(lb.index + 1);
  else if (e.key === 'ArrowLeft') show(lb.index - 1);
  else if (e.key === 'Tab') {
    const f = $$('button, a[href]', lbEl).filter((x) => x.offsetParent);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
(() => {   // swipe: left/right = prev/next, down = close (not while zoomed)
  let x0 = null, y0 = null;
  lbEl.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  lbEl.addEventListener('touchend', (e) => {
    if (x0 == null || lb.zoom) { x0 = null; return; }
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) show(lb.index + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) closeLightbox();
  }, { passive: true });
})();

/* ---------------- floating WhatsApp ---------------- */
(() => {
  const fab = $('.fab');
  let pastHero = false, atContact = false;
  const upd = () => fab.classList.toggle('is-visible', isPhone() || (pastHero && !atContact));
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; upd(); }).observe($('.hero__ctas'));
  new IntersectionObserver(([e]) => { atContact = e.isIntersecting; upd(); }, { threshold: 0.15 }).observe($('.contact'));
  window.addEventListener('resize', upd);
  upd();
})();

/* ---------------- reveal on scroll ---------------- */
(() => {
  const els = $$('.work__head, .pillars, .contact__title, .contact__sub, .contact .btn--xl, .contact__roles');
  els.forEach((el) => el.classList.add('reveal'));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => io.observe(el));
})();

$('[data-year]').textContent = new Date().getFullYear();
applyLang();
boot().catch((err) => { console.error(err); $('.cat-desc').textContent = 'Could not load works.json'; });
