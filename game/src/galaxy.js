// Procedural 5-sector galaxy generator: places 27 named sites (including 3 hidden
// triangulatable vaults), ion slipstreams, layered sector nebulae, cratered asteroids, and stars.

import { GALAXY_RADIUS, SECTORS } from './config.js';
import { BIOME_ARCHETYPES, SITE_BLUEPRINTS, getAnomalyById, getRelicById } from './catalog.js';
import { buildSlipstreams } from './currents.js';
import { createRng, hypot, randRange } from './random.js';

export function sectorForDistance(dist) {
  for (let i = SECTORS.length - 1; i >= 0; i -= 1) if (dist >= SECTORS[i].minRadius) return SECTORS[i];
  return SECTORS[0];
}

export function buildGalaxy(seed = 1) {
  const rng = createRng(seed * 7919 + 42), angleOffset = (seed - 1) * 0.618;
  const sites = SITE_BLUEPRINTS.map((bp, idx) => {
    const angle = bp.angle + (bp.dist === 0 ? 0 : randRange(rng, -0.09, 0.09) + angleOffset);
    const dist = Math.max(0, bp.dist + (bp.dist === 0 ? 0 : randRange(rng, -42, 42)));
    const arch = BIOME_ARCHETYPES[bp.biome];
    return {
      index: idx, id: bp.id, name: bp.name, sector: bp.sector, biome: bp.biome, biomeLabel: arch.label, lore: bp.lore,
      x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, dist, radius: bp.radius, gravity: bp.gravity,
      gravityRadius: bp.radius + 310 + bp.gravity * 0.24, periapsisRadius: bp.radius + (bp.rings ? 124 : 94),
      hazardRadius: bp.biome === 'binary_ember' || bp.biome === 'abyssal_core' ? bp.radius + 46 : bp.radius + 14,
      rings: bp.rings, ringTilt: randRange(rng, -0.42, 0.42), landable: arch.landable, dockable: arch.dockable, hidden: Boolean(bp.hidden),
      anomaly: getAnomalyById(bp.anomaly), relic: getRelicById(bp.relic), seed: Math.floor(rng() * 100000) + idx * 131,
      scanned: bp.biome === 'waystation', surveyedSurface: false, extractedNodeIds: new Set(), slingshotCount: 0, slingshotCooldown: 0,
      discovered: !bp.hidden && bp.dist <= 960, pingGlow: 0, orbitPhase: randRange(rng, 0, Math.PI * 2),
      hasMoon: bp.radius >= 50 && bp.biome !== 'waystation' && bp.biome !== 'abyssal_core', moonDist: bp.radius + 46, moonSpeed: randRange(rng, 0.22, 0.48),
    };
  });

  const streams = buildSlipstreams(sites);
  const nebulae = [];
  for (let i = 0; i < 64; i += 1) {
    const sec = SECTORS[Math.min(SECTORS.length - 1, Math.floor((i / 64) * SECTORS.length))];
    const r = randRange(rng, sec.minRadius + 60, sec.maxRadius), a = randRange(rng, 0, Math.PI * 2);
    nebulae.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, radius: randRange(rng, 320, 720), color: sec.tint, accent: sec.accent, alpha: randRange(rng, 0.22, 0.42) });
  }

  const asteroids = [];
  for (let i = 0; i < 115; i += 1) {
    const dist = randRange(rng, 680, GALAXY_RADIUS - 140), angle = randRange(rng, 0, Math.PI * 2);
    const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist;
    if (sites.some((s) => hypot(x - s.x, y - s.y) < s.periapsisRadius + 75)) continue;
    const radius = randRange(rng, 11, 27), verts = [], count = 8 + Math.floor(rng() * 4);
    for (let v = 0; v < count; v += 1) { const va = (v / count) * Math.PI * 2, vr = radius * randRange(rng, 0.72, 1.14); verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr }); }
    asteroids.push({ x, y, vx: randRange(rng, -15, 15), vy: randRange(rng, -15, 15), angle: randRange(rng, 0, Math.PI * 2), spin: randRange(rng, -0.65, 0.65), radius, rich: rng() > 0.7, craterX: randRange(rng, -radius * 0.28, radius * 0.22), craterY: randRange(rng, -radius * 0.26, radius * 0.22), craterR: radius * randRange(rng, 0.22, 0.34), verts });
  }

  const stars = [];
  for (let i = 0; i < 460; i += 1) {
    const l = i < 260 ? 0 : i < 390 ? 1 : 2;
    stars.push({ x: randRange(rng, 0, 2400), y: randRange(rng, 0, 1600), size: l === 0 ? randRange(rng, 0.7, 1.3) : l === 1 ? randRange(rng, 1.2, 2) : randRange(rng, 1.9, 3), layer: l, twinkle: randRange(rng, 0, Math.PI * 2), hue: rng() < 0.24 ? '#ffd9a0' : rng() < 0.46 ? '#9dd8ff' : '#f4ecd8' });
  }
  return { sites, streams, nebulae, asteroids, stars };
}
