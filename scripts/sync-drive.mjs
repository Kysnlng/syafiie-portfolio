// npm run sync:drive  —  build-time Google Drive sync (the ONLY place the API key is used)
//
// Lists the portfolio folder recursively (Drive API v3), maps folders to pillars/categories,
// downloads every thumbnail / image once and converts it to local WebP, reads YouTube links
// from the Google Doc, verifies every embed is public, and writes:
//   data/works.json      the only data file the site reads at runtime (no key, no Drive thumbs)
//   sync-report.json     counts, warnings, flagged files
//   .drive-cache/        manifest keyed by file id (md5Checksum / modifiedTime) → only changed files are re-processed
//
// Exit code ≠ 0 when an expected category comes back empty or far fewer files are found than expected.
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';
import ffmpeg from 'ffmpeg-static';
import { loadEnv, ROOT } from './env.mjs';

const env = loadEnv();
const KEY = env.DRIVE_API_KEY;
const ROOT_FOLDER = env.DRIVE_FOLDER_ID;
const OUT_JSON = path.join(ROOT, 'data', 'works.json');
const REPORT = path.join(ROOT, 'sync-report.json');
const CACHE_DIR = path.join(ROOT, '.drive-cache');
const MANIFEST = path.join(CACHE_DIR, 'manifest.json');
const ASSET_DIR = path.join(ROOT, 'assets', 'works');
const CONCURRENCY = 4;
const THUMB_W = 640, FULL_W = 1600;
mkdirSync(CACHE_DIR, { recursive: true }); mkdirSync(ASSET_DIR, { recursive: true });

/* ------------------------------------------------------------------ categories */
// pillar → categories. `expect` = what the client said is in Drive (used for sanity checks).
export const CATEGORIES = [
  { key: 'ai-video', pillar: 'video', label: 'AI Video', expect: 30 },
  { key: 'video-ads', pillar: 'video', label: 'Video Ads', expect: 5 },
  { key: 'video-marketing', pillar: 'video', label: 'Video Marketing', expect: 5 },
  { key: 'video-content', pillar: 'video', label: 'Video Content', expect: 7 },
  { key: 'talent-on-camera', pillar: 'video', label: 'Talent On Camera', expect: 1 },
  { key: 'content-creation', pillar: 'social', label: 'Content Creation', expect: 4 },
  { key: 'ig-thumbnails', pillar: 'design', label: 'IG Thumbnails', expect: 13 },
  { key: 'posters-banners', pillar: 'design', label: 'Posters & Banners', expect: 6 },
  { key: 'ad-designs', pillar: 'design', label: 'Ad Designs', expect: 0 },
];
const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));
const EXPECTED_YOUTUBE = 1;

const norm = (s = '') => s.normalize('NFKC').trim().toLowerCase().replace(/&/g, ' and ').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
const singular = (s) => s.replace(/s\b/g, '');
const AI_SUBFOLDERS = ['testimonial', 'headtalk', 'head talk', 'story', 'animation', 'ugc', 'production'];

// Maps a folder (given its parent context) to {pillar, category, tag}
function mapFolder(name, ctx) {
  const n = singular(norm(name));
  if (ctx.category === 'ai-video') return { ...ctx, tag: tagName(name) };            // AI subfolders → tags
  if (ctx.pillar === 'design' || n === 'design') {
    if (n === 'design') return { pillar: 'design', category: null };
    if (/ig thumbnail|instagram thumbnail|thumbnail/.test(n)) return { pillar: 'design', category: 'ig-thumbnails' };
    if (/poster|banner/.test(n)) return { pillar: 'design', category: 'posters-banners' };
    if (/^ad$|^ads$|^ad design|advert/.test(n)) return { pillar: 'design', category: 'ad-designs' };
  }
  if (/\bai\b|ai video/.test(n)) return { pillar: 'video', category: 'ai-video' };
  if (/video ad|^ad$|^ads$/.test(n)) return { pillar: 'video', category: 'video-ads' };
  if (/video marketing|^marketing$/.test(n)) return { pillar: 'video', category: 'video-marketing' };
  if (/video content|^content$/.test(n)) return { pillar: 'video', category: 'video-content' };
  if (/talent|on camera/.test(n)) return { pillar: 'video', category: 'talent-on-camera' };
  if (/social media|content creation/.test(n)) return { pillar: 'social', category: 'content-creation' };
  if (AI_SUBFOLDERS.some((k) => n.includes(singular(k)))) return { pillar: 'video', category: 'ai-video', tag: tagName(name) };
  return { ...ctx, unmapped: true };
}

