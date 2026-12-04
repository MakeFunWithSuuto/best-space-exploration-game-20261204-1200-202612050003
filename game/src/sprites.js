// Procedural planet biome textures, tilted rings, Helios Heart singularity, waystations,
// 3 playable ship class silhouettes (1.5x hero scale), Aegis rover, and Lander pad.

import { BIOME_ARCHETYPES } from './catalog.js';
import { fbm2D } from './random.js';

const planetSpriteCache = new Map();

function circ(ctx, x, y, r, fill, stroke, lw = 1.5) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function getPlanetSprite(site) {
  const cacheKey = `${site.id}:${site.seed}`;
  if (planetSpriteCache.has(cacheKey)) return planetSpriteCache.get(cacheKey);
  const pad = site.biome === 'abyssal_core' || site.biome === 'binary_ember' ? 42 : 28;
  const size = Math.ceil((site.radius + pad) * 2), canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d'), cx = size * 0.5, cy = size * 0.5, r = site.radius;
  const arch = BIOME_ARCHETYPES[site.biome] || BIOME_ARCHETYPES.terran;

  const halo = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.18, r * 0.7, cx, cy, r + pad * 0.9);
  halo.addColorStop(0, arch.atmoColor); halo.addColorStop(0.6, arch.atmoColor.replace(/[\d.]+\)$/, '0.11)')); halo.addColorStop(1, 'rgba(0,0,0,0)');
  circ(ctx, cx, cy, r + pad * 0.9, halo);

  if (site.biome === 'waystation') { drawWaystationSprite(ctx, cx, cy, r); planetSpriteCache.set(cacheKey, canvas); return canvas; }
  if (site.biome === 'abyssal_core') { drawSingularitySprite(ctx, cx, cy, r); planetSpriteCache.set(cacheKey, canvas); return canvas; }

  const img = ctx.createImageData(size, size), d = img.data;
  const [br, bg, bb] = hexToRgb(arch.baseColor), [dr, dg, db] = hexToRgb(arch.detailColor), seed = site.seed;
  for (let py = Math.max(0, Math.floor(cy - r - 1)); py <= Math.min(size - 1, Math.ceil(cy + r + 1)); py += 1) {
    for (let px = Math.max(0, Math.floor(cx - r - 1)); px <= Math.min(size - 1, Math.ceil(cx + r + 1)); px += 1) {
      const dx = (px - cx) / r, dy = (py - cy) / r, d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const dz = Math.sqrt(1 - d2), ndotl = Math.max(0, dx * -0.58 + dy * -0.46 + dz * 0.67);
      const rim = (1 - dz) ** 2.3, shade = site.biome === 'binary_ember' ? 0.94 + 0.28 * ndotl : 0.16 + 0.9 * ndotl ** 0.82;
      let cr = br, cg = bg, cb = bb;
      const idx = (py * size + px) * 4;
      if (site.biome === 'saffron_giant' || site.biome === 'cobalt_giant') {
        const sw = fbm2D(dx * 2.5 + 3, dy * 6.8 + 3, seed, 4), m = (0.5 + 0.5 * Math.sin(dy * 14 + sw * 4)) * 0.78 + sw * 0.22;
        cr += (dr - cr) * m; cg += (dg - cg) * m; cb += (db - cb) * m;
      } else if (site.biome === 'obsidian_forge') {
        const n = fbm2D(dx * 3.6 + 5, dy * 3.6 + 5, seed, 4), ck = Math.abs(n - 0.5);
        if (ck < 0.058) { const g = 1 - ck / 0.058; d[idx] = Math.min(255, dr + 45 * g); d[idx + 1] = Math.min(255, dg + 100 * g); d[idx + 2] = Math.min(255, db + 30 * g); d[idx + 3] = 255; continue; }
        const rk = 0.66 + n * 0.48; cr *= rk; cg *= rk; cb *= rk;
      } else if (site.biome === 'cryo_moon') {
        const m = fbm2D(dx * 3.4 + 2, dy * 3.4 + 2, seed, 4) > 0.48 ? 0.7 : 0.25;
        cr += (dr - cr) * m; cg += (dg - cg) * m; cb += (db - cb) * m;
        if (Math.abs(fbm2D(dx * 5.4 + 9, dy * 5.4 + 9, seed + 41, 3) - 0.5) < 0.04) { cr = 46; cg = 194; cb = 224; }
      } else if (site.biome === 'biolum_mire') {
        const n = fbm2D(dx * 4.1 + 7, dy * 4.1 + 7, seed, 4);
        if (n > 0.6) { const g = (n - 0.6) / 0.4; d[idx] = Math.min(255, cr * shade + dr * (0.45 + g * 0.65)); d[idx + 1] = Math.min(255, cg * shade + dg * (0.45 + g * 0.65)); d[idx + 2] = Math.min(255, cb * shade + db * (0.5 + g * 0.6)); d[idx + 3] = 255; continue; }
      } else if (site.biome === 'binary_ember') {
        const gr = fbm2D(dx * 5.6 + 1, dy * 5.6 + 1, seed, 3);
        cr *= 0.88 + gr * 0.24; cg = dg + (cg - dg) * gr; cb = db + (cb - db) * gr * 0.85;
      } else {
        const m = fbm2D(dx * 2.8 + 4, dy * 2.8 + 4, seed, 4) > 0.51 ? 0.82 : 0.14;
        cr += (dr - cr) * m; cg += (dg - cg) * m; cb += (db - cb) * m;
        if (site.biome === 'terran' || site.biome === 'verdant_canopy') {
          if (Math.abs(dy) > 0.78) { cr = 232; cg = 240; cb = 248; }
          const cl = fbm2D(dx * 3.8 + 14, dy * 5.2 + 14, seed + 88, 3);
          if (cl > 0.63) { const cw = Math.min(0.68, (cl - 0.63) * 2.5); cr += (245 - cr) * cw; cg += (248 - cg) * cw; cb += (252 - cb) * cw; }
        }
      }
      const rb = rim * (0.3 + 0.58 * ndotl);
      d[idx] = Math.min(255, cr * shade + dr * rb); d[idx + 1] = Math.min(255, cg * shade + dg * rb); d[idx + 2] = Math.min(255, cb * shade + db * rb); d[idx + 3] = 255;
    }
  }

  const sc = document.createElement('canvas'); sc.width = size; sc.height = size;
  sc.getContext('2d').putImageData(img, 0, 0); ctx.drawImage(sc, 0, 0);

  if (site.biome === 'shattered_relic') {
    ctx.strokeStyle = 'rgba(255,213,132,0.9)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, -0.8, 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.44, 1.1, 3.6); ctx.stroke();
  } else if (site.biome === 'binary_ember') {
    ctx.strokeStyle = 'rgba(255,210,120,0.72)'; ctx.lineWidth = 2.6;
    for (let k = 0; k < 4; k += 1) { const a = k * 1.57 + 0.4; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9, r * 0.24, a - 1.1, a + 1.1); ctx.stroke(); }
  }
  planetSpriteCache.set(cacheKey, canvas);
  return canvas;
}

