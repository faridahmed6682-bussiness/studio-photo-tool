# Photo Enhance PWA — ছবি সুন্দর করুন · ফটো স্টুডিও

Standalone, installable photo enhancer + photo-studio shop tool.
No API key, no server upload — the photo never leaves the phone.
Bengali-first UI. Background removal is AI (remove.bg-style) running
in the browser; everything else runs offline in `<canvas>`.

## Features

### Enhance (original, unchanged)
- Upload from gallery / camera (`capture="environment"`), drag & drop, paste
- One-tap Auto enhance on load; presets: Auto, Professional/Product, Portrait, Vivid, Soft, Original
- Auto levels (per-channel histogram stretch), brightness, contrast, saturation,
  sharpness (convolution), clarity (midtone curve, via presets)
- Before/after compare slider, rotate left/right, reset
- Download full-resolution JPG (quality 0.92) or PNG
- Safety caps: max 25 MB file / 50 megapixels, with a Bengali message

### Photo Studio (ফটো স্টুডিও tab)
- **Passport / ID sizes (300 dpi):** Passport 35×45mm (413×531), Stamp 20×25mm
  (236×295), Visa 51×51mm / 2×2in (600×600), 4R 4×6in (1200×1800), 5R 5×7in (1500×2100)
- Crop with face-guide overlay (head oval + eye line), zoom / left-right /
  up-down sliders, or drag the photo directly
- **AI background remove (one click, remove.bg-style):** ISNet model
  (`@imgly/background-removal`, `isnet_fp16`) runs in the browser —
  HD transparent PNG, hair-level edges, any background. First use
  downloads the model (~80 MB) once; the service worker caches it, so
  repeat use is offline. The photo is never uploaded. If the model
  cannot load (no internet on first use), an honest plain-background
  flood-fill fallback (corner sampling + tolerance/feather/despill)
  is used and labelled in the UI. While AI loads the ORIGINAL photo is
  shown — the fallback never masquerades as the AI result. AI input is
  padded with the sampled background color (close-up faces filling the
  frame otherwise lose forehead/hair), and the mask is refined
  (hole-fill, interior skin/hair rescue, speckle removal, halo kill);
  the fallback itself never eats skin and cannot flood across a strong
  edge. Regression tests: `node test/bg-refine.test.js`.
- **One-tap background replace presets:** white, light blue, blue, red, grey,
  gradient studio, office backdrop, nature backdrop (office/nature/gradient
  are drawn locally — no external images), custom color, custom image upload
- **Dress / clothing color change:** tap the dress to pick its color, then
  one-tap target swatches (or custom color); hue-shift with tolerance slider,
  shading/luminance preserved, approximate skin-tone protection
- **Print sheet:** A4 (2480×3508 @300dpi) and 4×6 landscape (1800×1200,
  8 passport copies) with 4/8/12/16/24/30 copies (capped at what fits at
  true size, with a note), dashed cut guides, sheet preview, JPG/PNG download.
  Photos are rotated on the sheet only when that fits more copies (e.g. 4R on A4).
- Single-photo download at exact print size (JPG flattens transparency to white)

## Files
- `index.html` — UI shell (apple touch icon/meta included); status line sits
  outside both sections so upload errors are visible
- `style.css` — mobile-first styles, checkerboard + face-guide + swatches
- `app.js` — all logic; pure pixel/layout functions between `PURE-START` /
  `PURE-END` markers are DOM-free and unit-testable in Node
- `manifest.webmanifest` — name/short_name, standalone, theme/background, 192+512 icons (any + maskable)
- `sw.js` — service worker `photo-enhance-v5`: deletes only `photo-enhance-*`
  caches, matches only its own cache, runtime-caches only its own static
  assets, stale-while-revalidate for HTML/JS/CSS/manifest, cache-first icons
- `icons/` — generated with Python PIL (192, 512, maskable 192/512, apple-touch 180)

## Run / install
Service workers + install prompt need HTTPS (or localhost):

```bash
cd photo-enhance-pwa
python3 -m http.server 8080
# open http://localhost:8080
```

To use on a phone, host this folder on any static HTTPS host
(e.g. GitHub Pages / Netlify / Render static), open the URL in Chrome on
Android, then tap **Install / ইনস্টল করুন** (or ⋮ → "Add to Home screen").
On iPhone Safari: Share → "Add to Home Screen".
After the first load it works fully offline.


## Licence note

AI background removal uses `@imgly/background-removal` (AGPL-3.0),
loaded unmodified from CDN; this PWA's source is public in this repo.
