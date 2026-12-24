// Terrain height, biomes, and seeded decoration for the archipelago.
import { ISLANDS, LANDMARKS, WORLD } from "./config.js";

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function heightAt(x, y) {
  let h = -0.55;
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.rx, dy = (y - isl.y) / isl.ry;
    const d = dx * dx + dy * dy;
    if (d < 1.6) h = Math.max(h, (1 - d) * isl.peak - 0.12);
  }
  // Gentle deterministic relief so coasts and hills are not perfect ellipses.
  h += 0.055 * Math.sin(x * 0.011 + y * 0.004) + 0.045 * Math.cos(y * 0.013 - x * 0.003);
  return h;
}
export const isLand = (x, y) => heightAt(x, y) > 0.02;
export const isShore = (x, y) => { const h = heightAt(x, y); return h > -0.06 && h <= 0.1; };

export function biomeAt(x, y) {
  const h = heightAt(x, y);
  if (h <= -0.28) return "deep";
  if (h <= 0.02) return "sea";
  if (h <= 0.1) return "sand";
  if (h > 1.02) return "peak";
  if (h > 0.8) return "rock";
  const n = Math.sin(x * 0.0038 + Math.sin(y * 0.0026) * 2.1) * Math.cos(y * 0.0031 + Math.sin(x * 0.0022) * 1.7);
  if (n > 0.38) return "forest";
  if (n < -0.42) return "meadow";
  return "grass";
}

const BIOME_COLORS = {
  deep: [23, 90, 125], sea: [46, 127, 163], sand: [236, 210, 154],
  grass: [105, 169, 92], meadow: [141, 190, 96], forest: [61, 122, 74],
  rock: [138, 127, 114], peak: [232, 226, 214],
};

// Pre-render the whole archipelago once; the frame loop only blits a crop.
export function buildTerrainCanvas() {
  const scale = 0.5;
  const c = document.createElement("canvas");
  c.width = WORLD.w * scale; c.height = WORLD.h * scale;
  const g = c.getContext("2d");
  const img = g.createImageData(c.width, c.height);
  for (let py = 0; py < c.height; py++) {
    for (let px = 0; px < c.width; px++) {
      const x = px / scale, y = py / scale;
      const h = heightAt(x, y);
      const col = BIOME_COLORS[biomeAt(x, y)];
      const shade = 0.9 + Math.min(0.28, Math.max(-0.12, h * 0.22))
        + 0.012 * Math.sin(x * 0.09 + y * 0.05);
      const i = (py * c.width + px) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return { canvas: c, scale };
}

export function scatterProps(seed = 7) {
  const rnd = seededRandom(seed);
  const props = [];
  let guard = 0;
  while (props.length < 1150 && guard++ < 30000) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    const b = biomeAt(x, y);
    if (b === "sea" || b === "deep") continue;
    if (LANDMARKS.some((l) => Math.hypot(l.x - x, l.y - y) < 95)) continue;
    let kind = "tuft";
    if (b === "forest") kind = rnd() < 0.85 ? "pine" : "rock";
    else if (b === "sand") kind = rnd() < 0.4 ? "palm" : "shell";
    else if (b === "rock" || b === "peak") kind = rnd() < 0.45 ? "rock" : "tuft";
    else kind = rnd() < 0.34 ? "tree" : rnd() < 0.55 ? "flower" : "tuft";
    props.push({ kind, x, y, s: 0.75 + rnd() * 0.7, hue: rnd(), sway: rnd() * 6.28 });
  }
  // Houses cluster at the harbor and the meadow village.
  const houseSpots = [
    [690, 1330], [820, 1360], [640, 1470], [880, 1490], [730, 1560],
    [1830, 1100], [1970, 1120], [1860, 1260], [1990, 1270], [1210, 470], [1300, 400],
  ];
  for (const [x, y] of houseSpots) props.push({ kind: "house", x, y, s: 1, hue: rnd(), sway: 0 });
  props.sort((a, b) => a.y - b.y);
  return props;
}

export function scatterEmbers(seed = 21) {
  const rnd = seededRandom(seed);
  const out = [];
  let guard = 0;
  while (out.length < 90 && guard++ < 8000) {
    const x = 80 + rnd() * (WORLD.w - 160), y = 80 + rnd() * (WORLD.h - 160);
    if (!isLand(x, y)) continue;
    out.push({ x, y, taken: false, bob: rnd() * 6.28 });
  }
  return out;
}
