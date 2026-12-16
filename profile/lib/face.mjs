// Turns the photo into a 40x40 grid of shade numbers (0-6), or -1 for an empty square.
import sharp from "sharp";

export async function faceGrid(file, photo, themeName, size = 40) {
  const crop = photo.crop;
  let img = sharp(file).rotate();
  if (crop) img = img.extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size });
  const { data } = await img
    .resize(size, size, { fit: "cover", kernel: "lanczos3" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { rx, ry } = photo.mask ?? { rx: 0.42, ry: 0.47 };
  const inside = [];
  const lum = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5, dy = (y + 0.5) / size - 0.5;
      const ok = (dx / rx) ** 2 + (dy / ry) ** 2 <= 1;
      inside.push(ok);
      lum.push(data[y * size + x] / 255);
    }
  }
  // Stretch contrast using the 4th and 96th percentile of the pixels inside the face.
  const sorted = lum.filter((_, i) => inside[i]).sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.04)] ?? 0;
  const hi = sorted[Math.floor(sorted.length * 0.96)] ?? 1;

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (!inside[i]) { row.push(-1); continue; }
      let l = Math.min(1, Math.max(0, (lum[i] - lo) / (hi - lo || 1)));
      l = Math.pow(l, 0.85);
      // Dark card: bright skin = bright squares. Light card: it flips, so dark hair = strong squares.
      const v = themeName === "dark" ? l : 1 - l;
      row.push(Math.round(v * 6));
    }
    grid.push(row);
  }
  return grid;
}
