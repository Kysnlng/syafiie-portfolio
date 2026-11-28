# Muhammad Syafiie — Video Editor portfolio

**Live:** https://kysnlng.github.io/syafiie-portfolio/ (GitHub Pages, redeploys automatically on every push to `master`; QR code: `site-qr.png`)

A one-page portfolio for **Muhammad Syafiie bin Mokhtar** (Video Editor | Content Editor | Content Creator).
It has one goal: getting brands and creators to tap **Chat on WhatsApp**.

It's plain HTML, CSS and JS with no framework and no runtime dependencies. The shipped site is everything except `scripts/`, `node_modules/`, `.cache/` and `.env`.

```
index.html            the page
css/style.css         all styles (palette, type, layout, motion)
js/main.js            i18n EN/BM, hero reel, carousel/grid, lightbox
data/videos.json      GENERATED from Google Drive (committed)
data/hero-clips.json  GENERATED list of hero loop clips
data/titles.json      optional display titles per Drive filename (edit freely)
data/config.js        GENERATED: WhatsApp number only (no secrets)
assets/               cartoon sticker, hero clips + posters, video posters, og.jpg
scripts/              build-time tools (Node), never shipped
```

## Run it

Requires Node 18+.

```bash
npm install          # dev tools only: ffmpeg-static, sharp
npm run dev          # writes data/config.js, serves http://localhost:5173
```

### Open it on your phone

```bash
npm run phone        # LAN link + QR code, plus a temporary public link (cloudflared)
```

The server binds to `0.0.0.0` and prints `http://<this-PC-IP>:5173` with a QR code. Your phone must be on the **same Wi-Fi**. If it doesn't load, allow Node.js on *Private networks* when Windows Firewall asks, check the Wi-Fi is set to *Private* (not Public) in Windows settings, and make sure the link ends in `:5173`. The public `*.trycloudflare.com` link works on any network but changes every time the server restarts (cloudflared is downloaded to `.cache/bin/`).

### Showcase image

With the server running: `npm run showcase`. It captures full-page desktop (1440 @2x) and mobile (390 @3x) screenshots with Playwright + Edge, then composes `showcase/syafiie-site-showcase.png` (4000 px) plus desktop-only and mobile-only versions.

To deploy, upload the repo to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages) **without** `.env`, `scripts/` or `node_modules/`. There's no build step on the host, because the generated files are committed.

## Set the WhatsApp number

The number is a **placeholder** (`60000000000`) until you set the real one.

1. Open `.env` and set `WHATSAPP_NUMBER`. Use digits only, with the country code and no `+` or spaces, e.g. `60123456789`.
2. Run `npm run config`. This rewrites `data/config.js`.
3. Redeploy.

Every WhatsApp button on the page uses that number. The lightbox button pre-fills a message naming the video the visitor was watching.

## Update the videos from Google Drive

`.env` holds the build-time credentials:

```
DRIVE_API_KEY=…            # used ONLY by scripts/, never shipped
DRIVE_FOLDER_ID=1tWulgQkTvycAbPdkds5aYlzn-z3QUaEY
WHATSAPP_NUMBER=…
```

After adding, removing or moving videos in Drive:

```bash
npm run build        # = drive + posters + config
npm run check        # confirms every embed is publicly playable
```

- `npm run drive` lists the folder recursively (with pagination, including shared drives) and writes `data/videos.json`. Each subfolder becomes a category: **Production, Story, Headtalk, Testimonial, Animation, UGC**. Unknown folder names are matched sensibly (e.g. "Motion" → Animation) and reported.
- Titles come from `data/titles.json` when a filename is listed there. Otherwise they're cleaned automatically: ad codes such as `MOFU_PE_12082026_` are stripped and camelCase is split. Add a line to `titles.json` to rename any video.
- `npm run posters` saves a small WebP poster per video in `assets/posters/`. Existing posters are skipped (`-- --force` redoes them all).
- `npm run clips` rebuilds the hero loops: 12 muted 6-second 720p MP4s of about 100–300 KB each, plus JPG posters. Pick clips in `PICKS` inside `scripts/make-hero-clips.mjs`. To use your own footage instead, drop MP4s in `assets/hero-clips/source/`.
- `npm run og` rebuilds the link-preview image `assets/og.jpg`.

**If the Drive API fails** (key restricted, quota, network), `npm run drive` falls back to `links.txt`. Copy `links.example.txt` to `links.txt` and list one Drive link per line, optionally as `Category | Title | link`.

## Drive sharing rules (important)

- Every video **must stay "Anyone with the link → Viewer"**. Embeds of private files show a sign-in or permission error.
- Videos play in full through Drive's player (`/file/d/ID/preview`). Each iframe is created only when the lightbox opens and removed when it closes, so the page never loads 36 players at once.
- A newly uploaded video can show "still processing" for a few minutes to hours. Run `npm run check` after uploading.

## If embeds stop working

1. Run `npm run check`. It lists every video with its problem (permission, deleted, processing).
2. **Permission error:** re-share the file (or the whole folder) as "Anyone with the link".
3. **Not found:** the file was deleted or replaced, so its ID changed. Run `npm run build` again.
4. **"Too many views / quota exceeded":** Drive throttles very popular files for about 24 hours. If that becomes common, host the MP4s on a video host (Bunny Stream, Cloudflare Stream, Vimeo) and switch the iframe URL in `showVideo()` in `js/main.js`.
5. **Drive API key errors when rebuilding:** create a new browser key in Google Cloud Console with the Drive API enabled, put it in `.env`, and re-run. The live site doesn't need the key.

## Notes

- EN/BM toggle: the choice is saved per visitor and defaults to BM when the phone's language is Malay. Copy lives in the `T` object at the top of `js/main.js`.
- Motion respects `prefers-reduced-motion`. On phones and data-saver connections the hero reel shows poster frames with a slow zoom instead of playing video.
- The cartoon sticker (`assets/syafiie-cartoon.png` / `.webp`) was generated with reAPI from the client photo (`assets/client.png`). The white die-cut border and outline were added by `scripts/cutout.mjs`.
