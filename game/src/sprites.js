// Procedural planet biome textures (cached offscreen canvases), tilted rings,
// orbital waystations, the ISV Meridian-IV survey ship, and the Aegis surface rover.

import { BIOME_ARCHETYPES } from './catalog.js';
import { createRng, fbm2D, randRange } from './random.js';

const planetSpriteCache = new Map();

export function getPlanetSprite(site) {
  if (planetSpriteCache.has(site.id)) return planetSpriteCache.get(site.id);

  const pad = 28;
  const size = Math.ceil((site.radius + pad) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = site.radius;
  const arch = BIOME_ARCHETYPES[site.biome] || BIOME_ARCHETYPES.terran;

  // Outer atmospheric scattering halo.
  const halo = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.72, cx, cy, r + pad * 0.85);
  halo.addColorStop(0, arch.atmoColor);
  halo.addColorStop(0.65, arch.atmoColor.replace(/[\d.]+\)$/, '0.09)'));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r + pad * 0.85, 0, Math.PI * 2);
  ctx.fill();

  if (site.biome === 'waystation') {
    drawWaystationSprite(ctx, cx, cy, r);
    planetSpriteCache.set(site.id, canvas);
    return canvas;
  }

  if (site.biome === 'abyssal_core') {
    drawSingularitySprite(ctx, cx, cy, r);
    planetSpriteCache.set(site.id, canvas);
    return canvas;
  }

  // Pixel-shaded planetary sphere with biome-specific surface relief & directional sun lighting.
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.58;
  const ly = -0.46;
  const lz = 0.67;

  const baseRgb = hexToRgb(arch.baseColor);
  const detailRgb = hexToRgb(arch.detailColor);
  const seed = site.seed;

  for (let py = Math.max(0, Math.floor(cy - r - 1)); py <= Math.min(size - 1, Math.ceil(cy + r + 1)); py += 1) {
    for (let px = Math.max(0, Math.floor(cx - r - 1)); px <= Math.min(size - 1, Math.ceil(cx + r + 1)); px += 1) {
      const dx = (px - cx) / r;
      const dy = (py - cy) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;

      const dz = Math.sqrt(1 - d2);
      const ndotl = Math.max(0, dx * lx + dy * ly + dz * lz);
      const rim = Math.pow(1 - dz, 2.3);
      const shade = site.biome === 'binary_ember' ? 0.92 + 0.25 * ndotl : 0.16 + 0.88 * Math.pow(ndotl, 0.85);

      let cr = baseRgb[0];
      let cg = baseRgb[1];
      let cb = baseRgb[2];

      if (site.biome === 'saffron_giant' || site.biome === 'cobalt_giant') {
        const swirl = fbm2D(dx * 2.4 + 3, dy * 6.5 + 3, seed, 4);
        const band = 0.5 + 0.5 * Math.sin(dy * 13.5 + swirl * 3.8);
        const mix = band * 0.78 + swirl * 0.22;
        cr = baseRgb[0] + (detailRgb[0] - baseRgb[0]) * mix;
        cg = baseRgb[1] + (detailRgb[1] - baseRgb[1]) * mix;
        cb = baseRgb[2] + (detailRgb[2] - baseRgb[2]) * mix;
      } else if (site.biome === 'obsidian_forge') {
        const n = fbm2D(dx * 3.6 + 5, dy * 3.6 + 5, seed, 4);
        const crack = Math.abs(n - 0.5);
        if (crack < 0.055) {
          const glow = 1 - crack / 0.055;
          cr = detailRgb[0] + 40 * glow;
          cg = detailRgb[1] + 95 * glow;
          cb = detailRgb[2] + 25 * glow;
          // Molten veins self-illuminate on the night side.
          const idx = (py * size + px) * 4;
          data[idx] = Math.min(255, cr);
          data[idx + 1] = Math.min(255, cg);
          data[idx + 2] = Math.min(255, cb);
          data[idx + 3] = 255;
          continue;
        }
        const rock = 0.65 + n * 0.5;
        cr *= rock;
        cg *= rock;
        cb *= rock;
      } else if (site.biome === 'cryo_moon') {
        const n = fbm2D(dx * 3.4 + 2, dy * 3.4 + 2, seed, 4);
        const fissure = Math.abs(fbm2D(dx * 5.2 + 9, dy * 5.2 + 9, seed + 41, 3) - 0.5);
        const mix = n > 0.48 ? 0.68 : 0.25;
        cr = baseRgb[0] + (detailRgb[0] - baseRgb[0]) * mix;
        cg = baseRgb[1] + (detailRgb[1] - baseRgb[1]) * mix;
        cb = baseRgb[2] + (detailRgb[2] - baseRgb[2]) * mix;
        if (fissure < 0.038) {
          cr = 44;
          cg = 186;
          cb = 214;
        }
      } else if (site.biome === 'biolum_mire') {
        const n = fbm2D(dx * 4.1 + 7, dy * 4.1 + 7, seed, 4);
        if (n > 0.61) {
          const glow = (n - 0.61) / 0.39;
          const idx = (py * size + px) * 4;
          data[idx] = Math.min(255, baseRgb[0] * shade + detailRgb[0] * (0.45 + glow * 0.65));
          data[idx + 1] = Math.min(255, baseRgb[1] * shade + detailRgb[1] * (0.45 + glow * 0.65));
          data[idx + 2] = Math.min(255, baseRgb[2] * shade + detailRgb[2] * (0.5 + glow * 0.6));
          data[idx + 3] = 255;
          continue;
        }
      } else if (site.biome === 'binary_ember') {
        const gran = fbm2D(dx * 5.5 + 1, dy * 5.5 + 1, seed, 3);
        cr = baseRgb[0] * (0.85 + gran * 0.22);
        cg = detailRgb[1] + (baseRgb[1] - detailRgb[1]) * gran;
        cb = detailRgb[2] + (baseRgb[2] - detailRgb[2]) * gran * 0.8;
      } else {
        const elev = fbm2D(dx * 2.8 + 4, dy * 2.8 + 4, seed, 4);
        const land = elev > 0.51;
        const mix = land ? 0.82 : 0.14;
        cr = baseRgb[0] + (detailRgb[0] - baseRgb[0]) * mix;
        cg = baseRgb[1] + (detailRgb[1] - baseRgb[1]) * mix;
        cb = baseRgb[2] + (detailRgb[2] - baseRgb[2]) * mix;
        // Polar snow caps on terran & verdant worlds.
        if ((site.biome === 'terran' || site.biome === 'verdant_canopy') && Math.abs(dy) > 0.78) {
          cr = 232;
          cg = 240;
          cb = 248;
        }
        // Subtle cloud wisps.
        if (site.biome === 'terran' || site.biome === 'verdant_canopy') {
          const cloud = fbm2D(dx * 3.8 + 14, dy * 5.2 + 14, seed + 88, 3);
          if (cloud > 0.63) {
            const cw = Math.min(0.68, (cloud - 0.63) * 2.5);
            cr = cr * (1 - cw) + 245 * cw;
            cg = cg * (1 - cw) + 248 * cw;
            cb = cb * (1 - cw) + 252 * cw;
          }
        }
      }

      const idx = (py * size + px) * 4;
      const rimBoost = rim * (0.28 + 0.55 * ndotl);
      data[idx] = Math.min(255, cr * shade + detailRgb[0] * rimBoost);
      data[idx + 1] = Math.min(255, cg * shade + detailRgb[1] * rimBoost);
      data[idx + 2] = Math.min(255, cb * shade + detailRgb[2] * rimBoost);
      data[idx + 3] = 255;
    }
  }

  // Composite shaded sphere onto canvas (keeping outer halo behind).
  const sphereCanvas = document.createElement('canvas');
  sphereCanvas.width = size;
  sphereCanvas.height = size;
  sphereCanvas.getContext('2d').putImageData(img, 0, 0);
  ctx.drawImage(sphereCanvas, 0, 0);

  // Add subtle crater rings or bronze monolith bands on shattered relics / deserts.
  if (site.biome === 'shattered_relic') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 122, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, -0.8, 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.44, 1.1, 3.6);
    ctx.stroke();
    ctx.restore();
  }

  planetSpriteCache.set(site.id, canvas);
  return canvas;
}