/* ------------------------------------------------------------------ titles */
const TITLES = (() => { const f = path.join(ROOT, 'data', 'titles.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}; })();
const tagName = (s) => (s.trim().length <= 4 && s.trim() === s.trim().toUpperCase() ? s.trim() : titleCase(s.trim()));  // UGC stays UGC
function titleCase(s) { return s.toLowerCase().replace(/(^|[\s(·&-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()); }
function cleanTitle(file, categoryLabel, index) {
  if (TITLES[file.id]) return TITLES[file.id];
  if (TITLES[file.name]) return TITLES[file.name];
  let t = file.name.replace(/\.[a-z0-9]{2,4}$/i, '');
  t = t.replace(/^\s*syaf+i+e\s*[-–:]\s*/i, '');                                   // owner's name prefix
  t = t.replace(/\b[TMB]OFU\b/g, '').replace(/\bPE\b/g, '').replace(/\(?\b\d{6,8}\b\)?/g, '').replace(/\b\d{4}[A-Z]\d{4}\b/g, '');
  t = t.replace(/[_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim().replace(/^[-–·\s]+|[-–·\s]+$/g, '');
  if (!t || /^(img|vid|dsc|pxl|mov)?\s*[\d\s()]+$/i.test(t)) return `${categoryLabel} ${String(index).padStart(2, '0')}`;  // camera / numeric names
  if (t === t.toUpperCase() && /[A-Z]{3}/.test(t)) t = titleCase(t);
  return t;
}

/* ------------------------------------------------------------------ http with retry */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class DriveError extends Error {}
function explain(status, body) {
  let reason = '', msg = '';
  try { const j = JSON.parse(body); reason = j.error?.errors?.[0]?.reason || j.error?.status || ''; msg = j.error?.message || ''; } catch {}
  if (status === 400 && /API key not valid|keyInvalid/i.test(body)) return 'DRIVE_API_KEY is invalid. Create a new API key in Google Cloud Console (APIs & Services → Credentials) and put it in .env.';
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used|is disabled/i.test(body)) return 'The Google Drive API is not enabled for this key\'s project. Enable it at console.cloud.google.com → APIs & Services → Library → Google Drive API.';
  if (/API_KEY_HTTP_REFERRER_BLOCKED|API_KEY_IP_ADDRESS_BLOCKED|referer|requests from this/i.test(body)) return 'The API key has application restrictions (HTTP referrer / IP) that block this script. In Credentials, set "Application restrictions" to None (keep the API restriction to Drive).';
  if (/dailyLimitExceeded|quotaExceeded|RESOURCE_EXHAUSTED/i.test(reason + body)) return 'Drive API quota exceeded. Wait (quotas reset daily) or raise the quota in Google Cloud Console.';
  if (status === 404) return 'Folder/file not found. Check DRIVE_FOLDER_ID and that the folder is shared as "Anyone with the link can view".';
  if (isRateLimited(status, body)) return 'Google is rate-limiting downloads from this network right now (HTTP ' + status + '). Wait 10-30 minutes and run npm run sync:drive again; cached assets are kept.';
  if (status === 403) return `Access denied (${reason || msg}). Make sure the folder and files are shared as "Anyone with the link can view".`;
  return `HTTP ${status} ${reason} ${msg}`.trim();
}
const isRateLimited = (status, body) => status === 429 || (status === 403 && (/userRateLimitExceeded|rateLimitExceeded|downloadQuotaExceeded|automated queries|unusual traffic/i.test(body) || /^\s*<(!doctype|html)/i.test(body)));
const isRetryable = (status, body) => status >= 500 || isRateLimited(status, body);
async function request(url, { timeout = 30000, as = 'json', tries = 5 } = {}) {
  for (let attempt = 1; ; attempt++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctl.signal, redirect: 'follow' });
      if (res.ok) {
        const data = as === 'json' ? await res.json() : as === 'text' ? await res.text() : as === 'buffer' ? Buffer.from(await res.arrayBuffer()) : res;
        clearTimeout(timer); return { data, res };
      }
      const body = await res.text(); clearTimeout(timer);
      if (attempt < tries && isRetryable(res.status, body)) { await sleep(Math.min(30000, 700 * 2 ** (attempt - 1)) + Math.random() * 600); continue; }
      const err = new DriveError(explain(res.status, body)); err.status = res.status; throw err;
    } catch (e) {
      clearTimeout(timer);
      if (e instanceof DriveError) throw e;
      if (attempt < tries) { await sleep(Math.min(30000, 700 * 2 ** (attempt - 1)) + Math.random() * 600); continue; }
      throw new DriveError(`Network error after ${tries} tries: ${e.name === 'AbortError' ? 'timeout' : e.message}`);
    }
  }
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

/* ------------------------------------------------------------------ Drive listing */
const FIELDS = 'nextPageToken,files(id,name,mimeType,size,md5Checksum,modifiedTime,thumbnailLink,videoMediaMetadata(width,height,durationMillis),imageMediaMetadata(width,height,rotation),shortcutDetails,webViewLink)';
const api = (p, params) => { const u = new URL(`https://www.googleapis.com/drive/v3/${p}`); for (const [k, v] of Object.entries({ ...params, key: KEY })) u.searchParams.set(k, v); return u; };
async function listChildren(folderId) {
  const files = []; let pageToken;
  do {
    const { data } = await request(api('files', { q: `'${folderId}' in parents and trashed=false`, fields: FIELDS, pageSize: '1000', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(pageToken ? { pageToken } : {}) }));
    files.push(...data.files); pageToken = data.nextPageToken;
  } while (pageToken);
  return files;
}
async function resolveShortcut(f) {
  if (f.mimeType !== 'application/vnd.google-apps.shortcut') return f;
  const { data } = await request(api(`files/${f.shortcutDetails.targetId}`, { fields: FIELDS.replace(/^nextPageToken,files\((.*)\)$/, '$1'), supportsAllDrives: 'true' }));
  return { ...data, viaShortcut: f.id };
}
async function walk(folderId, ctx, trail, found, report) {
  const children = await pool(await listChildren(folderId), CONCURRENCY, resolveShortcut);
  for (const f of children) {
    const where = [...trail, f.name].join(' / ');
    if (f.mimeType === 'application/vnd.google-apps.folder') {
      const next = mapFolder(f.name, ctx);
      if (next.unmapped) report.warnings.push(`Folder "${where}" did not match a category — using parent (${ctx.category ?? 'none'}).`);
      await walk(f.id, next, [...trail, f.name], found, report);
    } else if (/^(video|image)\//.test(f.mimeType)) {
      if (!ctx.category) { report.warnings.push(`File in "${trail.join(' / ') || 'root'}" is outside any category folder — not shown (id ${f.id}).`); report.unplaced.push({ id: f.id, folder: trail.join(' / ') }); continue; }
      found.push({ file: f, ctx, folder: trail.join(' / ') });
    } else if (f.mimeType === 'application/vnd.google-apps.document' && /youtube/i.test(f.name)) {
      found.push({ file: f, ctx: { ...ctx, category: ctx.category || 'video-content', pillar: ctx.pillar || 'video' }, youtubeDoc: true });
    } else {
      report.ignored.push(`${where} (${f.mimeType.replace('application/vnd.google-apps.', 'google ')})`);
    }
  }
}

/* ------------------------------------------------------------------ assets */
const run = (args) => new Promise((res, rej) => execFile(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { timeout: 180000 }, (e) => (e ? rej(e) : res())));
async function toWebp(buf, out, width) { const img = sharp(buf, { limitInputPixels: false }).rotate(); const m = await img.metadata(); await img.resize({ width: Math.min(width, m.width || width), withoutEnlargement: true }).webp({ quality: 78, effort: 5 }).toFile(out); return sharp(out).metadata(); }
let ffChain = Promise.resolve();
const ffmpegLock = (fn) => { const p = ffChain.then(fn, fn); ffChain = p.catch(() => {}); return p; };
async function isPoorFrame(buf) {
  const { channels } = await sharp(buf).resize(64).stats();
  const mean = channels.slice(0, 3).reduce((a, c) => a + c.mean, 0) / 3;
  const sd = channels.slice(0, 3).reduce((a, c) => a + c.stdev, 0) / 3;
  return mean < 28 || sd < 22;          // nearly black, or a flat/blurred colour field
}
async function videoThumb(f, out) {
  const tries = [];
  if (f.thumbnailLink) tries.push(['thumbnailLink', f.thumbnailLink.replace(/=s\d+$/, '=s800')]);
  tries.push(['drive-thumbnail', `https://drive.google.com/thumbnail?id=${f.id}&sz=w800`]);
  let poor = null;
  for (const [src, url] of tries) {
    try {
      const { data } = await request(url, { as: 'buffer', tries: 3 });
      // Drive often picks a black / fade-in frame: reject very dark or flat thumbnails and grab a better frame instead
      if (data.length > 2000 && !(await isPoorFrame(data))) { const m = await toWebp(data, out, THUMB_W); return { src, m }; }
      if (data.length > 2000) { poor = data; break; }
    } catch {}
  }
  const tmp = path.join(CACHE_DIR, `${f.id}.jpg`);       // frame from the video itself
  if (poor) {
    try { return await grabFrame(); } catch { const m = await toWebp(poor, out, THUMB_W); return { src: 'thumbnailLink (dark frame)', m }; }
  }
  return grabFrame();
  async function grabFrame() {
  const dur = f.videoMediaMetadata?.durationMillis ? Number(f.videoMediaMetadata.durationMillis) / 1000 : 4;
  const at = Math.min(Math.max(1, dur * 0.3), 20);
  await ffmpegLock(async () => {
    for (let k = 1; ; k++) {
      try { await run(['-ss', String(at), '-i', api(`files/${f.id}`, { alt: 'media', supportsAllDrives: 'true' }).toString(), '-frames:v', '1', '-q:v', '3', tmp]); return; }
      catch (e) { if (k >= 4) throw new DriveError('could not grab a frame (Drive download throttled) — keeping the Drive thumbnail'); await sleep(5000 * 2 ** k); }
    }
  });
  const m = await toWebp(readFileSync(tmp), out, THUMB_W); rmSync(tmp, { force: true });
  return { src: 'ffmpeg-frame', m };
  }
}
async function imageAssets(f, thumbOut, fullOut) {
  const { data } = await request(api(`files/${f.id}`, { alt: 'media', supportsAllDrives: 'true' }), { as: 'buffer', timeout: 120000 });
  const full = await toWebp(data, fullOut, FULL_W);
  const thumb = await toWebp(data, thumbOut, THUMB_W);
  return { thumb, full };
}

/* ------------------------------------------------------------------ YouTube */
function youtubeIds(text, html) {
  const urls = new Set();
  for (const m of html.matchAll(/href="([^"]+)"/g)) {
    let u = m[1].replace(/&amp;/g, '&');
    const q = u.match(/google\.com\/url\?q=([^&]+)/); if (q) u = decodeURIComponent(q[1]);
    urls.add(u);
  }
  for (const m of (text + ' ' + html).matchAll(/https?:\/\/[^\s"<>]+/g)) urls.add(m[0].replace(/&amp;/g, '&'));
  const ids = [];
  for (const u of urls) {
    const id = u.match(/youtu\.be\/([\w-]{11})/)?.[1] || u.match(/youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)([\w-]{11})/)?.[1];
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}
async function youtubeItems(doc, report, manifest) {
  let text, html;
  try {
    text = (await request(api(`files/${doc.id}/export`, { mimeType: 'text/plain' }), { as: 'text' })).data;
    html = (await request(api(`files/${doc.id}/export`, { mimeType: 'text/html' }), { as: 'text' })).data;
  } catch (e) {
    report.errors.push(`YouTube Doc could not be exported: ${e.message} → open the Doc, Share → General access → "Anyone with the link" (Viewer).`);
    return null;
  }
  const ids = youtubeIds(text, html);
  return pool(ids, CONCURRENCY, async (yt, i) => {
    const url = `https://www.youtube.com/watch?v=${yt}`;
    const thumbPath = path.join(ASSET_DIR, `yt-${yt}.webp`);
    let title = manifest[`yt-${yt}`]?.title;
    if (!title) { try { title = (await request(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, { tries: 3 })).data.title; } catch {
      // oEmbed returns 401 when the owner disabled embedding → read the public watch page title instead
      // (YouTube sometimes serves a variant with an empty title, so try a few sources and a few times)
      for (let k = 0; k < 8 && !title; k++) {
        try {
          const page = (await request(url, { as: 'text', tries: 2 })).data;
          const raw = page.match(/<meta name="title" content="([^"]+)"/)?.[1] || page.match(/property="og:title" content="([^"]+)"/)?.[1]
            || (page.match(/"videoDetails":\{"videoId":"[^"]+","title":"((?:[^"\\]|\\.)+)"/)?.[1] ?? '').replace(/\\(.)/g, '$1');
          title = raw?.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"') || null;
        } catch {}
        if (!title) await sleep(1200 + k * 400);
      }
      if (!title) { title = `YouTube video ${i + 1}`; report.warnings.push(`YouTube ${yt}: title unavailable (private/removed?).`); }
    } }
    if (!existsSync(thumbPath)) {
      let ok = false;
      for (const q of ['maxresdefault', 'hqdefault']) { try { const { data } = await request(`https://img.youtube.com/vi/${yt}/${q}.jpg`, { as: 'buffer', tries: 2 }); if (data.length > 3000) { await toWebp(data, thumbPath, THUMB_W); ok = true; break; } } catch {} }
      if (!ok) report.warnings.push(`YouTube ${yt}: thumbnail unavailable.`);
    }
    manifest[`yt-${yt}`] = { title };
    const m = existsSync(thumbPath) ? await sharp(thumbPath).metadata() : { width: 640, height: 360 };
    return { id: `yt-${yt}`, type: 'youtube', youtubeUrl: url, youtubeId: yt, title, width: m.width, height: m.height, thumb: existsSync(thumbPath) ? `assets/works/yt-${yt}.webp` : null };
  });
}

/* ------------------------------------------------------------------ verification */
async function verifyPublic(item) {
  const url = item.type === 'video' ? `https://drive.google.com/file/d/${item.driveFileId}/preview` : `https://drive.google.com/file/d/${item.driveFileId}/view`;
  try {
    const { res } = await request(url, { as: 'raw', tries: 5, timeout: 20000 });
    const body = await res.text();
    if (/accounts\.google\.com/.test(res.url) || /ServiceLogin/.test(body.slice(0, 4000))) return 'not public (sign-in required)';
    if (/still being processed|is processing/i.test(body)) return 'still processing';
    return null;
  } catch (e) { if (e.status === 429 || /rate-limiting/.test(e.message)) return 'UNVERIFIED'; return e.status === 404 ? 'not found / not public' : `check failed: ${e.message}`; }
}

/* ------------------------------------------------------------------ main */
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
async function main() {
  const t0 = Date.now();
  const report = { generatedAt: new Date().toISOString(), folderId: ROOT_FOLDER, counts: {}, warnings: [], errors: [], ignored: [], unplaced: [], flagged: [], uncertainAI: [], cache: { hit: 0, processed: 0 } };
  const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
  if (!KEY || !ROOT_FOLDER) throw new DriveError('DRIVE_API_KEY and DRIVE_FOLDER_ID must be set in .env (see .env.example).');

  const found = [];
  await walk(ROOT_FOLDER, { pillar: null, category: null }, [], found, report);

  // group + natural sort + de-duplicate per category (same id or same md5)
  const byCat = Object.fromEntries(CATEGORIES.map((c) => [c.key, []]));
  let youtubeDoc = null;
  for (const e of found) {
    if (e.youtubeDoc) { youtubeDoc = e.file; continue; }
    const list = byCat[e.ctx.category];
    if (list.some((x) => x.file.id === e.file.id || (e.file.md5Checksum && x.file.md5Checksum === e.file.md5Checksum))) { report.warnings.push(`Duplicate in ${CAT[e.ctx.category].label}: ${e.file.id} — shown once.`); continue; }
    list.push(e);
    // AI videos that live in other folders: also list under AI Video when the name clearly says so
    if (e.ctx.category !== 'ai-video' && e.file.mimeType.startsWith('video/') && /(^|[^a-z])ai([^a-z]|$)|ai video|testi ai/i.test(e.file.name)) {
      if (!byCat['ai-video'].some((x) => x.file.id === e.file.id)) byCat['ai-video'].push({ ...e, ctx: { pillar: 'video', category: 'ai-video', tag: 'Other' }, alsoIn: e.ctx.category });
    }
  }
  for (const list of Object.values(byCat)) list.sort((a, b) => collator.compare(a.ctx.tag || '', b.ctx.tag || '') || collator.compare(a.file.name, b.file.name));

  // process assets (cache by md5/modifiedTime)
  const items = [];
  const jobs = [];
  for (const c of CATEGORIES) byCat[c.key].forEach((e, i) => jobs.push({ e, c, i }));
  await pool(jobs, CONCURRENCY, async ({ e, c, i }) => {
    const f = e.file; const isVideo = f.mimeType.startsWith('video/');
    const thumbRel = `assets/works/${f.id}.webp`, fullRel = `assets/works/${f.id}-full.webp`;
    const thumbAbs = path.join(ROOT, thumbRel), fullAbs = path.join(ROOT, fullRel);
    const sig = isVideo ? `${f.md5Checksum || f.modifiedTime}|v2` : (f.md5Checksum || f.modifiedTime);   // bump the suffix to force re-processing
    const cached = manifest[f.id];
    const fresh = cached && cached.sig === sig && existsSync(thumbAbs) && (isVideo || existsSync(fullAbs));
    let meta = cached?.meta;
    try {
      if (!fresh) {
        if (isVideo) { const r = await videoThumb(f, thumbAbs); meta = { thumbW: r.m.width, thumbH: r.m.height, thumbSrc: r.src }; }
        else { const r = await imageAssets(f, thumbAbs, fullAbs); meta = { thumbW: r.thumb.width, thumbH: r.thumb.height, fullW: r.full.width, fullH: r.full.height }; }
        manifest[f.id] = { sig, meta, modifiedTime: f.modifiedTime };
        report.cache.processed++;
      } else report.cache.hit++;
    } catch (err) {
      report.errors.push(`${c.label} · ${f.id}: asset failed (${err.message}). Card will show a placeholder.`);
      meta = meta || {};
    }
    const vm = f.videoMediaMetadata, im = f.imageMediaMetadata;
    const rotated = im && (im.rotation === 1 || im.rotation === 3);
    const item = {
      id: e.alsoIn ? `${f.id}-ai` : f.id,
      type: isVideo ? 'video' : 'image',
      pillar: c.pillar, category: c.key,
      ...(e.ctx.tag ? { tag: e.ctx.tag } : {}),
      title: cleanTitle(f, c.label, i + 1),
      driveFileId: f.id,
      width: (vm?.width ?? (rotated ? im?.height : im?.width)) || meta.fullW || meta.thumbW || null,
      height: (vm?.height ?? (rotated ? im?.width : im?.height)) || meta.fullH || meta.thumbH || null,
      duration: vm?.durationMillis ? Math.round(Number(vm.durationMillis) / 1000) : null,
      thumb: existsSync(thumbAbs) ? thumbRel : null,
      thumbW: meta.thumbW ?? null, thumbH: meta.thumbH ?? null,
      ...(!isVideo && existsSync(fullAbs) ? { full: fullRel } : {}),
      order: i,
    };
    if (isVideo && !vm) report.flagged.push({ id: f.id, category: c.label, title: item.title, issue: 'no videoMediaMetadata — Google may still be processing it' });
    if (!item.thumb) report.flagged.push({ id: f.id, category: c.label, title: item.title, issue: 'no thumbnail' });
    items.push(item);
  });

  // YouTube
  if (youtubeDoc) {
    const yts = await youtubeItems(youtubeDoc, report, manifest);
    if (yts) yts.forEach((y, k) => items.push({ ...y, pillar: 'video', category: 'video-content', tag: 'YouTube', order: 1000 + k }));
  } else report.warnings.push('No Google Doc named "YouTube" found in the Video Content folder.');

  // verify public embeds (videos) / views (images)
  const toCheck = items.filter((x) => x.driveFileId && !x.id.endsWith('-ai'));
  report.unverified = [];
  await pool(toCheck, CONCURRENCY, async (x) => { const issue = await verifyPublic(x); if (issue === 'UNVERIFIED') report.unverified.push(x.driveFileId); else if (issue) report.flagged.push({ id: x.driveFileId, category: CAT[x.category].label, title: x.title, issue }); });
  if (report.unverified.length) report.warnings.push(`${report.unverified.length} files could not be verified because Google rate-limited the checks — re-run later.`);

  // order + output
  const catIndex = Object.fromEntries(CATEGORIES.map((c, i) => [c.key, i]));
  items.sort((a, b) => catIndex[a.category] - catIndex[b.category] || a.order - b.order);
  items.forEach((x, i) => { x.order = i; });
  for (const c of CATEGORIES) report.counts[c.key] = items.filter((x) => x.category === c.key).length;
  report.counts.youtube = items.filter((x) => x.type === 'youtube').length;
  report.uncertainAI = byCat['ai-video'].filter((e) => e.alsoIn).map((e) => ({ id: e.file.id, from: CAT[e.alsoIn].label }));

  // remove assets that no longer belong to any item
  const keep = new Set(items.flatMap((x) => [x.thumb, x.full].filter(Boolean).map((p) => path.basename(p))));
  for (const f of readdirSync(ASSET_DIR)) if (!keep.has(f)) rmSync(path.join(ASSET_DIR, f));

  const pillars = ['video', 'social', 'design'].map((p) => ({ key: p, count: items.filter((x) => x.pillar === p).length }));
  writeFileSync(OUT_JSON, JSON.stringify({ generatedAt: report.generatedAt, pillars, categories: CATEGORIES.map(({ key, pillar, label }) => ({ key, pillar, label, count: report.counts[key] })), items }, null, 1));
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
  writeFileSync(REPORT, JSON.stringify(report, null, 2));

  // terminal table
  const rows = CATEGORIES.map((c) => ({ pillar: c.pillar, category: c.label, items: report.counts[c.key], expected: c.expect || '–', warning: c.expect && report.counts[c.key] !== c.expect && c.key !== 'ai-video' ? `expected ${c.expect}` : '' }));
  rows.push({ pillar: 'video', category: '  ↳ YouTube links', items: report.counts.youtube, expected: '≥1', warning: report.counts.youtube ? '' : 'none found' });
  console.table(rows);
  console.log(`Assets: ${report.cache.processed} processed, ${report.cache.hit} from cache · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  for (const w of report.warnings) console.log('⚠', w);
  for (const f of report.flagged) console.log('⚑', `${f.category} · ${f.title}: ${f.issue}`);
  for (const e of report.errors) console.log('✗', e);

  // fail loudly
  const empty = CATEGORIES.filter((c) => c.expect > 0 && report.counts[c.key] === 0);
  const total = CATEGORIES.reduce((t, c) => t + report.counts[c.key], 0);
  const expectedTotal = CATEGORIES.reduce((t, c) => t + c.expect, 0);
  if (empty.length) { console.error(`\n✗ Empty categories: ${empty.map((c) => c.label).join(', ')}. Check the Drive folder names/sharing.`); process.exitCode = 1; }
  if (total < expectedTotal * 0.7) { console.error(`\n✗ Only ${total} files found, expected about ${expectedTotal}. Check sharing ("Anyone with the link") and DRIVE_FOLDER_ID.`); process.exitCode = 1; }
  if (youtubeDoc && !report.counts.youtube && EXPECTED_YOUTUBE) { console.error('\n✗ The YouTube Doc produced no links.'); process.exitCode = 1; }
  if (!process.exitCode) console.log(`\n✓ ${items.length} items → data/works.json`);
}

main().catch((e) => {
  const msg = e instanceof DriveError ? e.message : e.stack;
  if (existsSync(OUT_JSON)) {
    console.warn(`\n⚠ Drive sync failed: ${msg}\n  Keeping the previous data/works.json and local assets — the site still builds.`);
  } else {
    console.error(`\n✗ Drive sync failed: ${msg}`); process.exitCode = 1;
  }
});
