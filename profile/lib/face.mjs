// Turns your photo into a 40x40 grid of shade numbers (0-6), or -1 for an empty square.
//
// Two kinds of photo are understood:
//   1. A cut-out PNG/WebP with a transparent background (recommended). The transparent area becomes
//      empty squares, and the program finds your outline and centres on your head by itself.
//   2. An ordinary photo with a background. It is cropped to a square and an oval is cut out of the middle.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SIZE = 40;
const EXTENSIONS = ["png", "webp", "jpg", "jpeg"];

// Finds the photo: config.photo.file if set, otherwise profile/avatar.png (or .webp / .jpg / .jpeg).
export function findPhoto(root, photo = {}) {
  if (photo.file) return path.join(root, photo.file);
  for (const ext of EXTENSIONS) {
    const candidate = path.join(root, "profile", `avatar.${ext}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("No photo found. Put your picture at profile/avatar.png (or .webp / .jpg).");
}

// Looks at the picture at a small size and reports whether it has a transparent background,
// where the person is, and where the middle of the head is.
async function analyse(file) {
  const W = 400;
  const { data, info } = await sharp(file).rotate().ensureAlpha().resize({ width: W }).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let see = 0, clear = 0;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a < 20) clear++;
      if (a > 128) {
        see++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  const transparent = clear / (width * height) > 0.03 && see > 0;
  // The head is in the top part of the subject, so use that part to find the horizontal centre.
  let sumX = 0, n = 0;
  const headBottom = minY + (maxY - minY) * 0.55;
  for (let y = minY; y <= headBottom; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (data[(y * width + x) * 4 + 3] > 128) { sumX += x; n++; }
    }
  }
  return { transparent, width, height, box: { minX, minY, maxX, maxY }, headX: n ? sumX / n : (minX + maxX) / 2 };
}

// A logo is not a face: its transparent outline becomes the shape, drawn in solid squares.
// The thin dark lines inside the logo are kept as darker squares so the letters stay readable.
async function logoGrid(file, photo, themeName, shadeList) {
  const info = await analyse(file);
  const rotated = await sharp(file).rotate().toBuffer({ resolveWithObject: true });
  const k = rotated.info.width / info.width;
  const bw = (info.box.maxX - info.box.minX + 1) * k, bh = (info.box.maxY - info.box.minY + 1) * k;
  const side = Math.round(Math.max(bw, bh) * (photo.logoPadding ?? 1.02));
  const cx = ((info.box.minX + info.box.maxX) / 2) * k, cy = ((info.box.minY + info.box.maxY) / 2) * k;
  const pad = side;
  const padded = await sharp(rotated.data).ensureAlpha()
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png().toBuffer();
  const SUB = 10;                                   // sample every square at 10x10 points
  const { data } = await sharp(padded)
    .extract({ left: Math.round(cx - side / 2) + pad, top: Math.round(cy - side / 2) + pad, width: side, height: side })
    .resize(SIZE * SUB, SIZE * SUB, { fit: "fill", kernel: "lanczos3" })
    .raw().toBuffer({ resolveWithObject: true });

  const dark = themeName === "dark";
  const grid = [];
  for (let r = 0; r < SIZE; r++) {
    const row = [];
    for (let c = 0; c < SIZE; c++) {
      let opaque = 0, line = 0;
      for (let y = 0; y < SUB; y++) {
        for (let x = 0; x < SUB; x++) {
          const i = ((r * SUB + y) * SIZE * SUB + (c * SUB + x)) * 4;
          if (data[i + 3] > 128) {
            opaque++;
            if (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] < 190) line++;
          }
        }
      }
      if (opaque < SUB * SUB * 0.22) { row.push(-1); continue; }          // mostly empty: background square
      if (line / opaque >= 0.3) { row.push(dark ? 2 : 6); continue; }   // part of an outline: dark square
      const g = 1 - (r + c) / (2 * SIZE - 2);                            // soft light from the top-left
      const lift = g > 0.66 ? 2 : g > 0.33 ? 1 : 0;
      row.push(dark ? 4 + lift : 3 + lift);
    }
    grid.push(row);
  }
  return grid;
}

export async function faceGrid(file, photo, themeName) {
  if (photo.mode === "logo") return logoGrid(file, photo, themeName);
  const info = await analyse(file);
  let pipeline;
  let useAlpha = false;

  if (info.transparent) {
    // Scale the measurements back up to the real picture size.
    const meta = await sharp(file).rotate().metadata();
    const rotated = await sharp(file).rotate().toBuffer({ resolveWithObject: true });
    const k = rotated.info.width / info.width;
    const bw = (info.box.maxX - info.box.minX + 1) * k, bh = (info.box.maxY - info.box.minY + 1) * k;
    const zoom = photo.zoom ?? 0.95;
    const side = Math.round(Math.min(bw, bh) * zoom);
    const top = Math.round(info.box.minY * k - side * 0.04);
    const left = Math.round(info.headX * k - side / 2);
    // Pad with transparent pixels first (as its own step) so the square may reach past the picture's edge.
    const pad = side;
    const padded = await sharp(rotated.data)
      .ensureAlpha()
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    pipeline = sharp(padded).extract({ left: left + pad, top: top + pad, width: side, height: side });
    useAlpha = true;
    void meta;
  } else {
    pipeline = sharp(file).rotate().ensureAlpha();
    const crop = photo.crop;
    if (crop) pipeline = pipeline.extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size });
  }

  const { data } = await pipeline.resize(SIZE, SIZE, { fit: "cover", kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });

  const { rx, ry } = photo.mask ?? { rx: 0.42, ry: 0.47 };
  const inside = [], lum = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      let ok;
      if (useAlpha) ok = data[i + 3] > 128;                          // the cut-out decides
      else {
        const dx = (x + 0.5) / SIZE - 0.5, dy = (y + 0.5) / SIZE - 0.5;
        ok = (dx / rx) ** 2 + (dy / ry) ** 2 <= 1;                   // oval for ordinary photos
      }
      inside.push(ok);
      lum.push((0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255);
    }
  }
  // Stretch contrast using the 4th and 96th percentile of the pixels that are part of the person.
  const sorted = lum.filter((_, i) => inside[i]).sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.04)] ?? 0;
  const hi = sorted[Math.floor(sorted.length * 0.96)] ?? 1;

  const grid = [];
  for (let y = 0; y < SIZE; y++) {
    const row = [];
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      if (!inside[i]) { row.push(-1); continue; }
      let l = Math.min(1, Math.max(0, (lum[i] - lo) / (hi - lo || 1)));
      l = Math.pow(l, 0.85);
      // Dark card: bright skin = bright squares. Light card: it flips, so dark hair = strong squares.
      const v = themeName === "dark" ? l : 1 - l;
      // A cut-out person never uses the two faintest shades, so dark hair stays visible against the empty squares.
      row.push(useAlpha ? 2 + Math.round(v * 4) : Math.round(v * 6));
    }
    grid.push(row);
  }
  return grid;
}
