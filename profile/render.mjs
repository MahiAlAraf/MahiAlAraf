// Draws every card twice (light and dark) into profile/cards/ and writes README.md.
//   node profile/render.mjs            -> uses profile/data/github.json if present, else sample data
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { buildThemes } from "./lib/theme.mjs";
import { sampleData } from "./lib/sample.mjs";
import { findPhoto } from "./lib/face.mjs";
import { headerCard, aboutCard, stackCard } from "./lib/cards-top.mjs";
import { statsCard, languagesCard, streakCard } from "./lib/cards-data.mjs";
import { projectsHeadingCard, projectCard, linkCard, footerCard } from "./lib/cards-bottom.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(fs.readFileSync(path.join(root, "profile/config.json"), "utf8"));
const colors = JSON.parse(fs.readFileSync(path.join(root, "profile/colors.json"), "utf8"));
const THEMES = buildThemes(colors);
const dataFile = path.join(root, "profile/data/github.json");
const data = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, "utf8")) : sampleData(config);
console.log(data.sample ? "Using SAMPLE data (no fetched data found)." : `Using real data fetched ${data.fetchedAt}.`);

// ---- choose the projects: newest repos from GitHub, with optional wording from config.json
function pickProjects() {
  const over = Object.fromEntries(Object.entries(config.projects.overrides ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
  const n = config.projects.count ?? 4;
  let list;
  if (data.sample || !data.repos.length) {
    list = Object.entries(config.projects.overrides ?? {}).slice(0, n).map(([name, o]) => ({ name, ...o, sample: true }));
  } else {
    list = data.repos.slice(0, n).map((r) => {
      const o = over[r.name.toLowerCase()] ?? {};
      return {
        name: r.name,
        url: r.url,
        description: o.description || r.description,
        language: r.language || o.language,
        tags: o.tags?.length ? o.tags : r.topics?.length ? r.topics : r.language ? [r.language.toLowerCase()] : [],
        stars: r.stars,
      };
    });
  }
  return list.map((p) => ({ ...p, url: p.url ?? `https://github.com/${config.username}/${p.name}`, stars: p.stars ?? 0 }));
}
const projects = pickProjects();

// ---- draw
const outDir = path.join(root, "profile/cards");
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (f.endsWith(".svg")) fs.unlinkSync(path.join(outDir, f));

const written = [];
for (const theme of Object.values(THEMES)) {
  const jobs = {
    header: () => headerCard({ theme, config, root }),
    about: () => aboutCard({ theme, config }),
    stack: () => stackCard({ theme, config }),
    stats: () => statsCard({ theme, data }),
    languages: () => languagesCard({ theme, data }),
    streak: () => streakCard({ theme, data }),
    "projects-heading": () => projectsHeadingCard({ theme }),
    footer: () => footerCard({ theme }),
  };
  projects.forEach((p, i) => (jobs[`project-${i + 1}`] = () => projectCard({ theme, project: p, index: i })));
  config.links.forEach((l, i) => (jobs[`link-${i + 1}`] = () => linkCard({ theme, link: l })));
  for (const [name, make] of Object.entries(jobs)) {
    const svg = await make();
    fs.writeFileSync(path.join(outDir, `${name}-${theme.name}.svg`), svg);
    written.push(svg);
  }
}
const version = crypto.createHash("sha1").update(written.join("")).digest("hex").slice(0, 8);  // changes only when a card changes

// ---- page layout, shared by the README and the local preview
function layout(img) {
  const pair = (a, b) => `<p align="center">${a} ${b}</p>`;
  const one = (x) => `<p align="center">${x}</p>`;
  const lines = [
    one(img("header", `${config.shortName} - header`, "100%")),
    one(img("about", "About me as a git log", "100%")),
    one(img("stack", "Tech stack", "100%")),
    pair(img("stats", "GitHub stats", "49%"), img("languages", "Language breakdown", "49%")),
    one(img("streak", "Contribution streak", "100%")),
    one(img("projects-heading", "Projects", "100%")),
  ];
  for (let i = 0; i < projects.length; i += 2) {
    const card = (k) => img(`project-${k + 1}`, `Project: ${projects[k].name}`, "49%", projects[k].url);
    lines.push(pair(card(i), projects[i + 1] ? card(i + 1) : ""));
  }
  lines.push(`<p align="center">${config.links.map((l, i) => img(`link-${i + 1}`, `${l.label}: ${l.handle}`, "23%", l.url)).join(" ")}</p>`);
  lines.push(one(img("footer", "git push origin main", "100%")));
  return lines.join("\n\n");
}

const picture = (name, alt, width, href) => {
  const pic = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg?v=${version}"><img src="profile/cards/${name}-light.svg?v=${version}" alt="${alt}" width="${width}" align="top"></picture>`;
  return href ? `<a href="${href}">${pic}</a>` : pic;
};
fs.writeFileSync(path.join(root, "README.md"), layout(picture) + "\n");

// ---- local preview (open profile/preview.html in a browser)
const preview = (mode) => layout((name, alt, width, href) => {
  const tag = `<img src="cards/${name}-${mode}.svg" alt="${alt}" width="${width}" style="vertical-align:top">`;
  return href ? `<a href="${href}">${tag}</a>` : tag;
});
fs.writeFileSync(path.join(root, "profile/preview.html"), `<!doctype html><meta charset="utf-8"><title>Profile preview</title>
<style>body{margin:0;font:14px sans-serif}.pane{padding:24px}.dark{background:#0d1117;color:#e6edf3}.light{background:#fff;color:#1f2328}
.md{width:888px;max-width:100%;margin:0 auto}p{margin:0 0 16px;text-align:center}h2{text-align:center;font-weight:600}</style>
<div class="pane dark"><h2>Dark</h2><div class="md">${preview("dark")}</div></div>
<div class="pane light"><h2>Light</h2><div class="md">${preview("light")}</div></div>`);

console.log(`Rendered ${written.length} cards, version ${version}.`);
