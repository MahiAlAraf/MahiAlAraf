// Colours for the two modes. Change these to re-colour every card.
// levels[0] = empty square ... levels[4] = brightest square.
export const THEMES = {
  light: {
    name: "light",
    card: "#FBF3EC",
    border: "#EAD3CC",
    text: "#1E0B0C",
    text2: "#7A5E5A",
    levels: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"],
  },
  dark: {
    name: "dark",
    card: "#140A0B",
    border: "#2E1A1C",
    text: "#FBF3EC",
    text2: "#A98F8B",
    levels: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"],
  },
};

function hexToRgb(h) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function rgbToHex(rgb) {
  return "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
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
