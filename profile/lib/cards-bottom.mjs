// Cards 7-9: projects, links, footer.
import * as si from "simple-icons";
import { Ctx, CYCLE, charW } from "./svg.mjs";
import { rng, hash32, wrapText, fmtNumber } from "./util.mjs";

// ---------------------------------------------------------------- 7. projects
export async function projectsHeadingCard({ theme }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 1280, H = 110;
  let body = ctx.frame(W, H);
  body += ctx.text(40, 56, "projects", { size: 30, weight: 700 });
  body += ctx.text(40, 86, "latest repositories - click a card to open it", { size: 15, fill: theme.text2 });
  const rand = rng(77);
  for (let c = 0; c < 14; c++) {
    for (let r = 0; r < 3; r++) {
      const v = rand();
      const lvl = v < 0.25 ? 0 : v < 0.5 ? 1 : v < 0.75 ? 2 : v < 0.92 ? 3 : 4;
      body += `<rect class="pop" x="${1000 + c * 17}" y="${30 + r * 17}" width="14" height="14" rx="3" fill="${L[lvl]}" style="animation-delay:${(c * 0.05 + r * 0.03).toFixed(2)}s"/>`;
    }
  }
  return ctx.finish(W, H, body);
}

export async function projectCard({ theme, project, index }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 630, H = 232;
  let body = ctx.frame(W, H);
  const name = project.name.length > 26 ? project.name.slice(0, 25) + "." : project.name;
  body += ctx.text(30, 56, name, { size: 24, weight: 700 });

  // little contribution-style corner motif, different for every card
  const rand = rng(hash32(project.name) + index);
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 3; r++) {
      const v = rand();
      const lvl = v < 0.2 ? 0 : v < 0.45 ? 1 : v < 0.7 ? 2 : v < 0.9 ? 3 : 4;
      body += `<rect class="pop" x="${W - 30 - 5 * 15 + c * 15}" y="${30 + r * 15}" width="12" height="12" rx="2.5" fill="${L[lvl]}" style="animation-delay:${(0.2 + c * 0.06 + index * 0.15).toFixed(2)}s"/>`;
    }
  }

  const maxChars = Math.floor((W - 60) / charW(15));
  wrapText(project.description || "No description yet.", maxChars, 3).forEach((ln, i) => {
    body += ctx.text(30, 96 + i * 23, ln, { size: 15, fill: theme.text2 });
  });

  // tags
  let tx = 30;
  for (const tag of (project.tags ?? []).slice(0, 3)) {
    const w = tag.length * charW(13) + 22;
    body += `<rect x="${tx}" y="150" width="${w.toFixed(1)}" height="28" rx="14" fill="${L[0]}" stroke="${theme.border}" stroke-width="1.5"/>`;
    body += ctx.text(tx + w / 2, 169, tag, { size: 13, anchor: "middle" });
    tx += w + 8;
  }

  // language dot + stars
  body += `<circle cx="38" cy="204" r="7" fill="${L[3]}"/>`;
  body += ctx.text(54, 209, project.language || "-", { size: 15, weight: 700 });
  const stars = `* ${fmtNumber(project.stars ?? 0)}`;
  body += ctx.text(W - 30, 209, stars, { size: 15, fill: theme.text2, anchor: "end" });
  return ctx.finish(W, H, body, "", { sampleLabel: project.sample, labelAt: { x: W / 2, y: 209, anchor: "middle" } });
}

// ---------------------------------------------------------------- 8. links
const LINK_ICONS = { instagram: "Instagram", github: "GitHub", email: "Gmail" };

export async function linkCard({ theme, link }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 295, H = 84;
  let body = `<g class="pop" style="animation-delay:.2s">${ctx.frame(W, H, 16)}`;
  const iconTitle = LINK_ICONS[link.type];
  const icon = iconTitle ? Object.values(si).find((v) => v && v.title === iconTitle) : null;
  if (icon) {
    body += `<path d="${icon.path}" transform="translate(26,26) scale(1.33)" fill="${theme.text}"/>`;
  } else {
    // simple-icons has no LinkedIn logo, so draw a plain rounded square with "in"
    body += `<rect x="26" y="26" width="32" height="32" rx="7" fill="none" stroke="${theme.text}" stroke-width="2.6"/>`;
    body += ctx.text(42, 49, "in", { size: 18, weight: 700, anchor: "middle" });
  }
  body += ctx.text(78, 40, link.label, { size: 20, weight: 700 });
  const maxC = Math.floor((W - 78 - 14) / charW(13));
  const handle = link.handle.length > maxC ? link.handle.slice(0, maxC - 1) + "." : link.handle;
  body += ctx.text(78, 62, handle, { size: 13, fill: theme.text2 });
  body += `<rect x="${W - 30}" y="20" width="10" height="10" rx="2.5" fill="${L[3]}"/></g>`;
  return ctx.finish(W, H, body);
}

// ---------------------------------------------------------------- 9. footer
export async function footerCard({ theme }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 1280, H = 180;
  let body = ctx.frame(W, H);
  const cmd = "$ git push origin main";
  const size = 22, cw = charW(size);
  [...cmd].forEach((ch, i) => {
    if (ch === " ") return;
    body += ctx.text(40 + i * cw, 60, ch, { size, weight: i === 0 ? 700 : 400, fill: i === 0 ? L[3] : theme.text, cls: "ty", style: `animation-delay:${(0.3 + i * 0.06).toFixed(2)}s` });
  });
  const n = 48, pitch = 24;
  for (let i = 0; i < n; i++) {
    const lvl = 1 + Math.min(3, Math.floor((i / n) * 4));
    body += `<rect class="pop" x="${40 + i * pitch}" y="88" width="18" height="18" rx="4" fill="${L[lvl]}" style="animation-delay:${(1.7 + i * 0.05).toFixed(2)}s"/>`;
  }
  body += ctx.text(40, 150, "Everything up-to-date", { size: 22, weight: 700, fill: L[3], cls: "fade", style: "animation-delay:4.3s" });
  const css = `.ty{animation:ty ${CYCLE}s infinite both}` +
    `@keyframes ty{0%{opacity:0}1%{opacity:1}86%{opacity:1}92%,100%{opacity:0}}`;
  return ctx.finish(W, H, body, css);
}