function drawWaystationSprite(ctx, cx, cy, r) {
  ctx.save(); ctx.translate(cx, cy);
  circ(ctx, 0, 0, r * 0.88, null, '#e8a849', 4.8);
  circ(ctx, 0, 0, r * 0.58, null, '#738dad', 2.6);
  for (let i = 0; i < 4; i += 1) {
    ctx.save(); ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.fillStyle = '#2a3d57'; ctx.fillRect(-4, -r * 0.94, 8, r * 1.88);
    ctx.fillStyle = '#3ec6c6'; ctx.fillRect(-9, -r * 0.82, 18, 6); ctx.fillRect(-9, r * 0.76, 18, 6);
    ctx.restore();
  }
  const core = ctx.createRadialGradient(-4, -4, 2, 0, 0, r * 0.36);
  core.addColorStop(0, '#fff4d2'); core.addColorStop(0.55, '#e8a849'); core.addColorStop(1, '#31425a');
  circ(ctx, 0, 0, r * 0.34, core);
  ctx.restore();
}

function drawSingularitySprite(ctx, cx, cy, r) {
  ctx.save(); ctx.translate(cx, cy);
  const acc = ctx.createRadialGradient(0, 0, r * 0.48, 0, 0, r * 1.32);
  acc.addColorStop(0, '#020308'); acc.addColorStop(0.45, '#04050c'); acc.addColorStop(0.56, '#fff0c4');
  acc.addColorStop(0.64, '#ffd584'); acc.addColorStop(0.75, '#e85d38'); acc.addColorStop(0.88, 'rgba(179,146,255,0.52)'); acc.addColorStop(1, 'rgba(0,0,0,0)');
  circ(ctx, 0, 0, r * 1.32, acc);
  ctx.strokeStyle = 'rgba(255,224,152,0.78)'; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.arc(0, 0, r * 0.76, -Math.PI * 0.88, -Math.PI * 0.12); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,93,56,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * 0.84, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
  circ(ctx, 0, 0, r * 0.55, '#020308');
  circ(ctx, 0, 0, r * 0.57, null, '#fff5d4', 2.8);
  ctx.restore();
}