function drawWaystationSprite(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  // Outer brass astrolabe docking ring.
  ctx.strokeStyle = '#e8a849';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#6f87a6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
  ctx.stroke();

  // Four radial docking spokes & solar arrays.
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.fillStyle = '#2d4059';
    ctx.fillRect(-4, -r * 0.94, 8, r * 1.88);
    ctx.fillStyle = '#3ec6c6';
    ctx.fillRect(-9, -r * 0.82, 18, 6);
    ctx.fillRect(-9, r * 0.76, 18, 6);
    ctx.restore();
  }

  // Central beacon dome.
  const core = ctx.createRadialGradient(-4, -4, 2, 0, 0, r * 0.36);
  core.addColorStop(0, '#fff4d2');
  core.addColorStop(0.55, '#e8a849');
  core.addColorStop(1, '#31425a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSingularitySprite(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  // Glowing golden photon sphere & accretion halo.
  const acc = ctx.createRadialGradient(0, 0, r * 0.52, 0, 0, r * 1.18);
  acc.addColorStop(0, '#04050b');
  acc.addColorStop(0.54, '#05060d');
  acc.addColorStop(0.64, '#ffd17a');
  acc.addColorStop(0.76, '#e55934');
  acc.addColorStop(0.9, 'rgba(167, 139, 250, 0.45)');
  acc.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = acc;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // Event horizon core.
  ctx.fillStyle = '#03040a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // Crisp photon ring.
  ctx.strokeStyle = '#fff0c2';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.59, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawPlanetRings(ctx, site, frontHalf) {
  if (!site.rings) return;
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(site.ringTilt);
  ctx.scale(1, 0.32);

  const startAngle = frontHalf ? 0 : Math.PI;
  const endAngle = frontHalf ? Math.PI : Math.PI * 2;
  const inner = site.radius * 1.28;
  const outer = site.radius * 2.02;

  const bands = site.biome === 'abyssal_core'
    ? [
        { r: inner, w: 12, color: 'rgba(255, 209, 122, 0.72)' },
        { r: inner + 16, w: 14, color: 'rgba(229, 89, 52, 0.52)' },
        { r: inner + 36, w: 9, color: 'rgba(167, 139, 250, 0.45)' },
      ]
    : site.biome === 'cobalt_giant'
      ? [
          { r: inner, w: 10, color: 'rgba(122, 240, 232, 0.52)' },
          { r: inner + 14, w: 14, color: 'rgba(84, 158, 214, 0.36)' },
          { r: outer - 8, w: 6, color: 'rgba(242, 234, 216, 0.42)' },
        ]
      : [
          { r: inner, w: 11, color: 'rgba(242, 211, 153, 0.62)' },
          { r: inner + 15, w: 16, color: 'rgba(214, 154, 82, 0.42)' },
          { r: outer - 8, w: 7, color: 'rgba(242, 234, 216, 0.35)' },
        ];

  for (const b of bands) {
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, startAngle, endAngle);
    ctx.stroke();
  }
  ctx.restore();
}

