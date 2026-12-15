#!/usr/bin/env python3
"""Regenerates the 'Now Streaming' GitHub profile (README.md + assets/*.svg)
from live GitHub data. Run by .github/workflows/update-profile.yml.

  python scripts/generate.py                  # live data (needs `gh` + GH_TOKEN)
  python scripts/generate.py --fixture f.json # offline test with saved data
"""
import base64, datetime as dt, io, json, math, os, subprocess, sys, time, urllib.request, zlib
from pathlib import Path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
USER = os.environ.get("PROFILE_USER", "MahiAlAraf")
OUT = Path(os.environ.get("PROFILE_OUT", ROOT))
FD = ROOT / "scripts" / "fonts"
FONTS = {
    "anton": TTFont(FD / "anton-latin-400-normal.woff"),
    "i600": TTFont(FD / "inter-latin-600-normal.woff"),
    "i700": TTFont(FD / "inter-latin-700-normal.woff"),
    "i800": TTFont(FD / "inter-latin-800-normal.woff"),
    "i900": TTFont(FD / "inter-latin-900-normal.woff"),
}
ACCENT, WHITE, CREAM = "#ff7a3d", "#ffffff", "#fbf5ef"

# ----------------------------------------------------------------- data ----
def gh(*args):
    r = subprocess.run(["gh", "api", *args], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"gh api {args[0]} failed: {r.stderr.strip()[:300]}")
    return json.loads(r.stdout)

def fetch_live():
    user = gh(f"users/{USER}")
    repos = gh(f"users/{USER}/repos?per_page=100&type=owner&sort=pushed")
    langs = {r["name"]: gh(f"repos/{USER}/{r['name']}/languages") for r in repos if not r["fork"]}
    q = ('{user(login:"%s"){contributionsCollection{contributionCalendar{totalContributions '
         'weeks{contributionDays{date contributionCount}}}}}}' % USER)
    cal = gh("graphql", "-f", f"query={q}")["data"]["user"]["contributionsCollection"]["contributionCalendar"]
    days = [(d["date"], d["contributionCount"]) for w in cal["weeks"] for d in w["contributionDays"]]
    avatar = None
    try:
        url = user["avatar_url"] + ("&" if "?" in user["avatar_url"] else "?") + "s=600"
        avatar = base64.b64encode(urllib.request.urlopen(url, timeout=20).read()).decode()
    except Exception as e:
        print("avatar fetch failed:", e)
    return dict(user=user, repos=repos, langs=langs, total=cal["totalContributions"], days=days, avatar=avatar)

# ------------------------------------------------------------- text -> paths --
def measure(font, text, size, ls=0.0):
    f = FONTS[font]; cmap = f.getBestCmap(); hm = f["hmtx"]; s = size / f["head"].unitsPerEm
    return sum(hm[cmap.get(ord(c), cmap[ord("?")])][0] * s + ls for c in text) - ls

def text(font, s, x, y, size, fill, ls=0.0, anchor="start", width=None, stroke=None, sw=0, stroke_first=False):
    if width: size = size * width / measure(font, s, size, ls)
    f = FONTS[font]; gs = f.getGlyphSet(); cmap = f.getBestCmap(); sc = size / f["head"].unitsPerEm
    w = measure(font, s, size, ls)
    cx = x - (w if anchor == "end" else w / 2 if anchor == "middle" else 0)
    d = []
    for ch in s:
        gn = cmap.get(ord(ch), cmap[ord("?")])
        pen = SVGPathPen(gs); gs[gn].draw(TransformPen(pen, (sc, 0, 0, -sc, cx, y)))
        d.append(pen.getCommands()); cx += f["hmtx"][gn][0] * sc + ls
    a = f'fill="{fill}"'
    if stroke:
        a += f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"'
        if stroke_first: a += ' paint-order="stroke"'
    return f'<path d="{" ".join(d)}" {a}/>'

def fit(font, s, size, maxw, ls=0.0):
    """Shrink font size until the text fits maxw."""
    w = measure(font, s, size, ls)
    return size if w <= maxw else size * maxw / w

