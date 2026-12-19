// Cards 1-3: header, about (git log), stack.
import * as si from "simple-icons";
import { Ctx, CYCLE, charW } from "./svg.mjs";
import { shades } from "./theme.mjs";
import { spell } from "./pixelfont.mjs";
import { faceGrid, findPhoto } from "./face.mjs";
import { hash32, rng, shortHash, esc } from "./util.mjs";

// ---------------------------------------------------------------- 1. header
export async function headerCard({ theme, config, root }) {
  const W = 1280, H = 420;
  const ctx = new Ctx(theme);
  const L = theme.levels;
  let body = ctx.frame(W, H);

  // Left: the photo, redrawn as a 40x40 grid of rounded squares in 7 shades.
  const grid = await faceGrid(findPhoto(root, config.photo), config.photo, theme.name);
  const shade = shades(theme, 7);
  const pitch = 9.5, size = 8.3, fx = 40, fy = 20;
  let faceCss = "";
  shade.forEach((c, i) => (faceCss += `.s${i}{fill:${c}}`));
  faceCss += `.e0{fill:${L[0]}}`;
  let face = "";
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const v = grid[r][c];
      const cls = v < 0 ? "pop e0" : `pop s${v}`;
      const d = ((r + c) * 0.012).toFixed(2);
      face += `<rect class="${cls}" x="${(fx + c * pitch).toFixed(1)}" y="${(fy + r * pitch).toFixed(1)}" width="${size}" height="${size}" rx="2" style="animation-delay:${d}s"/>`;
    }
  }
  body += face;

  // Right: the name, spelled with squares on top of a random contribution graph.
  const sp = spell(config.shortName);
  const pad = 2, cols = sp.cols + pad * 2;
  const regionX = 470, regionW = 770;
  const cell = Math.min(32, regionW / cols);
  const sq = cell * 0.82;
  const gx = regionX + (regionW - cols * cell) / 2, gy = 74;
  const rand = rng(hash32(config.username));
  const pick = () => {
    const v = rand();
    return v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.77 ? 2 : v < 0.92 ? 3 : 4;
  };
  let name = "";
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = c >= pad && c < pad + sp.cols && sp.lit[r][c - pad];
      const start = L[pick()];
      const end = lit ? L[4] : L[Math.min(1, pick() > 2 ? 1 : 0)];
      const d = (c * 0.045 + r * 0.01).toFixed(2);
      name += `<rect class="t" x="${(gx + c * cell).toFixed(1)}" y="${(gy + r * cell).toFixed(1)}" width="${sq.toFixed(1)}" height="${sq.toFixed(1)}" rx="${(sq * 0.2).toFixed(1)}" fill="${end}" style="--r:${start};--e:${end};animation-delay:${d}s,${d}s"/>`;
    }
  }
  const gridW = cols * cell, gridH = 7 * cell;
  body += `<defs><linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<clipPath id="gc"><rect x="${gx}" y="${gy}" width="${gridW}" height="${gridH}"/></clipPath></defs>`;
  body += name;
  body += `<g clip-path="url(#gc)"><rect class="sweep" x="${(gx - 150).toFixed(1)}" y="${gy}" width="140" height="${gridH.toFixed(1)}" fill="url(#sw)" opacity="0"/></g>`;

  body += ctx.text(regionX, 46, `@${config.username}`, { size: 15, fill: theme.text2, cls: "fade", style: "animation-delay:.6s" });
  body += ctx.text(regionX, gy + gridH + 52, config.role, { size: 24, weight: 700, cls: "fade", style: "animation-delay:2.2s" });
  body += ctx.text(regionX, gy + gridH + 86, config.location, { size: 18, fill: theme.text2, cls: "fade", style: "animation-delay:2.5s" });

  const css = faceCss +
    `.t{transform-box:fill-box;transform-origin:center;animation:pop ${CYCLE}s infinite both,tint ${CYCLE}s infinite both}` +
    `@keyframes tint{0%,18%{fill:var(--r)}36%,88%{fill:var(--e)}96%,100%{fill:var(--r)}}` +
    `.sweep{animation:sweep ${CYCLE}s infinite both}` +
    `@keyframes sweep{0%,36%{transform:translateX(0);opacity:0}39%{opacity:1}58%{transform:translateX(${(gridW + 150).toFixed(0)}px);opacity:1}60%,100%{transform:translateX(${(gridW + 150).toFixed(0)}px);opacity:0}}`;
  return ctx.finish(W, H, body, css);
}