// Distinctive twin-outrigger survey vessel: ISV Meridian-IV.
export function drawSurveyShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Main ion thruster plume.
  if (ship.thrusting) {
    const flicker = 0.85 + Math.sin(time * 52) * 0.18;
    const len = 34 * flicker;
    const grad = ctx.createLinearGradient(-15, 0, -15 - len, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, '#7af0e8');
    grad.addColorStop(0.7, 'rgba(62, 198, 198, 0.55)');
    grad.addColorStop(1, 'rgba(62, 198, 198, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-14, -5.5);
    ctx.lineTo(-15 - len, 0);
    ctx.lineTo(-14, 5.5);
    ctx.closePath();
    ctx.fill();
  }

  // Visible RCS puff jets when turning or braking.
  if (ship.rcsState !== 0 || ship.braking) {
    ctx.fillStyle = 'rgba(242, 234, 216, 0.72)';
    if (ship.rcsState < 0 || ship.braking) {
      ctx.beginPath();
      ctx.moveTo(9, 7);
      ctx.lineTo(13, 18);
      ctx.lineTo(5, 11);
      ctx.closePath();
      ctx.fill();
    }
    if (ship.rcsState > 0 || ship.braking) {
      ctx.beginPath();
      ctx.moveTo(9, -7);
      ctx.lineTo(13, -18);
      ctx.lineTo(5, -11);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Twin ceramic outrigger booms with brass tips (unmistakable silhouette!).
  ctx.fillStyle = '#d9cfb8';
  ctx.strokeStyle = '#141e33';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(15, -11);
  ctx.lineTo(-11, -15);
  ctx.lineTo(-16, -9);
  ctx.lineTo(-3, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(15, 11);
  ctx.lineTo(-11, 15);
  ctx.lineTo(-16, 9);
  ctx.lineTo(-3, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass solar-trim accents on wings.
  ctx.fillStyle = '#e8a849';
  ctx.fillRect(-10, -13.5, 11, 3);
  ctx.fillRect(-10, 10.5, 11, 3);

  // Central survey fuselage.
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(6, -7.5);
  ctx.lineTo(-14, -6.5);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-14, 6.5);
  ctx.lineTo(6, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Forward cockpit canopy (cerulean glass).
  ctx.fillStyle = '#3ec6c6';
  ctx.beginPath();
  ctx.ellipse(7, 0, 6.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(8.5, -1, 2.2, 1.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dorsal brass spectroscope dish.
  ctx.strokeStyle = '#ffd17a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-4, 0, 4.4, -0.9, 0.9);
  ctx.stroke();

  // Heat-scorch flash ring if skimming extreme thermal zone.
  if (ship.scorchTimer > 0) {
    ctx.strokeStyle = 'rgba(229, 89, 52, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(4, 0, 23, -1.1, 1.1);
    ctx.stroke();
  }

  ctx.restore();
}

// Six-wheeled Aegis planetary surface rover with articulated headlamp & drill turret.
export function drawSurfaceRover(ctx, rover, time) {
  ctx.save();
  ctx.translate(rover.x, rover.y);

  // Headlamp cone ahead of rover aim.
  ctx.save();
  ctx.rotate(rover.aimAngle);
  const beam = ctx.createRadialGradient(12, 0, 6, 85, 0, 140);
  beam.addColorStop(0, 'rgba(255, 240, 194, 0.28)');
  beam.addColorStop(1, 'rgba(255, 240, 194, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.arc(10, 0, 145, -0.42, 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Rover chassis rotated to travel heading.
  ctx.save();
  ctx.rotate(rover.angle);

  // Six rugged bogie wheels.
  ctx.fillStyle = '#182030';
  ctx.strokeStyle = '#6f87a6';
  ctx.lineWidth = 1.2;
  const wheelXs = [-12, 0, 12];
  for (const wx of wheelXs) {
    ctx.fillRect(wx - 4, -15, 8, 5);
    ctx.strokeRect(wx - 4, -15, 8, 5);
    ctx.fillRect(wx - 4, 10, 8, 5);
    ctx.strokeRect(wx - 4, 10, 8, 5);
  }

  // Armored ceramic chassis.
  ctx.fillStyle = '#f2ead8';
  ctx.strokeStyle = '#101829';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-16, -10, 32, 20, 5);
  ctx.fill();
  ctx.stroke();

  // Brass cargo rack & solar deck.
  ctx.fillStyle = '#e8a849';
  ctx.fillRect(-13, -7, 13, 14);
  ctx.fillStyle = '#3ec6c6';
  ctx.fillRect(4, -6, 8, 12);
  ctx.restore();

  // Rotating core-drill turret & laser beam.
  ctx.save();
  ctx.rotate(rover.aimAngle);
  ctx.fillStyle = '#25334a';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd17a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(18, 0);
  ctx.stroke();
  ctx.restore();

  // Active core-drill beam locked onto target node.
  if (rover.drilling && rover.drillTarget) {
    const tx = rover.drillTarget.x - rover.x;
    const ty = rover.drillTarget.y - rover.y;
    const pulse = 3 + Math.sin(time * 36) * 1.4;
    ctx.strokeStyle = 'rgba(122, 240, 232, 0.45)';
    ctx.lineWidth = pulse + 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.strokeStyle = '#fff6d6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawLanderPad(ctx, lander, time) {
  ctx.save();
  ctx.translate(lander.x, lander.y);

  // Pulsing extraction beacon ring.
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
  ctx.strokeStyle = `rgba(87, 204, 153, ${0.35 + pulse * 0.35})`;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, lander.radius + 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Four landing struts.
  ctx.strokeStyle = '#b7b3a8';
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28);
    ctx.stroke();
  }

  // Octagonal brass descent stage.
  ctx.fillStyle = '#e8a849';
  ctx.strokeStyle = '#121a2b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#57cc99';
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANDER [E]', 0, 44);
  ctx.restore();
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
