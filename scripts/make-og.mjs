// Builds assets/og.jpg (1200x630 link preview for WhatsApp/socials) from hero posters + the sticker.
import sharp from 'sharp';
const W = 1200, H = 630;
const card = async (f, w, h) => sharp(f).resize(w, h, { fit: 'cover' })
  .composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="22" ry="22"/></svg>`), blend: 'dest-in' }]).png().toBuffer();
const clips = ['01', '05', '06', '09'];
const layers = [];
for (let i = 0; i < clips.length; i++) layers.push({ input: await card(`assets/hero-clips/clip-${clips[i]}.jpg`, 190, 338), left: 50 + i * 205, top: i % 2 ? 175 : 145 });
const sticker = await sharp('assets/syafiie-cartoon.png').resize({ height: 560 }).toBuffer();
layers.push({ input: sticker, left: 690, top: 50 });
await sharp({ create: { width: W, height: H, channels: 3, background: '#F3EEE5' } })
  .composite([{ input: Buffer.from(`<svg width="${W}" height="${H}"><rect y="${H - 26}" width="${W}" height="26" fill="#FF4A1C"/></svg>`) }, ...layers])
  .jpeg({ quality: 84 }).toFile('assets/og.jpg');
console.log('✓ assets/og.jpg');