// ---------------------------------------------------------------- 2. about
export async function aboutCard({ theme, config }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 1280, top = 112, step = 58;
  const items = config.about;
  const H = top + (items.length - 1) * step + 64;
  let body = ctx.frame(W, H);

  // title bar
  [L[3], L[2], L[1]].forEach((c, i) => (body += `<circle cx="${42 + i * 22}" cy="36" r="7" fill="${c}"/>`));
  body += ctx.text(120, 42, `~/${config.username} $ git log --graph --oneline`, { size: 16, fill: theme.text2 });

  const lineX = 70, y0 = top, y1 = top + (items.length - 1) * step;
  const len = y1 - y0 + 24;
  body += `<line class="draw" x1="${lineX}" y1="${y0 - 12}" x2="${lineX}" y2="${y1 + 12}" stroke="${L[3]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${len}" stroke-dashoffset="0"/>`;

  const size = 19, cw = charW(size);
  items.forEach((it, i) => {
    const y = top + i * step;
    const d = (0.5 + i * 0.6).toFixed(2);
    const hash = shortHash(it.message + it.date);
    let x = 104;
    let g = `<circle cx="${lineX}" cy="${y - 6}" r="8" fill="${i === 0 ? L[3] : theme.card}" stroke="${L[3]}" stroke-width="3"/>`;
    g += ctx.text(x, y, hash, { size, weight: 700, fill: L[3] });
    x += cw * 8;
    if (i === 0) {
      const tag = "(HEAD -> main)";
      g += ctx.text(x, y, tag, { size, weight: 700, fill: theme.name === "dark" ? L[4] : L[4] });
      x += cw * (tag.length + 1);
    }
    const maxChars = Math.floor((1240 - cw * 16 - x) / cw);
    const msg = it.message.length > maxChars ? it.message.slice(0, maxChars - 3) + "..." : it.message;
    g += ctx.text(x, y, msg, { size });
    g += ctx.text(1240, y, it.date, { size: 16, fill: theme.text2, anchor: "end" });
    body += `<g class="fade" style="animation-delay:${d}s">${g}</g>`;
  });

  const css = `.draw{animation:draw ${CYCLE}s infinite both}` +
    `@keyframes draw{0%{stroke-dashoffset:${len}}30%{stroke-dashoffset:0}86%{stroke-dashoffset:0}92%,100%{stroke-dashoffset:${len}}}`;
  return ctx.finish(W, H, body, css);
}

// ---------------------------------------------------------------- 3. stack
const ALIAS = { html: "html5", java: "openjdk", css: "css", js: "javascript", "c++": "c++" };
const ICONS = new Map(Object.values(si).filter((v) => v && v.title && v.path).map((v) => [v.title.toLowerCase(), v]));

export function findIcon(name) {
  const k = name.toLowerCase();
  return ICONS.get(ALIAS[k] ?? k) ?? null;
}

export async function stackCard({ theme, config }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 1280, margin = 40, gap = 16, perRow = 8;
  const tw = (W - margin * 2 - gap * (perRow - 1)) / perRow, th = 112;
  const tools = config.stack.slice(0, 16);
  const rows = Math.ceil(tools.length / perRow);
  const H = 84 + rows * (th + gap) + 8;
  let body = ctx.frame(W, H);
  body += ctx.text(40, 50, "stack", { size: 24, weight: 700 });
  body += ctx.text(118, 50, "the tools I build with", { size: 15, fill: theme.text2 });

  tools.forEach((name, i) => {
    const r = Math.floor(i / perRow), c = i % perRow;
    const x = margin + c * (tw + gap), y = 84 + r * (th + gap);
    const d = (0.3 + i * 0.12).toFixed(2);
    let g = `<rect x="${x.toFixed(1)}" y="${y}" width="${tw.toFixed(1)}" height="${th}" rx="14" fill="${L[0]}" stroke="${theme.border}" stroke-width="1.5"/>`;
    const icon = findIcon(name);
    const cx = x + tw / 2, iy = y + 22;
    if (icon) {
      g += `<path d="${icon.path}" transform="translate(${(cx - 22).toFixed(1)},${iy}) scale(1.83)" fill="${theme.text}"/>`;
    } else {
      g += ctx.text(cx, iy + 34, "</>", { size: 26, weight: 700, anchor: "middle" });
    }
    const label = name.length > 15 ? name.slice(0, 14) + "." : name;
    g += ctx.text(cx, y + th - 18, label, { size: 14, weight: 700, anchor: "middle", fill: theme.text2 });
    body += `<g class="flip" style="animation-delay:${d}s">${g}</g>`;
  });

  const css = `.flip{transform-box:fill-box;transform-origin:center;animation:flip ${CYCLE}s infinite both}` +
    `@keyframes flip{0%{opacity:0;transform:scaleX(0)}5%{opacity:1;transform:scaleX(1.06)}8%{opacity:1;transform:scaleX(1)}86%{opacity:1;transform:scaleX(1)}92%,100%{opacity:0;transform:scaleX(0)}}`;
  return ctx.finish(W, H, body, css);
}