export function drawPlanetRings(ctx, site, frontHalf) {
  if (!site.rings) return;
  ctx.save(); ctx.translate(site.x, site.y); ctx.rotate(site.ringTilt); ctx.scale(1, 0.32);
  const a0 = frontHalf ? 0 : Math.PI, a1 = frontHalf ? Math.PI : Math.PI * 2, inner = site.radius * 1.26, outer = site.radius * 2.08;
  const bands = site.biome === 'abyssal_core'
    ? [[inner, 14, 'rgba(255,226,150,0.84)'], [inner + 18, 16, 'rgba(232,93,56,0.62)'], [inner + 40, 11, 'rgba(179,146,255,0.52)']]
    : site.biome === 'cobalt_giant'
      ? [[inner, 11, 'rgba(122,242,234,0.56)'], [inner + 15, 14, 'rgba(84,158,214,0.4)'], [outer - 8, 7, 'rgba(244,236,216,0.44)']]
      : [[inner, 12, 'rgba(245,217,161,0.68)'], [inner + 16, 16, 'rgba(214,154,82,0.46)'], [outer - 8, 7, 'rgba(244,236,216,0.38)']];
  for (const [r, w, col] of bands) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke(); }
  ctx.restore();
}

export function drawSurveyShip(ctx, ship, shipClass, time) {
  const accent = (shipClass && shipClass.accent) || '#3ec6c6', trim = (shipClass && shipClass.trim) || '#e8a849', cid = (shipClass && shipClass.id) || 'meridian';
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 65) {
    const va = Math.atan2(ship.vy, ship.vx);
    if (Math.abs(Math.atan2(Math.sin(va - ship.angle), Math.cos(va - ship.angle))) > 0.14) {
      const len = Math.min(72, 30 + speed * 0.12);
      ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(va);
      ctx.strokeStyle = 'rgba(255,213,132,0.62)'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ffd584'; ctx.beginPath(); ctx.moveTo(len + 6, 0); ctx.lineTo(len - 2, -4); ctx.lineTo(len - 2, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle); ctx.scale(1.5, 1.5);
  const aura = ctx.createRadialGradient(-8, 0, 2, -4, 0, 32);
  aura.addColorStop(0, ship.thrusting ? 'rgba(122,242,234,0.34)' : 'rgba(232,168,73,0.16)'); aura.addColorStop(1, 'rgba(0,0,0,0)');
  circ(ctx, -4, 0, 32, aura);

  if (ship.thrusting) {
    const len = 38 * (0.88 + Math.sin(time * 54) * 0.16), g = ctx.createLinearGradient(-15, 0, -15 - len, 0);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.26, '#7af2ea'); g.addColorStop(0.68, 'rgba(62,198,198,0.58)'); g.addColorStop(1, 'rgba(62,198,198,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-14, -6.2); ctx.lineTo(-15 - len, 0); ctx.lineTo(-14, 6.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.moveTo(-14, -2.8); ctx.lineTo(-15 - len * 0.48, 0); ctx.lineTo(-14, 2.8); ctx.closePath(); ctx.fill();
  }
  if (ship.rcsState !== 0 || ship.braking) {
    ctx.fillStyle = 'rgba(255,242,210,0.85)';
    if (ship.rcsState < 0 || ship.braking) { ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(15, 21); ctx.lineTo(5, 12); ctx.closePath(); ctx.fill(); }
    if (ship.rcsState > 0 || ship.braking) { ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(15, -21); ctx.lineTo(5, -12); ctx.closePath(); ctx.fill(); }
  }

  ctx.fillStyle = '#ddd3bc'; ctx.strokeStyle = '#0d1526'; ctx.lineWidth = 1.4;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    if (cid === 'halcyon_dart') { ctx.moveTo(8, dir * 5); ctx.lineTo(-18, dir * 16); ctx.lineTo(-14, dir * 7); }
    else if (cid === 'borealis_ark') ctx.roundRect(-14, dir * 10 - (dir > 0 ? 0 : 6), 28, 6, 2);
    else { ctx.moveTo(16, dir * 11); ctx.lineTo(-11, dir * 16); ctx.lineTo(-16, dir * 9.5); ctx.lineTo(-3, dir * 6); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = trim; ctx.fillRect(-10, -14, 12, 3.2); ctx.fillRect(-10, 10.8, 12, 3.2);
  ctx.fillStyle = '#f5eedc';
  ctx.beginPath(); ctx.moveTo(23, 0); ctx.lineTo(7, -7.8); ctx.lineTo(-14, -6.8); ctx.lineTo(-17, 0); ctx.lineTo(-14, 6.8); ctx.lineTo(7, 7.8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(8, 0, 6.4, 3.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(9.5, -1.1, 2.4, 1.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd584'; ctx.lineWidth = 1.9; ctx.beginPath(); ctx.arc(-4.5, 0, 4.8, -0.95, 0.95); ctx.stroke();

  if (ship.scorchTimer > 0) {
    ctx.strokeStyle = 'rgba(255,122,61,0.92)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(5, 0, 24, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,224,152,0.72)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(5, 0, 26, -0.9, 0.9); ctx.stroke();
  }
  ctx.restore();
}

export function drawSurfaceRover(ctx, rover, time) {
  ctx.save(); ctx.translate(rover.x, rover.y);
  ctx.save(); ctx.rotate(rover.aimAngle);
  const beam = ctx.createRadialGradient(16, 0, 8, 125, 0, 200);
  beam.addColorStop(0, 'rgba(255,244,202,0.34)'); beam.addColorStop(0.55, 'rgba(255,244,202,0.1)'); beam.addColorStop(1, 'rgba(255,244,202,0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(14, 0); ctx.arc(14, 0, 205, -0.44, 0.44); ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(4,8,16,0.5)'; ctx.beginPath(); ctx.ellipse(6, 9, 32, 21, rover.angle, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.rotate(rover.angle); ctx.scale(1.52, 1.52);
  ctx.strokeStyle = '#6f87a6'; ctx.lineWidth = 1.4; ctx.fillStyle = '#151d2e';
  for (const wx of [-12, 0, 12]) { ctx.fillRect(wx - 4.2, -16, 8.4, 5.2); ctx.strokeRect(wx - 4.2, -16, 8.4, 5.2); ctx.fillRect(wx - 4.2, 10.8, 8.4, 5.2); ctx.strokeRect(wx - 4.2, 10.8, 8.4, 5.2); }
  ctx.fillStyle = '#f5eedc'; ctx.strokeStyle = '#0e1628'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(-16, -10.5, 32, 21, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8a849'; ctx.fillRect(-13, -7.5, 13, 15);
  ctx.fillStyle = '#3ec6c6'; ctx.beginPath(); ctx.roundRect(3, -6.5, 9, 13, 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillRect(7, -4.5, 3, 5);
  ctx.restore();

  ctx.save(); ctx.rotate(rover.aimAngle);
  circ(ctx, 0, 0, 9.5, '#22314a', '#0c1322', 1.5);
  ctx.strokeStyle = '#ffd584'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(26, 0); ctx.stroke();
  ctx.restore();

  if (rover.drilling && rover.drillTarget) {
    const tx = rover.drillTarget.x - rover.x, ty = rover.drillTarget.y - rover.y;
    ctx.strokeStyle = 'rgba(122,242,234,0.45)'; ctx.lineWidth = 10 + Math.sin(time * 38) * 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#fff9de'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx, ty); ctx.stroke();
    const fl = ctx.createRadialGradient(tx, ty, 2, tx, ty, 22);
    fl.addColorStop(0, 'rgba(255,252,230,0.95)'); fl.addColorStop(0.5, 'rgba(122,242,234,0.55)'); fl.addColorStop(1, 'rgba(0,0,0,0)');
    circ(ctx, tx, ty, 22, fl);
  }
  ctx.restore();
}

export function drawLanderPad(ctx, lander, time) {
  ctx.save(); ctx.translate(lander.x, lander.y);
  ctx.setLineDash([10, 7]); circ(ctx, 0, 0, lander.radius + 22, null, `rgba(87,204,153,${0.42 + (0.5 + 0.5 * Math.sin(time * 3.2)) * 0.36})`, 2.6); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(4,8,16,0.46)'; ctx.beginPath(); ctx.ellipse(9, 11, 34, 28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c4c9d4'; ctx.lineWidth = 4;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36); ctx.stroke();
    circ(ctx, Math.cos(a) * 38, Math.sin(a) * 38, 6, '#31425a');
  }
  circ(ctx, 0, 0, 23, '#e8a849', '#121a2b', 2.2); circ(ctx, 0, 0, 12, '#f5eedc'); circ(ctx, 0, 0, 5, '#57cc99');
  ctx.font = 'bold 11.5px "DejaVu Sans Mono",monospace'; ctx.textAlign = 'center';
  const tw = ctx.measureText('LANDER PAD [E]').width;
  ctx.fillStyle = 'rgba(7,11,23,0.85)'; ctx.beginPath(); ctx.roundRect(-tw * 0.5 - 8, 44, tw + 16, 19, 4); ctx.fill();
  ctx.fillStyle = '#57cc99'; ctx.fillText('LANDER PAD [E]', 0, 57);
  ctx.restore();
}

function hexToRgb(hex) { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
