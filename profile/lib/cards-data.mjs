// Cards 4-6: stats, languages, streak. These use the real numbers fetched from GitHub.
import { Ctx, CYCLE } from "./svg.mjs";
import { fmtDate, monthOf, fmtNumber } from "./util.mjs";

// ---------------------------------------------------------------- 4. stats
export async function statsCard({ theme, data }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 630, H = 350;
  let body = ctx.frame(W, H);
  body += ctx.text(30, 48, "stats", { size: 24, weight: 700 });
  body += ctx.text(118, 48, "last 12 months, log scale", { size: 14, fill: theme.text2 });

  const s = data.stats;
  const items = [
    ["commits", s.commits], ["PRs", s.prs], ["issues", s.issues], ["stars", s.stars], ["repos", s.repos],
  ];
  const base = 300, pitch = 13, bh = 10, bw = 52, maxBlocks = 16;
  const slot = (W - 60) / items.length;
  let css = "";
  items.forEach(([label, v], i) => {
    const cx = 30 + slot / 2 + i * slot;
    const n = v <= 0 ? 0 : Math.min(maxBlocks, Math.round(Math.log10(v + 1) * 4) + 1);
    const d0 = 0.3 + i * 0.25;
    for (let j = 0; j < n; j++) {
      const lvl = 1 + Math.min(3, Math.floor((j / Math.max(n, 1)) * 4));
      const y = base - (j + 1) * pitch + (pitch - bh);
      body += `<rect class="drop" x="${(cx - bw / 2).toFixed(1)}" y="${y}" width="${bw}" height="${bh}" rx="2.5" fill="${L[lvl]}" style="animation-delay:${(d0 + j * 0.06).toFixed(2)}s"/>`;
    }
    if (n === 0) body += `<rect class="drop" x="${(cx - bw / 2).toFixed(1)}" y="${base - bh}" width="${bw}" height="${bh}" rx="2.5" fill="${L[0]}" style="animation-delay:${d0}s"/>`;
    const topY = base - Math.max(n, 1) * pitch;
    body += ctx.text(cx, topY - 4, fmtNumber(v), { size: 17, weight: 700, anchor: "middle", cls: "fade", style: `animation-delay:${(d0 + n * 0.06 + 0.1).toFixed(2)}s` });
    body += ctx.text(cx, base + 28, label, { size: 14, fill: theme.text2, anchor: "middle" });
  });
  css += `.drop{animation:drop ${CYCLE}s infinite both}` +
    `@keyframes drop{0%{opacity:0;transform:translateY(-70px)}5%{opacity:1;transform:translateY(0)}86%{opacity:1;transform:translateY(0)}92%,100%{opacity:0;transform:translateY(-70px)}}`;
  return ctx.finish(W, H, body, css, { sampleLabel: data.sample });
}

// ---------------------------------------------------------------- 5. languages
// Gives every language a whole number of squares that add up to exactly 100.
export function languageSquares(languages) {
  const total = languages.reduce((a, l) => a + l.size, 0) || 1;
  let list = languages.map((l) => ({ name: l.name, exact: (l.size / total) * 100 }));
  if (list.length > 5) {
    const rest = list.slice(5).reduce((a, l) => a + l.exact, 0);
    list = [...list.slice(0, 5), { name: "Other", exact: rest }];
  }
  list.forEach((l) => (l.n = Math.floor(l.exact)));
  let left = 100 - list.reduce((a, l) => a + l.n, 0);
  [...list].sort((a, b) => (b.exact - b.n) - (a.exact - a.n)).forEach((l) => { if (left > 0) { l.n++; left--; } });
  return list.filter((l) => l.n > 0);
}

export async function languagesCard({ theme, data }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 630, H = 350;
  let body = ctx.frame(W, H);
  body += ctx.text(30, 48, "languages", { size: 24, weight: 700 });
  body += ctx.text(176, 48, "1 square = 1%", { size: 14, fill: theme.text2 });

  const langs = languageSquares(data.languages);
  const colorFor = (i, l) => (l.name === "Other" ? theme.text2 : [L[4], L[3], L[2], L[1], L[1]][Math.min(i, 4)]);
  // Light mode runs the other way round, so the biggest language is the strongest colour in both modes.
  let idx = 0;
  const cell = 22, pitch = 25, gx = 30, gy = 76;
  langs.forEach((l, li) => {
    for (let k = 0; k < l.n; k++, idx++) {
      const r = Math.floor(idx / 10), c = idx % 10;
      body += `<rect class="pop" x="${gx + c * pitch}" y="${gy + r * pitch}" width="${cell}" height="${cell}" rx="4" fill="${colorFor(li, l)}" style="animation-delay:${(0.2 + idx * 0.022).toFixed(2)}s"/>`;
    }
  });
  const lx = 322;
  langs.forEach((l, i) => {
    const y = 108 + i * 42;
    const d = (0.4 + i * 0.3).toFixed(2);
    let g = `<rect x="${lx}" y="${y - 15}" width="18" height="18" rx="4" fill="${colorFor(i, l)}"/>`;
    g += ctx.text(lx + 30, y, l.name.length > 16 ? l.name.slice(0, 15) + "." : l.name, { size: 17, weight: 700 });
    g += ctx.text(W - 30, y, `${l.n}%`, { size: 17, fill: theme.text2, anchor: "end" });
    body += `<g class="fade" style="animation-delay:${d}s">${g}</g>`;
  });
  return ctx.finish(W, H, body, "", { sampleLabel: data.sample });
}