def wrap(s, font, size, maxw, lines=2):
    words, out, cur = s.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if measure(font, t, size) <= maxw or not cur: cur = t
        else: out.append(cur); cur = w
    out.append(cur)
    if len(out) > lines:
        out = out[:lines]; out[-1] = out[-1].rstrip(" .,") + "..."
    return out

def star(cx, cy, r, fill):
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5; rr = r if k % 2 == 0 else r * 0.42
        pts.append(f"{cx+rr*math.cos(a):.2f},{cy+rr*math.sin(a):.2f}")
    return f'<polygon points="{" ".join(pts)}" fill="{fill}"/>'

# ------------------------------------------------------------------ model ----
def parse_time(s): return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))

def ago(days):
    if days < 1: return "updated today"
    if days < 2: return "updated yesterday"
    if days < 45: return f"updated {int(days)} days ago"
    if days < 365: return f"updated {round(days/30)} mo ago"
    return f"updated {round(days/365)} yr ago"

def display_title(name):
    return " ".join(name.replace("-", " ").replace("_", " ").split()).upper()

def streaks(days, today):
    counts = dict(days); longest = run = 0
    for d, c in days:
        run = run + 1 if c > 0 else 0; longest = max(longest, run)
    cur, d = 0, today
    if counts.get(d.isoformat(), 0) == 0: d -= dt.timedelta(days=1)
    while counts.get(d.isoformat(), 0) > 0: cur += 1; d -= dt.timedelta(days=1)
    return cur, longest

PALETTES = [  # gradient (tl, br), accent, art style
    (("#7c5a99", "#1f1506"), "#d9971b", "rings"), (("#24576a", "#0b190f"), "#1fb356", "rings"),
    (("#733941", "#0e1931"), "#2f5fd0", "stripes"), (("#51343a", "#400d18"), "#b3203a", "stripes"),
    (("#2e4a6b", "#101a24"), "#35a7c9", "rings"), (("#5c3b6e", "#14101f"), "#c04ad0", "stripes"),
    (("#4a5a2a", "#10150a"), "#9acd32", "rings"), (("#6b3a1f", "#1a0f08"), "#ff7a3d", "stripes"),
]
PALETTE_OVERRIDES = {"cracked-app": 0, "fitz": 1, "last-signal": 2, "code-quest-": 3, "code-quest": 3}

def build_model(d):
    now = dt.datetime.now(dt.timezone.utc); today = now.date()
    u = d["user"]
    repos = [r for r in d["repos"] if not r["fork"] and r["name"].lower() != USER.lower()]
    for r in repos:
        r["_days"] = max(0.0, (now - parse_time(r["pushed_at"])).total_seconds() / 86400)
        r["_progress"] = min(1.0, max(0.12, 1 - r["_days"] / 90))   # freshness meter
        k = r["name"].lower()
        r["_pal"] = PALETTES[PALETTE_OVERRIDES.get(k, zlib.crc32(k.encode()) % len(PALETTES))]
    ranked = sorted(repos, key=lambda r: (-r["stargazers_count"], r["_days"]))
    for i, r in enumerate(ranked, 1): r["_ep"] = f"S1:E{i}"
    recent = sorted(repos, key=lambda r: r["_days"])
    total_bytes = {}
    for name, l in d["langs"].items():
        for k, v in l.items(): total_bytes[k] = total_bytes.get(k, 0) + v
    tb = sum(total_bytes.values()) or 1
    langs = sorted(total_bytes.items(), key=lambda kv: -kv[1])
    cur, longest = streaks([tuple(x) for x in d["days"]], today)
    return dict(user=u, repos=repos, ranked=ranked, recent=recent, langs=langs, tb=tb,
                stars=sum(r["stargazers_count"] for r in repos), cur=cur, longest=longest,
                total=d["total"], avatar=d.get("avatar"), now=now)

