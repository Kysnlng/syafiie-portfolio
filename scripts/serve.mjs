// Static server with HTTP range support (needed for <video> seeking), bound to all
// network interfaces so phones on the same Wi-Fi can open it.
//   npm run dev     →  prints localhost + LAN link + QR code
//   npm run phone   →  same, plus a temporary public cloudflared link
import { createServer } from 'node:http';
import { createGzip } from 'node:zlib';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { createReadStream, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './env.mjs';

const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || '0.0.0.0';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const BLOCK = [/^\/\.env/, /^\/scripts\//, /^\/node_modules\//, /^\/\.cache\//, /^\/\.git/, /^\/\.claude\//, /^\/showcase\//, /^\/package/];

createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (BLOCK.some((r) => r.test(p))) { res.writeHead(404).end(); return; }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404).end('Not found'); return; }
  const { size } = statSync(file);
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    createReadStream(file, { start, end }).pipe(res);
  } else {
    const cache = /\/assets\//.test(p) ? 'public, max-age=86400' : 'no-cache';
    if (/^(text|application\/json)|javascript|svg/.test(type) && /gzip/.test(req.headers['accept-encoding'] || '')) {
      res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding', 'Cache-Control': cache });
      createReadStream(file).pipe(createGzip()).pipe(res);
    } else {
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes', 'Cache-Control': cache });
      createReadStream(file).pipe(res);
    }
  }
}).listen(PORT, HOST, async () => {
  const lan = lanIPs();
  console.log(`\n  Muhammad Syafiie portfolio\n`);
  console.log(`  ▶ This computer:  http://localhost:${PORT}`);
  if (!lan.length) console.log('  ! No Wi-Fi/LAN address found — connect to a network to open it on your phone.');
  lan.forEach((ip) => console.log(`  ▶ Phone (Wi-Fi):  http://${ip}:${PORT}`));
  if (lan[0]) await showQR(`http://${lan[0]}:${PORT}`, 'Scan with your phone (same Wi-Fi):');
  console.log(`  Phone not loading? Same Wi-Fi as this PC, allow Node.js on "Private networks" if Windows Firewall asks,\n  and make sure the link ends in :${PORT}.\n`);
  if (process.argv.includes('--tunnel')) startTunnel();
});

// ---------- LAN helpers ----------
function lanIPs() {
  const out = [];
  for (const [name, addrs] of Object.entries(networkInterfaces())) {
    if (/vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|Bluetooth|TUN|TAP|VPN|WireGuard|Proton|Nord|Tailscale|ZeroTier/i.test(name)) continue;
    for (const a of addrs || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push(a.address);
  }
  // prefer typical home-router ranges first
  return out.sort((a, b) => Number(!a.startsWith('192.168.')) - Number(!b.startsWith('192.168.')));
}
async function showQR(url, label) {
  try {
    const { default: qr } = await import('qrcode-terminal');
    console.log(`\n  ${label}`);
    qr.generate(url, { small: true }, (code) => console.log(code.replace(/^/gm, '  ')));
  } catch { /* qrcode-terminal not installed: links above still work */ }
}

// ---------- optional public link (Cloudflare quick tunnel, no account) ----------
function startTunnel() {
  const local = path.join(ROOT, '.cache', 'bin', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
  const bin = existsSync(local) ? local : 'cloudflared';
  const cf = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let shown = false;
  const scan = (buf) => {
    const m = String(buf).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && !shown) { shown = true; console.log(`  ▶ Public link (any network, temporary): ${m[0]}`); showQR(m[0], 'Public link QR:'); }
  };
  cf.stdout.on('data', scan); cf.stderr.on('data', scan);
  cf.on('error', () => console.log('  ! cloudflared not found — public link skipped (LAN link above still works).'));
  process.on('exit', () => cf.kill());
}