// ---------------------------------------------------------------- 6. streak
export function analyse(days) {
  let best = { start: -1, end: -1, len: 0 }, runStart = -1;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (runStart < 0) runStart = i;
      const len = i - runStart + 1;
      if (len >= best.len) best = { start: runStart, end: i, len };
    } else runStart = -1;
  });
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--;         // today may not have commits yet
  let start = end;
  while (start >= 0 && days[start].count > 0) start--;
  const current = end >= 0 && days[end].count > 0 ? { start: start + 1, end, len: end - start } : { start: -1, end: -1, len: 0 };
  return { best, current };
}

export async function streakCard({ theme, data }) {
  const ctx = new Ctx(theme);
  const L = theme.levels;
  const W = 1280, H = 330;
  let body = ctx.frame(W, H);
  const days = data.calendar.days;
  const max = Math.max(1, ...days.map((d) => d.count));
  const lvl = (n) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  const { best, current } = analyse(days);

  const gx = 40, gy = 122, pitch = 17, cell = 14;
  const first = new Date(days[0].date + "T00:00:00Z").getUTCDay();
  const step = Math.min(0.07, 3 / Math.max(best.len, 1));
  let lastMonth = "";
  days.forEach((d, i) => {
    const col = Math.floor((i + first) / 7), row = (i + first) % 7;
    const x = gx + col * pitch, y = gy + row * pitch;
    if (row === 0 || i === 0) {
      const m = monthOf(d.date);
      if (m !== lastMonth && x < gx + 53 * pitch - 30) { body += ctx.text(x, gy - 14, m, { size: 12, fill: theme.text2 }); lastMonth = m; }
    }
    const inBest = i >= best.start && i <= best.end && best.len > 0;
    const base = L[lvl(d.count)];
    const popDelay = (0.1 + col * 0.03).toFixed(2);
    if (inBest) {
      const sd = (2.2 + (i - best.start) * step).toFixed(2);
      body += `<rect class="st" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${L[4]}" stroke="${L[3]}" stroke-width="1.5" style="--o:${base};--h:${L[4]};animation-delay:${popDelay}s,${sd}s"/>`;
    } else {
      body += `<rect class="pop" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${base}" style="animation-delay:${popDelay}s"/>`;
    }
  });

  const px = 990;
  const range = (r) => (r.len > 0 ? `${fmtDate(days[r.start].date)} - ${fmtDate(days[r.end].date)}` : "no active streak");
  const block = (y, big, unit, label, note, color) => {
    let g = ctx.text(px, y, big, { size: 38, weight: 700, fill: color });
    g += ctx.text(px + big.length * 22.8 + 10, y, unit, { size: 15, fill: theme.text2 });
    g += ctx.text(px, y + 24, label, { size: 14, weight: 700 });
    if (note) g += ctx.text(px, y + 44, note, { size: 13, fill: theme.text2 });
    return g;
  };
  let panel = block(86, fmtNumber(data.calendar.total), "", "contributions in the last year", `${fmtDate(days[0].date)} - ${fmtDate(days[days.length - 1].date)}`, theme.text);
  panel += block(176, String(current.len), current.len === 1 ? "day" : "days", "current streak", range(current), L[3]);
  panel += block(266, String(best.len), best.len === 1 ? "day" : "days", "longest streak", range(best), L[3]);
  body += `<g class="fade" style="animation-delay:.8s" >${panel}</g>`;

  const css = `.st{transform-box:fill-box;transform-origin:center;animation:pop ${CYCLE}s infinite both,streak ${CYCLE}s infinite both}` +
    `@keyframes streak{0%,30%{fill:var(--o);stroke-opacity:0}38%,86%{fill:var(--h);stroke-opacity:1}92%,100%{fill:var(--o);stroke-opacity:0}}`;
  return ctx.finish(W, H, body, css, { sampleLabel: data.sample });
}
