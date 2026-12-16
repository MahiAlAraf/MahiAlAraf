// Shared SVG plumbing: fonts, base CSS/animations, and a small drawing context.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import { esc } from "./util.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const fontDir = path.resolve(here, "../../node_modules/@fontsource/jetbrains-mono/files");
const FONT_FILES = {
  400: fs.readFileSync(path.join(fontDir, "jetbrains-mono-latin-400-normal.woff2")),
  700: fs.readFileSync(path.join(fontDir, "jetbrains-mono-latin-700-normal.woff2")),
};

// Every card loops. CYCLE is the length of one build-hold-clear loop in seconds.
export const CYCLE = 12;

// JetBrains Mono is monospaced: every character is 0.6 of the font size wide.
export const charW = (size) => size * 0.6;

const BASE_CSS = `
text{font-family:JB,'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace}
.pop{transform-box:fill-box;transform-origin:center;animation:pop ${CYCLE}s infinite both}
.fade{animation:fade ${CYCLE}s infinite both}
@keyframes pop{0%{opacity:0;transform:scale(.2)}4%{opacity:1;transform:scale(1.15)}7%{opacity:1;transform:scale(1)}86%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.2)}}
@keyframes fade{0%{opacity:0}8%{opacity:1}86%{opacity:1}92%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

export class Ctx {
  constructor(theme) {
    this.theme = theme;
    this.chars = new Set();
    this.css = "";
  }

  // <text> element. Remembers every character so the font can be cut down to just those.
  text(x, y, str, { size = 16, weight = 400, fill, anchor = "start", cls = "", style = "", opacity } = {}) {
    for (const ch of String(str)) this.chars.add(ch);
    const f = fill ?? this.theme.text;
    return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${f}"` +
      (anchor !== "start" ? ` text-anchor="${anchor}"` : "") +
      (cls ? ` class="${cls}"` : "") +
      (style ? ` style="${style}"` : "") +
      (opacity != null ? ` opacity="${opacity}"` : "") +
      `>${esc(str)}</text>`;
  }

  // A rounded card background with the theme border.
  frame(w, h, rx = 18) {
    return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${rx}" fill="${this.theme.card}" stroke="${this.theme.border}" stroke-width="2"/>`;
  }

  async finish(w, h, body, extraCss = "", { sampleLabel = false, labelAt = null } = {}) {
    let label = "";
    if (sampleLabel) {
      const at = labelAt ?? { x: w - 26, y: 34, anchor: "end" };
      label = `<g>${this.text(at.x, at.y, "Sample data", { size: 13, fill: this.theme.text2, anchor: at.anchor })}</g>`;
    }
    const chars = [...this.chars].join("") + " ";
    const faces = [];
    for (const weight of [400, 700]) {
      const sub = await subsetFont(FONT_FILES[weight], chars, { targetFormat: "woff2" });
      faces.push(`@font-face{font-family:JB;font-weight:${weight};src:url(data:font/woff2;base64,${sub.toString("base64")}) format("woff2")}`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">` +
      `<style>${faces.join("")}${BASE_CSS}${extraCss}</style>${body}${label}</svg>`;
  }
}

// style attribute for an element that pops in after `delay` seconds.
export const delay = (s) => `animation-delay:${s.toFixed(2)}s`;
