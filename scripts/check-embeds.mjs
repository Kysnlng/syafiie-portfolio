// Checks that every video in data/videos.json has a working public Drive embed.
//   npm run check
// Flags: permission errors (not shared "Anyone with the link"), deleted files,
// and videos Drive is still processing. Uses no API key.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './env.mjs';

const { videos } = JSON.parse(readFileSync(path.join(ROOT, 'data', 'videos.json'), 'utf8'));
const problems = [];
let ok = 0;
for (const v of videos) {
  const url = `https://drive.google.com/file/d/${v.driveFileId}/preview`;
  let status = 0, html = '';
  try { const r = await fetch(url); status = r.status; html = await r.text(); } catch (e) { status = -1; }
  const title = html.match(/<title>([^<]*)/)?.[1] ?? '';
  let issue = null;
  if (status === 404) issue = 'not found / deleted';
  else if (status === 401 || status === 403 || /ServiceLogin|accounts\.google\.com\/v3\/signin/.test(html) && !title.includes(v.filename ?? v.title)) issue = 'permission: not shared "Anyone with the link"';
  else if (status !== 200) issue = `HTTP ${status}`;
  else if (/still being processed|is processing|being processed/i.test(html)) issue = 'still processing';
  else if (/No preview available|Couldn.t preview/i.test(html)) issue = 'no preview available';
  if (issue) problems.push(`${v.category} · ${v.title}: ${issue}`); else ok++;
  process.stdout.write(issue ? '✗' : '·');
  await new Promise((r) => setTimeout(r, 250));
}
console.log(`\n${ok}/${videos.length} embeds OK`);
if (problems.length) console.log(problems.join('\n'));
process.exitCode = problems.length ? 1 : 0;