# ------------------------------------------------------------------- hero ----
def portrait_b64(m):
    raw = None
    # 1) A custom image dropped into custom-image/ (hero.jpg, hero.png, ...) wins.
    for ext in ("jpg", "jpeg", "png", "webp"):
        f = OUT / "custom-image" / f"hero.{ext}"
        if f.exists():
            raw = base64.b64encode(f.read_bytes()).decode(); print("hero image: custom", f.name); break
    # 2) Otherwise fall back to the live GitHub profile picture.
    if raw is None:
        raw = m["avatar"]; print("hero image: GitHub profile picture")
    cache = OUT / "assets" / "avatar-cache.jpg"
    if raw and raw == m["avatar"]: 
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_bytes(base64.b64decode(raw))
    elif not raw and cache.exists(): raw = base64.b64encode(cache.read_bytes()).decode()
    if not raw: return None
    im = Image.open(io.BytesIO(base64.b64decode(raw)))
    im = ImageOps.exif_transpose(im).convert("RGB")   # honour phone rotation tags
    tw, th = 408, 425; r = tw / th
    if im.width / im.height > r:
        nw = int(im.height * r); im = im.crop(((im.width - nw) // 2, 0, (im.width - nw) // 2 + nw, im.height))
    else:
        nh = int(im.width / r); im = im.crop((0, int((im.height - nh) * 0.25), im.width, int((im.height - nh) * 0.25) + nh))
    im = im.resize((min(im.width, tw * 2), int(min(im.width, tw * 2) / r)))
    b = io.BytesIO(); im.save(b, "JPEG", quality=84)
    return base64.b64encode(b.getvalue()).decode()

TITLE_SIZE = 66.0 * 372 / measure("anton", "MAHI AL ARAF", 66.0)  # size that reproduces the reference look

def hero_svg(m):
    W, H, tw, th = 850, 425, 408, 425
    u = m["user"]; name = (u.get("name") or u["login"]).upper()
    bio = u.get("bio") or "GitHub developer"
    top_lang = m["langs"][0][0] if m["langs"] else "-"
    b64 = portrait_b64(m)
    img = (f'<image href="data:image/jpeg;base64,{b64}" x="{W-tw}" y="0" width="{tw}" height="{th}" preserveAspectRatio="xMidYMid slice"/>' if b64 else "")
    tsize = fit("anton", name, TITLE_SIZE, 400)
    tline = measure("anton", name, tsize)
    l1 = wrap(bio, "i600", 13.5, 360)
    bio_svg = "".join(text("i600", ln, 37, 258 + 22 * i, 13.5, "#dcdcdc") for i, ln in enumerate(l1))
    nrepo = f'{len(m["repos"])} repositories'
    x2 = 135 + measure("i600", nrepo, 12) + 22
    lang_w = measure("i600", top_lang, 12)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
  <clipPath id="rc"><rect width="{W}" height="{H}" rx="18"/></clipPath>
  <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#1c100b"/><stop offset="0.46" stop-color="#1b100b"/>
    <stop offset="0.62" stop-color="#1b100b" stop-opacity="0.78"/><stop offset="0.80" stop-color="#1b100b" stop-opacity="0.12"/>
    <stop offset="1" stop-color="#1b100b" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="vig" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></linearGradient>
</defs>
<g clip-path="url(#rc)"><rect width="{W}" height="{H}" fill="#1c100b"/>{img}
  <rect width="{W}" height="{H}" fill="url(#shade)"/><rect width="{W}" height="{H}" fill="url(#vig)"/></g>
<rect x="0.5" y="0.5" width="{W-1}" height="{H-1}" rx="18" fill="none" stroke="#2b2b2b"/>
<path d="M38 51 L38 65 L50 58 Z" fill="{ACCENT}"/>
{text("i800", "NOW STREAMING", 60, 64, 11, ACCENT, ls=3.2)}
{text("anton", name, 37, 172, tsize, CREAM, stroke=CREAM, sw=2.2)}
<rect x="37.5" y="192.5" width="85" height="26" rx="5" fill="#22130c" stroke="{ACCENT}" stroke-opacity="0.75"/>
{text("i700", "Season 1", 80, 210, 11.5, "#ff8a55", anchor="middle")}
{text("i600", nrepo, 135, 210, 12, "#e8e8e8")}
{text("i600", top_lang, x2, 210, 12, "#e8e8e8")}
{star(x2 + lang_w + 14, 205.5, 5.5, "#e8e8e8")}{text("i600", str(m["stars"]), x2 + lang_w + 24, 210, 12, "#e8e8e8")}
{bio_svg}
<rect x="37" y="304" width="122" height="38" rx="9" fill="#ffffff"/>
<path d="M54 316 L54 330 L66 323 Z" fill="#111"/>{text("i700", "View profile", 74, 328, 13, "#111111")}
<rect x="171" y="304" width="124" height="38" rx="9" fill="#38312d"/>
<circle cx="192" cy="323" r="6.3" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="191.3" y="322" width="1.4" height="4.4" fill="#fff"/><circle cx="192" cy="319.8" r="0.9" fill="#fff"/>
{text("i700", "More info", 205, 328, 13, "#ffffff")}
</svg>'''

# ------------------------------------------------------------ poster rows ----
RW, RH, PW, PH, GAP, X0, Y0 = 850, 232, 187, 104, 15, 29, 60

def poster(i, x, y, r, rank=None):
    (g, c, mode) = r["_pal"]; uid = f"{i}{'r' if rank else 'c'}"; art = ""
    if mode == "rings":
        cx, cy = x + PW * 0.70, y + PH * 0.52
        art += f'<circle cx="{cx}" cy="{cy}" r="46" fill="none" stroke="{c}" stroke-width="2.6"/>'
        art += f'<circle cx="{cx}" cy="{cy}" r="25" fill="none" stroke="#fff" stroke-opacity="0.16" stroke-width="1.2"/>'
        art += "".join(f'<circle cx="{cx}" cy="{cy}" r="{k}" fill="none" stroke="#fff" stroke-opacity="0.09" stroke-width="1.2"/>' for k in (70, 94, 120))
    else:
        for off, wd, hi in [(30, 14, 0), (62, 14, 0), (96, 22, 1), (140, 14, 0), (168, 24, 1), (214, 14, 0)]:
            art += (f'<line x1="{x+off-60}" y1="{y+PH+20}" x2="{x+off+60}" y2="{y-20}" stroke="{c if hi else "#fff"}" '
                    f'stroke-opacity="{0.9 if hi else 0.12}" stroke-width="{wd}"/>')
    title = display_title(r["name"]); tsz = fit("anton", title, 17.5, PW - 22, 0.2)
    out = f'''
  <linearGradient id="g{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{g[0]}"/><stop offset="0.75" stop-color="{g[1]}"/></linearGradient>
  <clipPath id="k{uid}"><rect x="{x}" y="{y}" width="{PW}" height="{PH}" rx="9"/></clipPath>
  <g clip-path="url(#k{uid})"><rect x="{x}" y="{y}" width="{PW}" height="{PH}" fill="url(#g{uid})"/>{art}
  <rect x="{x}" y="{y+PH*0.5}" width="{PW}" height="{PH*0.5}" fill="#000" fill-opacity="0.18"/></g>
  <rect x="{x+0.5}" y="{y+0.5}" width="{PW-1}" height="{PH-1}" rx="9" fill="none" stroke="#fff" stroke-opacity="0.08"/>
  {text("anton", title, x + 11, y + PH - 12, tsz, WHITE, ls=0.2, stroke="#000", sw=2.4, stroke_first=True)}'''
    if rank:
        out += "\n  " + text("anton", f"{rank:02d}", x + PW - 9, y + 33, 31, WHITE, stroke="#10161f", sw=2.6, stroke_first=True, anchor="end")
    return out

def blurb(r):
    s = (r.get("description") or "No description yet").strip()
    while measure("i600", s + "...", 9.5) > PW and len(s) > 4: s = s[:-1]
    return s if s == (r.get("description") or "No description yet").strip() else s.rstrip() + "..."

HEAD_H = 60   # height of the "Continue building" / "Top on GitHub" header strip

def cut_points(n):
    """x positions where the card is cut into one tile per poster (n tiles)."""
    return [0] + [X0 + i * (PW + GAP) - 7 for i in range(1, n)] + [RW]

def wrap_svg(w, h, tx, ty, inner):
    """A slice of the full card: viewBox starts at (tx, ty) of the card, so slices line up seamlessly."""
    frame = f'<rect x="0.5" y="0.5" width="{RW-1}" height="{RH-1}" rx="14" fill="#0a0807" stroke="#26221f"/>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<g transform="translate({-tx},{-ty})">{frame}{inner}</g></svg>')

def header_svg(title, sub):
    hw = measure("i900", title, 18, -0.2)
    inner = text("i900", title, 29, 38, 18, WHITE, ls=-0.2) + text("i600", sub, 29 + hw + 6, 38, 11, "#9b9b9b")
    return wrap_svg(RW, HEAD_H, 0, 0, inner)

def poster_block(i, r, ranked):
    x = X0 + i * (PW + GAP); body = poster(i, x, Y0, r, rank=(i + 1) if ranked else None)
    if ranked:
        lang = r.get("language") or "-"
        body += "\n  " + star(x + 5, Y0 + PH + 20.5, 5.2, WHITE) + text("i800", str(r["stargazers_count"]), x + 15, Y0 + PH + 24, 11, WHITE)
        body += text("i600", f"·  {lang}", x + 15 + measure("i800", str(r["stargazers_count"]), 11) + 5, Y0 + PH + 24, 10.5, "#9b9b9b")
        body += "\n  " + text("i600", blurb(r), x, Y0 + PH + 40, 9.5, "#8c8c8c")
    else:
        body += f'\n  <rect x="{x}" y="{Y0+PH+9}" width="{PW}" height="3.5" rx="1.75" fill="#2a1c15"/>'
        body += f'<rect x="{x}" y="{Y0+PH+9}" width="{PW*r["_progress"]:.1f}" height="3.5" rx="1.75" fill="{ACCENT}"/>\n  '
        body += text("i800", r["_ep"], x, Y0 + PH + 28, 10.5, WHITE)
        body += text("i600", "·  " + ago(r["_days"]), x + measure("i800", r["_ep"], 10.5) + 5, Y0 + PH + 28, 10.5, "#9b9b9b")
        body += "\n  " + text("i600", blurb(r), x, Y0 + PH + 42, 9.5, "#8c8c8c")
    return body

def write_row(prefix, title, sub, repos):
    """Writes <prefix>-header.svg and <prefix>-1..n.svg. Returns [(file, repo, width_px)] for the README."""
    ranked = prefix == "top"; repos = repos[:4]; cuts = cut_points(len(repos)); a = OUT / "assets"
    for old in a.glob(f"{prefix}-*.svg"): old.unlink()          # drop stale tiles if you now have fewer repos
    (a / f"{prefix}-header.svg").write_text(header_svg(title, sub))
    tiles = []
    for i, r in enumerate(repos):
        w = cuts[i + 1] - cuts[i]
        (a / f"{prefix}-{i+1}.svg").write_text(wrap_svg(w, RH - HEAD_H, cuts[i], HEAD_H, poster_block(i, r, ranked)))
        tiles.append((f"{prefix}-{i+1}.svg", r, w))
    return tiles

# ----------------------------------------------------------------- README ----
SKILL = {"C": "c", "C++": "cpp", "C#": "cs", "Kotlin": "kotlin", "Python": "py", "HTML": "html", "CSS": "css",
         "JavaScript": "js", "TypeScript": "ts", "Java": "java", "Dart": "dart", "Go": "go", "Rust": "rust",
         "Swift": "swift", "PHP": "php", "Ruby": "ruby", "Shell": "bash", "Lua": "lua", "Jupyter Notebook": "py",
         "Dockerfile": "docker", "SCSS": "sass", "Vue": "vue", "Svelte": "svelte"}

def row_html(tiles, header, alt):
    """Header strip + one clickable image per project. Percent widths keep the row responsive."""
    raw = f"https://raw.githubusercontent.com/{USER}/{USER}/main/assets"
    stamp = STAMP[0]
    out = [f'<img src="{raw}/{header}?v={stamp}" alt="{alt}" width="100%" align="top"/><br>']
    for f, r, w in tiles:
        pct = math.floor(w / RW * 10000) / 100
        out.append(f'<a href="{r["html_url"]}"><img src="{raw}/{f}?v={stamp}" alt="{md(r["name"])}" width="{pct}%" align="top"/></a>')
    return out[0] + "\n" + "".join(out[1:])

STAMP = [""]

def md(s): return (s or "").replace("|", "\\|").replace("\n", " ").strip()

def readme(m, stamp, tile_rows):
    u, L = m["user"], USER
    raw = f"https://raw.githubusercontent.com/{L}/{L}/main/assets"
    rows = "\n".join(
        f"| {r['_ep']} | **[{r['name']}]({r['html_url']})** | {md(r.get('description')) or '-'} | {r['stargazers_count']} |"
        for r in m["ranked"])
    icons, seen = [], set()
    for lang, _ in m["langs"]:
        i = SKILL.get(lang)
        if i and i not in seen: seen.add(i); icons.append(i)
    icon_html = (f'<p align="center">\n  <img src="https://skillicons.dev/icons?i={",".join(icons)}&perline={max(len(icons),1)}" alt="Tech stack"/>\n</p>'
                 if icons else "")
    top = " · ".join(f"**{k}** {round(v*100/m['tb'])}%" for k, v in m["langs"][:4] if round(v * 100 / m["tb"]) >= 1)
    return f'''<div align="center">

<a href="{u['html_url']}"><img src="{raw}/hero-banner.svg?v={stamp}" alt="{md(u.get('name') or L)} - Now Streaming" width="100%" align="top"/></a>

**▶ [GitHub]({u['html_url']})**

{row_html(tile_rows['continue'], 'continue-header.svg', 'Continue building')}

{row_html(tile_rows['top'], 'top-header.svg', 'Top on GitHub')}

</div>

## Episodes

| Episode | Title | Logline | Stars |
| :--- | :--- | :--- | :---: |
{rows}

## Cast

{icon_html}

## Ratings

| Contributions (last year) | Current streak | Longest streak | Stars | Repositories |
| :---: | :---: | :---: | :---: | :---: |
| **{m['total']}** | **{m['cur']} {'day' if m['cur']==1 else 'days'}** | **{m['longest']} {'day' if m['longest']==1 else 'days'}** | **{m['stars']}** | **{len(m['repos'])}** |

<sub>Top languages</sub><br>
{top}

---

<sub>Now Streaming · new episodes as you push</sub>
'''

# ------------------------------------------------------------------- main ----
def main():
    if "--fixture" in sys.argv:
        d = json.load(open(sys.argv[sys.argv.index("--fixture") + 1]))
    else:
        d = fetch_live()
    if "--dump" in sys.argv: json.dump(d, open(sys.argv[sys.argv.index("--dump") + 1], "w"))
    m = build_model(d)
    (OUT / "assets").mkdir(parents=True, exist_ok=True)
    (OUT / "assets" / "hero-banner.svg").write_text(hero_svg(m))
    top = sorted(m["repos"], key=lambda r: (-r["stargazers_count"], r["_days"]))
    for legacy in ("continue-building.svg", "top-on-github.svg"):   # single-image versions from before links existed
        (OUT / "assets" / legacy).unlink(missing_ok=True)
    rows = {"continue": write_row("continue", "Continue building", "most recently updated", m["recent"]),
            "top": write_row("top", "Top on GitHub", "ranked by stars", top)}
    STAMP[0] = m["now"].strftime("%Y%m%d%H%M")
    (OUT / "README.md").write_text(readme(m, STAMP[0], rows))
    print("generated:", len(m["repos"]), "repos,", m["total"], "contributions")

if __name__ == "__main__":
    main()
