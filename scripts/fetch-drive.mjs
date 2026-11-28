// Build-time script: lists every video in the Google Drive folder (recursively)
// and writes data/videos.json. The API key is read from .env and NEVER written
// into any shipped file.
//
//   npm run drive
//
// Falls back to links.txt (one Drive link per line, optional "Category | Title | link")
// if the API call fails.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { loadEnv, ROOT } from './env.mjs';

const env = loadEnv();
const KEY = env.DRIVE_API_KEY;
const ROOT_FOLDER = env.DRIVE_FOLDER_ID;
const OUT = path.join(ROOT, 'data', 'videos.json');

const CATEGORIES = ['Production', 'Story', 'Headtalk', 'Testimonial', 'Animation', 'UGC'];
const ALIASES = {
  production: 'Production', prod: 'Production', commercial: 'Production', ads: 'Production',
  story: 'Story', stories: 'Story', storytelling: 'Story',
  headtalk: 'Headtalk', 'head talk': 'Headtalk', talkinghead: 'Headtalk', 'talking head': 'Headtalk',
  testimonial: 'Testimonial', testimonials: 'Testimonial', 'ai testimonial': 'Testimonial',
  animation: 'Animation', animations: 'Animation', motion: 'Animation', 'motion graphics': 'Animation',
  ugc: 'UGC', 'user generated': 'UGC',
};
export function mapCategory(name = '') {
  const k = name.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (ALIASES[k]) return ALIASES[k];
  for (const c of CATEGORIES) if (k.includes(c.toLowerCase())) return c;
  return null;
}

const TITLES_FILE = path.join(ROOT, 'data', 'titles.json');
const TITLES = existsSync(TITLES_FILE) ? JSON.parse(readFileSync(TITLES_FILE, 'utf8')) : {};

export function cleanTitle(filename) {
  if (TITLES[filename]) return TITLES[filename];
  let t = filename.replace(/\.[a-z0-9]{2,4}$/i, '');
  // strip ad-funnel codes and dates: "MOFU_PE_12082026_", "(190626)", "021026_0308M2101_"
  t = t.replace(/\b[TMB]OFU\b/g, '').replace(/\bPE\b/g, '').replace(/\(?\b\d{6,8}\b\)?/g, '').replace(/\b\d{4}[A-Z]\d{4}\b/g, '');
  t = t.replace(/([a-z])([A-Z])/g, '$1 $2');
  t = t.replace(/[_]+/g, ' ').replace(/\s*-\s*/g, ' – ').replace(/\s+/g, ' ').trim();
  t = t.replace(/\b(final|v\d+|copy|export|edit)\b/gi, '').replace(/\s+/g, ' ').replace(/[ –]+$/, '').trim();
  return t || filename;
}

const FIELDS = 'nextPageToken,files(id,name,mimeType,thumbnailLink,createdTime,videoMediaMetadata(width,height,durationMillis),imageMediaMetadata(width,height),size)';

async function listChildren(folderId) {
  const out = [];
  let pageToken;
  do {
    const u = new URL('https://www.googleapis.com/drive/v3/files');
    u.searchParams.set('q', `'${folderId}' in parents and trashed = false`);
    u.searchParams.set('key', KEY);
    u.searchParams.set('fields', FIELDS);
    u.searchParams.set('pageSize', '1000');
    u.searchParams.set('orderBy', 'name');
    u.searchParams.set('supportsAllDrives', 'true');
    u.searchParams.set('includeItemsFromAllDrives', 'true');
    if (pageToken) u.searchParams.set('pageToken', pageToken);
    let res;
    for (let attempt = 1; ; attempt++) { // retry transient network errors
      try { res = await fetch(u); break; } catch (e) { if (attempt >= 4) throw e; await new Promise((r) => setTimeout(r, 1500 * attempt)); }
    }
    if (!res.ok) throw new Error(`Drive API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const json = await res.json();
    out.push(...json.files);
    pageToken = json.nextPageToken;
  } while (pageToken);
  return out;
}

async function walk(folderId, category, trail, videos, report) {
  for (const f of await listChildren(folderId)) {
    if (f.mimeType === 'application/vnd.google-apps.folder') {
      const mapped = mapCategory(f.name) ?? category;
      if (!mapCategory(f.name)) report.unmapped.push(`${[...trail, f.name].join('/')} → ${mapped ?? 'Production (default)'}`);
      await walk(f.id, mapped, [...trail, f.name], videos, report);
    } else if (f.mimeType.startsWith('video/')) {
      const m = f.videoMediaMetadata || {};
      videos.push({
        id: f.id,
        title: cleanTitle(f.name),
        funnel: f.name.match(/(?:^|[^A-Z])([TMB]OFU)(?![A-Z])/)?.[1] ?? null,
        filename: f.name,
        category: category ?? 'Production',
        driveFileId: f.id,
        width: m.width ?? null,
        height: m.height ?? null,
        duration: m.durationMillis ? Math.round(Number(m.durationMillis) / 1000) : null,
        size: f.size ? Number(f.size) : null,
        thumbnail: `https://drive.google.com/thumbnail?id=${f.id}&sz=w800`,
        processing: !f.videoMediaMetadata,
      });
    } else {
      report.skippedNonVideo.push(`${[...trail, f.name].join('/')} (${f.mimeType})`);
    }
  }
}

function fromLinksTxt() {
  const file = path.join(ROOT, 'links.txt');
  if (!existsSync(file)) throw new Error('links.txt not found');
  const videos = [];
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('|').map((s) => s.trim());
    const link = parts.at(-1);
    const id = link.match(/\/d\/([\w-]{10,})/)?.[1] || link.match(/[?&]id=([\w-]{10,})/)?.[1];
    if (!id) { console.warn('  ! could not parse', line); continue; }
    videos.push({
      id, driveFileId: id,
      category: parts.length >= 2 ? mapCategory(parts[0]) ?? 'Production' : 'Production',
      title: parts.length >= 3 ? parts[1] : `Video ${videos.length + 1}`,
      width: null, height: null, duration: null,
      thumbnail: `https://drive.google.com/thumbnail?id=${id}&sz=w800`,
    });
  }
  return videos;
}

async function main() {
  let videos = [];
  const report = { unmapped: [], skippedNonVideo: [] };
  let source = 'drive-api';
  try {
    if (!KEY || !ROOT_FOLDER) throw new Error('DRIVE_API_KEY / DRIVE_FOLDER_ID missing in .env');
    await walk(ROOT_FOLDER, null, [], videos, report);
  } catch (e) {
    console.error('Drive API failed:', e.message, '\n→ falling back to links.txt');
    source = 'links.txt';
    videos = fromLinksTxt();
  }
  videos.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));

  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, videos.filter((v) => v.category === c).length]));
  writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), source, counts, videos }, null, 2));
  console.log(`✓ ${videos.length} videos → data/videos.json (source: ${source})`);
  console.table(counts);
  if (report.unmapped.length) console.log('Folders mapped by fallback:', report.unmapped);
  if (report.skippedNonVideo.length) console.log('Non-video files ignored:', report.skippedNonVideo);
  const proc = videos.filter((v) => v.processing);
  if (proc.length) console.log('No video metadata yet (may still be processing):', proc.map((v) => v.filename));
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('fetch-drive.mjs')) main();
