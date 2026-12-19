// WAKE THIEF palette: one dawn style for sky, sea, aircraft and instruments.
// Deep indigo night, stolen-gust gold, sea-glass teal. Every screen draws from
// these swatches so cover, chase view, map and codex read as one game.

export const INK = '#0a0e2a';        // deepest indigo, panels and night sky
export const INDIGO = '#1b2350';     // upper sky
export const INDIGO_SOFT = '#2c3570';
export const VIOLET = '#4a3f78';     // storm shadow
export const GOLD = '#ffd166';       // gust gold, rings, title
export const GOLD_DEEP = '#f4a259';  // sunset edge
export const EMBER = '#ef6f6c';      // storm warning, hull damage
export const TEAL = '#2ec4b6';       // sea glass, safe instruments
export const TEAL_DEEP = '#12736e';
export const SEA = '#123a5e';
export const SEA_LIGHT = '#1d5f7a';
export const FOAM = '#cfe8e4';
export const PAPER = '#f6ead2';      // warm instrument cream
export const CLOUD = '#e8e4f5';
export const CLOUD_SHADE = '#9a92c4';
export const ROCK = '#3a3f63';
export const ROCK_LIT = '#5b6191';
export const LEAF = '#2a9d7a';
export const LEAF_DARK = '#17604e';

export const FONT_DISPLAY = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Mono", Consolas, monospace';

// Per-island dawn tints: the same indigo/gold/teal family, shifted by island so
// 12 sky-islands feel distinct without breaking the one-style rule. hueShift is
// applied to sky and sea gradients in render.js; accent paints island trim.
export const ISLAND_TINTS = [
  { skyTop: '#141a45', skyMid: '#3b3f7d', horizon: '#f4a259', sea: '#123a5e', accent: '#ffd166' },
  { skyTop: '#10163e', skyMid: '#2c4a7d', horizon: '#ffb37a', sea: '#0f4258', accent: '#2ec4b6' },
  { skyTop: '#1a1440', skyMid: '#4a3f78', horizon: '#ff9e7a', sea: '#16355e', accent: '#ffd166' },
  { skyTop: '#0d1b3e', skyMid: '#1d5f7a', horizon: '#ffd166', sea: '#0e4a5a', accent: '#f4a259' },
  { skyTop: '#161038', skyMid: '#43306e', horizon: '#f28b82', sea: '#1a2f5e', accent: '#2ec4b6' },
  { skyTop: '#0a1436', skyMid: '#27406e', horizon: '#ffc98a', sea: '#0d3d52', accent: '#ffd166' },
  { skyTop: '#1c1238', skyMid: '#503a6e', horizon: '#ff8f6b', sea: '#142c56', accent: '#ef6f6c' },
  { skyTop: '#0e1e42', skyMid: '#20506e', horizon: '#ffe29a', sea: '#0f5060', accent: '#2ec4b6' },
  { skyTop: '#150f3c', skyMid: '#3a2f6e', horizon: '#ffa07a', sea: '#10294e', accent: '#ffd166' },
  { skyTop: '#0b1838', skyMid: '#2a4472', horizon: '#ffd9a0', sea: '#0c4256', accent: '#f4a259' },
  { skyTop: '#1a0f34', skyMid: '#46286a', horizon: '#ff7a6b', sea: '#180f44', accent: '#ef6f6c' },
  { skyTop: '#080e2e', skyMid: '#1b2350', horizon: '#ffd166', sea: '#0a2c4a', accent: '#ffd166' },
];

export function tintForIsland(islandIndex) {
  return ISLAND_TINTS[((islandIndex % ISLAND_TINTS.length) + ISLAND_TINTS.length) % ISLAND_TINTS.length];
}

// Vertical gradient helper used by sky, sea and panel fills.
export function vGradient(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

export function withAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smoothstep(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
