// Deterministic Mulberry32 PRNG and seeded spatial/noise helpers.

export function createRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randRange = (rng, min, max) => min + (max - min) * rng();
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const hypot = (dx, dy) => Math.sqrt(dx * dx + dy * dy);
export function angleDiff(from, to) { let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI; return d < -Math.PI ? d + Math.PI * 2 : d; }

export function hash2D(x, y, seed = 1337) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise2D(x, y, seed = 1337) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2D(xi, yi, seed), hash2D(xi + 1, yi, seed), u), lerp(hash2D(xi, yi + 1, seed), hash2D(xi + 1, yi + 1, seed), u), v);
}

export function fbm2D(x, y, seed = 1337, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i += 1) { sum += valueNoise2D(x * freq, y * freq, seed + i * 97) * amp; norm += amp; amp *= 0.5; freq *= 2.02; }
  return sum / norm;
}
