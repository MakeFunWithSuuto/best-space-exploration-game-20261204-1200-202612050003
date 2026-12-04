// Full-bleed planetary surface renderer: high-res normal-shaded heightmap terrain,
// smooth topographic contours, biome fissures, non-overlapping craters, landmarks, and hero rover.

import { VIEW } from './config.js';
import { F_MONO, drawText } from './hud.js';
import { drawLanderPad, drawSurfaceRover } from './sprites.js';
import { clamp, fbm2D } from './random.js';

export function renderSurfaceView(ctx, world) {
  const s = world.surface;
  if (!s) return;
  if (!s.terrainCanvas) s.terrainCanvas = buildTerrainCanvas(s);

  ctx.save();
  ctx.translate(-(s.camera.x - VIEW.width * 0.5), -(s.camera.y - VIEW.height * 0.5));
  ctx.drawImage(s.terrainCanvas, 0, 0, s.width, s.height);

  ctx.strokeStyle = 'rgba(244,236,216,0.06)'; ctx.lineWidth = 1;
  for (let gx = 100; gx < s.width; gx += 100) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, s.height); ctx.stroke(); }
  for (let gy = 100; gy < s.height; gy += 100) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(s.width, gy); ctx.stroke(); }
  for (const tr of s.rover.tracks) { ctx.save(); ctx.translate(tr.x, tr.y); ctx.rotate(tr.angle); ctx.fillStyle = 'rgba(6,11,20,0.42)'; ctx.fillRect(-4, -18, 8, 4.5); ctx.fillRect(-4, 13.5, 8, 4.5); ctx.restore(); }
  drawSurfaceLandmark(ctx, s);
  for (const v of s.vents) {
    ctx.fillStyle = 'rgba(7,12,22,0.78)'; ctx.strokeStyle = 'rgba(130,175,205,0.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(v.x, v.y, v.radius * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (v.warning) { ctx.strokeStyle = 'rgba(245,158,11,0.9)'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    else if (v.active) {
      const ice = s.site.biome === 'cryo_moon' || s.site.biome === 'biolum_mire', g = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, v.radius * 1.35);
      g.addColorStop(0, ice ? 'rgba(220,255,252,0.92)' : 'rgba(255,215,150,0.92)'); g.addColorStop(0.45, ice ? 'rgba(122,242,234,0.56)' : 'rgba(255,122,61,0.56)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(v.x, v.y, v.radius * 1.35, 0, Math.PI * 2); ctx.fill();
    }
  }

  for (const b of s.boulders) {
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(4,8,16,0.48)'; ctx.beginPath(); ctx.ellipse(9, 11, b.radius * 1.06, b.radius * 0.78, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(b.rot);
    const rg = ctx.createLinearGradient(-b.radius, -b.radius, b.radius, b.radius);
    rg.addColorStop(0, '#a4cde2'); rg.addColorStop(0.46, s.arch.surfaceRidge); rg.addColorStop(1, '#142030');
    ctx.fillStyle = rg; ctx.strokeStyle = '#0c1422'; ctx.lineWidth = 1.6;
    ctx.beginPath(); b.verts.forEach((v, k) => (k === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y))); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(232,248,255,0.26)';
    ctx.beginPath(); ctx.moveTo(b.verts[0].x * 0.65, b.verts[0].y * 0.65); ctx.lineTo(b.verts[1].x * 0.7, b.verts[1].y * 0.7); ctx.lineTo(b.verts[2].x * 0.5, b.verts[2].y * 0.5); ctx.lineTo(-b.radius * 0.15, b.radius * 0.12); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const n of s.nodes) drawSurfaceNode(ctx, n, s);
  drawLanderPad(ctx, s.lander, s.time); drawSurfaceRover(ctx, s.rover, s.time);
  for (const p of s.pings) { ctx.strokeStyle = hexAlpha('#7af2ea', p.alpha * 0.88); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.stroke(); }
  for (const pt of s.particles) { const a = clamp(pt.life / (pt.maxLife || 0.5), 0, 1); ctx.globalAlpha = pt.mist ? a * 0.42 : a; ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size || 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore();
  const vig = ctx.createRadialGradient(VIEW.width * 0.5, VIEW.height * 0.5, 360, VIEW.width * 0.5, VIEW.height * 0.5, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(4,8,16,0.42)'); ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function buildTerrainCanvas(s) {
  const tw = 640, th = 390;
  const canvas = document.createElement('canvas');
  canvas.width = tw; canvas.height = th;
  const tctx = canvas.getContext('2d'), img = tctx.createImageData(tw, th);
  const [g0, g1, g2] = hexToRgb(s.arch.surfaceGround), [r0, r1, r2] = hexToRgb(s.arch.surfaceRidge), [a0, a1, a2] = hexToRgb(s.arch.surfaceAccent || '#7af2ea');
  const isCryo = s.site.biome === 'cryo_moon' || s.site.biome === 'biolum_mire', isLava = s.site.biome === 'obsidian_forge';
  const hMap = new Float32Array(tw * th);
  for (let y = 0; y < th; y += 1) {
    const wy = (y / th) * s.height;
    for (let x = 0; x < tw; x += 1) {
      const wx = (x / tw) * s.width;
      let h = fbm2D(x * 0.012, y * 0.012, s.site.seed, 4);
      for (const cr of s.craters) {
        const d = Math.hypot(wx - cr.x, wy - cr.y) / cr.radius;
        if (d < 1.32) h += d < 0.86 ? -(1 - (d / 0.86) ** 2) * 0.25 : Math.sin(((d - 0.86) / 0.46) * Math.PI) * 0.095;
      }
      hMap[y * tw + x] = h;
    }
  }
  for (let y = 1; y < th - 1; y += 1) {
    for (let x = 1; x < tw - 1; x += 1) {
      const idx = y * tw + x, h = hMap[idx], dx = (hMap[idx + 1] - hMap[idx - 1]) * 9.5, dy = (hMap[idx + tw] - hMap[idx - tw]) * 9.5;
      const ndotl = clamp((-dx * 0.65 - dy * 0.58 + 0.64) / Math.sqrt(dx * dx + dy * dy + 1), 0.24, 1.36);
      const elev = clamp((h - 0.25) / 0.52, 0, 1), mix = elev * 0.78 + (Math.floor(elev * 7) / 7) * 0.22;
      let cr = (g0 * (1 - mix) + r0 * mix) * ndotl, cg = (g1 * (1 - mix) + r1 * mix) * ndotl, cb = (g2 * (1 - mix) + r2 * mix) * ndotl;
      const ct = Math.abs(((h * 10) % 1) - 0.5);
      if (ct < 0.022) { const w = (1 - ct / 0.022) * 0.28; cr += (r0 + 45 - cr) * w; cg += (r1 + 45 - cg) * w; cb += (r2 + 45 - cb) * w; }
      if (isCryo || isLava) {
        const ck = Math.abs(fbm2D(x * 0.02 + 9, y * 0.02 + 9, s.site.seed + 53, 3) - 0.5);
        if (ck < 0.011) { const g = ((1 - ck / 0.011) ** 1.6) * 0.5; cr += (a0 - cr) * g; cg += (a1 - cg) * g; cb += (a2 - cb) * g; }
      }
      const p = idx * 4;
      img.data[p] = clamp(Math.round(cr), 0, 255); img.data[p + 1] = clamp(Math.round(cg), 0, 255); img.data[p + 2] = clamp(Math.round(cb), 0, 255); img.data[p + 3] = 255;
    }
  }
  tctx.putImageData(img, 0, 0);
  return canvas;
}

function drawSurfaceLandmark(ctx, s) {
  const lm = s.landmark; if (!lm) return;
  const PI2 = Math.PI * 2;
  ctx.save(); ctx.translate(lm.x, lm.y);
  ctx.fillStyle = 'rgba(4,8,16,0.48)'; ctx.beginPath(); ctx.ellipse(24, 22, 54, 26, 0.45, 0, PI2); ctx.fill();
  if (lm.kind === 'obelisk') {
    ctx.fillStyle = '#253247'; ctx.strokeStyle = '#e8a849'; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let k = 0; k < 8; k += 1) { const a = (k / 8) * PI2; k === 0 ? ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40) : ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffd584'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, PI2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 32, 11, s.time * 0.4, 0, PI2); ctx.stroke();
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    g.addColorStop(0, '#fff7dc'); g.addColorStop(0.5, s.arch.surfaceAccent || '#7af2ea'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 22, 0, PI2); ctx.fill();
  } else if (lm.kind === 'dish') {
    ctx.rotate(lm.rot); ctx.fillStyle = '#4c5f7a'; ctx.strokeStyle = '#e8a849'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 34, -0.7, 2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7af2ea'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, -18); ctx.stroke();
  } else { ctx.strokeStyle = s.arch.surfaceAccent || '#7af2ea'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 6, 34, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  ctx.restore();
}

function drawSurfaceNode(ctx, n, s) {
  const PI2 = Math.PI * 2;
    if (n.extracted) { ctx.strokeStyle = 'rgba(244,236,216,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.x, n.y, 14, 0, PI2); ctx.stroke(); return; }
  const g = ctx.createRadialGradient(n.x, n.y, 2, n.x, n.y, 34 + (0.6 + 0.4 * Math.sin(n.pulse)) * 12);
  g.addColorStop(0, hexAlpha(n.color, 0.62)); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, 44, 0, PI2); ctx.fill();
  ctx.save(); ctx.translate(n.x, n.y);
  if (n.kind === 'fuel') {
    for (const [sx, sy, rot, len] of [[-9, 6, -0.35, 19], [8, 6, 0.32, 18], [0, 7, 0, 24]]) {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot); ctx.fillStyle = n.color; ctx.strokeStyle = '#0c1524'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(6, -len * 0.25); ctx.lineTo(3.5, 0); ctx.lineTo(-3.5, 0); ctx.lineTo(-6, -len * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  } else if (n.kind === 'alloy') {
    ctx.fillStyle = '#334155'; ctx.strokeStyle = n.color; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * PI2, r = k % 2 === 0 ? 16 : 12; k === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = n.color; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, PI2); ctx.fill();
  } else if (n.kind === 'relic') {
    ctx.strokeStyle = n.color; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 0, 18, 0, PI2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 8.5, s.time * 0.9, 0, PI2); ctx.stroke();
    ctx.fillStyle = '#fff5d4'; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, PI2); ctx.fill();
  } else {
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * PI2 + 0.3, cx = Math.cos(a) * 15, cy = Math.sin(a) * 15;
      ctx.strokeStyle = n.color; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.fillStyle = '#e6fffa'; ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, PI2); ctx.fill();
    }
  }
  ctx.restore();
  if (n.progress > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.8; ctx.beginPath(); ctx.arc(n.x, n.y, 27, -Math.PI * 0.5, -Math.PI * 0.5 + (n.progress / 100) * PI2); ctx.stroke(); }
  if (n.revealed) {
    const ly = s.rover.y < n.y - 10 ? n.y + 42 : n.y - 38; ctx.font = F_MONO(11.5); const tw = ctx.measureText(n.label).width;
    ctx.fillStyle = 'rgba(6,10,22,0.86)'; ctx.strokeStyle = hexAlpha(n.color, 0.45); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(n.x - tw * 0.5 - 8, ly - 13, tw + 16, 19, 4); ctx.fill(); ctx.stroke();
    drawText(ctx, n.label, n.x, ly, F_MONO(11.5), n.color, 'center');
  }
}

function hexToRgb(hex) { const n = parseInt((hex || '#22384a').replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function hexAlpha(hex, a) { if (!hex || !hex.startsWith('#')) return hex; const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`; }
