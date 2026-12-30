// Builds the light and dark colour sets from profile/colors.json.
// levels[0] = empty square ... levels[4] = brightest square.

const HEX = /^#[0-9a-fA-F]{6}$/;

function hexToRgb(h) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function rgbToHex(rgb) {
  return "#" + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}
// mix(a, b, t): t = 0 gives colour a, t = 1 gives colour b.
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
}

function check(name, value) {
  if (!HEX.test(value)) throw new Error(`profile/colors.json: "${name}" must look like #E1141A (got "${value}")`);
  return value;
}

// A value in colors.json is either "auto" (work it out from the accent) or a hex colour.
function pick(value, auto, name) {
  return !value || value === "auto" ? auto : check(name, value);
}

export function buildThemes(colors) {
  const accent = check("accent", colors.accent ?? "#E1141A");
  const d = colors.dark ?? {}, l = colors.light ?? {};

  const darkCard = pick(d.card, mix("#0A0A0A", accent, 0.07), "dark.card");
  const dark = {
    name: "dark",
    card: darkCard,
    border: pick(d.border, mix(darkCard, accent, 0.12), "dark.border"),
    text: pick(d.text, mix("#FFFFFF", accent, 0.04), "dark.text"),
    text2: pick(d.textMuted, mix("#9A9A9A", accent, 0.14), "dark.textMuted"),
    levels: [
      mix(darkCard, accent, 0.09),
      mix(darkCard, accent, 0.38),
      mix(darkCard, accent, 0.66),
      accent,
      mix(accent, "#FFFFFF", 0.4),
    ],
  };

  const lightCard = pick(l.card, mix("#FFFFFF", accent, 0.05), "light.card");
  const light = {
    name: "light",
    card: lightCard,
    border: pick(l.border, mix(lightCard, accent, 0.12), "light.border"),
    text: pick(l.text, mix("#111111", accent, 0.08), "light.text"),
    text2: pick(l.textMuted, mix("#6E6E6E", accent, 0.16), "light.textMuted"),
    levels: [
      mix(lightCard, accent, 0.07),
      mix(lightCard, accent, 0.25),
      mix(lightCard, accent, 0.55),
      accent,
      mix(accent, "#000000", 0.38),
    ],
  };
  return { light, dark };
}

// n shades spread evenly across the five levels (used for the face).
export function shades(theme, n) {
  const stops = theme.levels.map(hexToRgb);
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (stops.length - 1);
    const lo = Math.floor(t), hi = Math.min(stops.length - 1, lo + 1), f = t - lo;
    out.push(rgbToHex(stops[lo].map((v, k) => v + (stops[hi][k] - v) * f)));
  }
  return out;
}
