// Procedural 5-sector galaxy generator: places the 24 named sites, nebula clouds,
// starfield layers, asteroid shoals, and navigational corridors from a seed.

import { GALAXY_RADIUS, SECTORS } from './config.js';
import { BIOME_ARCHETYPES, SITE_BLUEPRINTS, getAnomalyById, getRelicById } from './catalog.js';
import { createRng, hypot, randRange } from './random.js';

export function sectorForDistance(dist) {
  for (let i = SECTORS.length - 1; i >= 0; i -= 1) {
    if (dist >= SECTORS[i].minRadius) return SECTORS[i];
  }
  return SECTORS[0];
}

export function buildGalaxy(seed = 1) {
  const rng = createRng(seed * 7919 + 42);
  const angleOffset = (seed - 1) * 0.618;

  const sites = SITE_BLUEPRINTS.map((bp, idx) => {
    const jitterAngle = bp.dist === 0 ? 0 : randRange(rng, -0.14, 0.14) + angleOffset;
    const jitterDist = bp.dist === 0 ? 0 : randRange(rng, -55, 55);
    const angle = bp.angle + jitterAngle;
    const dist = Math.max(0, bp.dist + jitterDist);
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;
    const arch = BIOME_ARCHETYPES[bp.biome];
    const periapsisRadius = bp.radius + (bp.rings ? 128 : 96);
    const gravityRadius = bp.radius + 310 + bp.gravity * 0.24;
    const hazardRadius = bp.biome === 'binary_ember' || bp.biome === 'abyssal_core'
      ? bp.radius + 42
      : bp.radius + 14;

    return {
      index: idx,
      id: bp.id,
      name: bp.name,
      sector: bp.sector,
      biome: bp.biome,
      biomeLabel: arch.label,
      lore: bp.lore,
      x,
      y,
      dist,
      radius: bp.radius,
      gravity: bp.gravity,
      gravityRadius,
      periapsisRadius,
      hazardRadius,
      rings: bp.rings,
      ringTilt: randRange(rng, -0.45, 0.45),
      landable: arch.landable,
      dockable: arch.dockable,
      anomaly: getAnomalyById(bp.anomaly),
      relic: getRelicById(bp.relic),
      seed: Math.floor(rng() * 100000) + idx * 131,
      scanned: bp.biome === 'waystation',
      surveyedSurface: false,
      slingshotCount: 0,
      slingshotCooldown: 0,
      discovered: bp.dist <= 960,
      pingGlow: 0,
      orbitPhase: randRange(rng, 0, Math.PI * 2),
      hasMoon: bp.radius >= 50 && bp.biome !== 'waystation' && bp.biome !== 'abyssal_core',
      moonDist: bp.radius + 46,
      moonSpeed: randRange(rng, 0.22, 0.48),
    };
  });

  // Nebula clouds anchored to each sector for spatial landmarks and parallax depth.
  const nebulae = [];
  for (let i = 0; i < 42; i += 1) {
    const sectorIdx = Math.min(SECTORS.length - 1, Math.floor((i / 42) * SECTORS.length));
    const sec = SECTORS[sectorIdx];
    const r = randRange(rng, sec.minRadius + 80, sec.maxRadius);
    const a = randRange(rng, 0, Math.PI * 2);
    nebulae.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: randRange(rng, 260, 620),
      color: sec.tint,
      accent: sec.accent,
      alpha: randRange(rng, 0.14, 0.28),
    });
  }

  // Drifting asteroid shoals placed safely outside planet surfaces and waystations.
  const asteroids = [];
  for (let i = 0; i < 110; i += 1) {
    const dist = randRange(rng, 680, GALAXY_RADIUS - 140);
    const angle = randRange(rng, 0, Math.PI * 2);
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;
    let clear = true;
    for (const s of sites) {
      if (hypot(x - s.x, y - s.y) < s.periapsisRadius + 70) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    const radius = randRange(rng, 10, 26);
    const verts = [];
    const count = 7 + Math.floor(rng() * 4);
    for (let v = 0; v < count; v += 1) {
      const va = (v / count) * Math.PI * 2;
      const vr = radius * randRange(rng, 0.72, 1.15);
      verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
    }
    asteroids.push({
      x,
      y,
      vx: randRange(rng, -16, 16),
      vy: randRange(rng, -16, 16),
      angle: randRange(rng, 0, Math.PI * 2),
      spin: randRange(rng, -0.7, 0.7),
      radius,
      rich: rng() > 0.72,
      verts,
    });
  }

  // Deep parallax starfield tiles (screen-wrapped in world space).
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    const layer = i < 240 ? 0 : i < 360 ? 1 : 2;
    stars.push({
      x: randRange(rng, 0, 2400),
      y: randRange(rng, 0, 1600),
      size: layer === 0 ? randRange(rng, 0.7, 1.3) : layer === 1 ? randRange(rng, 1.2, 2.0) : randRange(rng, 1.8, 2.8),
      layer,
      twinkle: randRange(rng, 0, Math.PI * 2),
      hue: rng() < 0.22 ? '#ffd9a0' : rng() < 0.42 ? '#a8dcff' : '#f2ead8',
    });
  }

  return { sites, nebulae, asteroids, stars };
}
