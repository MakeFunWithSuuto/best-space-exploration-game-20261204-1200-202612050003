// Deep-space viewport renderer: layered sector nebulae, feathered ion slipstreams,
// crater-shaded asteroids, gravity wells, answering scan sweeps, recon probes, and HUD-safe tags.

import { PALETTE, SCREEN, SECTORS, VIEW } from './config.js';
import { F_MONO, F_UI, drawText } from './hud.js';
import { drawPlanetRings, drawSurveyShip, getPlanetSprite } from './sprites.js';
import { clamp, hypot } from './random.js';

export function renderSpaceView(ctx, world) {
  const cam = world.camera, z = cam.zoom || 1, PI2 = Math.PI * 2;
  const bg = ctx.createRadialGradient(VIEW.width * 0.5, VIEW.height * 0.45, 70, VIEW.width * 0.5, VIEW.height * 0.5, 960);
  bg.addColorStop(0, '#121f3d'); bg.addColorStop(0.55, '#091124'); bg.addColorStop(1, '#050812');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (const st of world.galaxy.stars) {
    const par = st.layer === 0 ? 0.14 : st.layer === 1 ? 0.3 : 0.54;
    ctx.globalAlpha = 0.44 + 0.46 * (0.5 + 0.5 * Math.sin(world.time * 2.1 + st.twinkle));
    ctx.fillStyle = st.hue;
    ctx.beginPath(); ctx.arc(mod(st.x - cam.x * par, VIEW.width + 80) - 40, mod(st.y - cam.y * par, VIEW.height + 80) - 40, st.size, 0, PI2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save(); ctx.translate(VIEW.width * 0.5, VIEW.height * 0.5); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);

  for (const neb of world.galaxy.nebulae) {
    if (Math.abs(neb.x - cam.x) > 1650 || Math.abs(neb.y - cam.y) > 1150) continue;
    const g = ctx.createRadialGradient(neb.x, neb.y, neb.radius * 0.06, neb.x, neb.y, neb.radius);
    g.addColorStop(0, neb.color); g.addColorStop(0.48, hexAlpha(neb.accent, neb.alpha * 0.65)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(0.66, neb.alpha * 1.65); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(neb.x, neb.y, neb.radius, 0, PI2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(232,168,73,0.13)'; ctx.lineWidth = 1.4; ctx.setLineDash([14, 18]);
  for (const sec of SECTORS) if (sec.maxRadius > 0) { ctx.beginPath(); ctx.arc(0, 0, sec.maxRadius, 0, PI2); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(244,236,216,0.045)'; ctx.lineWidth = 1;
  for (let k = 0; k < 12; k += 1) { const a = (k / 12) * PI2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 140, Math.sin(a) * 140); ctx.lineTo(Math.cos(a) * 4600, Math.sin(a) * 4600); ctx.stroke(); }

  drawSlipstreams(ctx, world);

  for (const lead of world.activeLeads) {
    if (lead.completed) continue;
    const src = world.galaxy.sites.find((s) => s.id === lead.sourceSiteId), dst = world.galaxy.sites.find((s) => s.id === lead.targetSiteId);
    if (!src || !dst) continue;
    ctx.save(); ctx.strokeStyle = 'rgba(179,146,255,0.44)'; ctx.lineWidth = 2; ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.lineTo(dst.x, dst.y); ctx.stroke(); ctx.restore();
  }

  if (world.flightPath.length > 1) {
    ctx.strokeStyle = 'rgba(232,168,73,0.34)'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 8]);
    ctx.beginPath(); world.flightPath.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke(); ctx.setLineDash([]);
  }

  for (const a of world.galaxy.asteroids) {
    if (Math.abs(a.x - cam.x) > 1050 || Math.abs(a.y - cam.y) > 750) continue;
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.angle);
    const rg = ctx.createLinearGradient(-a.radius, -a.radius, a.radius, a.radius);
    rg.addColorStop(0, a.rich ? '#877691' : '#6b7a96'); rg.addColorStop(0.5, a.rich ? '#4b3f54' : '#333d52'); rg.addColorStop(1, '#141a29');
    ctx.fillStyle = rg; ctx.strokeStyle = a.rich ? '#e8a849' : '#1b2436'; ctx.lineWidth = 1.5;
    ctx.beginPath(); a.verts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y))); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(8,12,22,0.45)'; ctx.beginPath(); ctx.arc(a.craterX, a.craterY, a.craterR, 0, PI2); ctx.fill();
    if (a.rich) { ctx.fillStyle = '#ffd584'; ctx.beginPath(); ctx.arc(-a.craterX * 0.6, -a.craterY * 0.6, 2.3, 0, PI2); ctx.fill(); }
    ctx.restore();
  }

  for (const site of world.galaxy.sites) {
    if (site.hidden || Math.abs(site.x - cam.x) > 1300 || Math.abs(site.y - cam.y) > 950) continue;
    ctx.strokeStyle = 'rgba(110,180,210,0.11)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(site.x, site.y, site.gravityRadius, 0, PI2); ctx.stroke();
    if (!site.dockable) {
      const pred = world.trajectory.slingshotSite && world.trajectory.slingshotSite.id === site.id;
      ctx.strokeStyle = pred ? 'rgba(87,204,153,0.92)' : site.slingshotCooldown <= 0 ? 'rgba(232,168,73,0.44)' : 'rgba(87,204,153,0.22)';
      ctx.lineWidth = pred ? 3.4 : 1.7; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(site.x, site.y, site.periapsisRadius, 0, PI2); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(87,204,153,0.55)'; ctx.lineWidth = 2.1; ctx.setLineDash([7, 7]); ctx.beginPath(); ctx.arc(site.x, site.y, site.radius + 84, 0, PI2); ctx.stroke(); ctx.setLineDash([]);
    }
    drawPlanetRings(ctx, site, false);
    const sp = getPlanetSprite(site); ctx.drawImage(sp, site.x - sp.width * 0.5, site.y - sp.height * 0.5);
    drawPlanetRings(ctx, site, true);
    if (site.hasMoon) { const ma = site.orbitPhase + world.time * site.moonSpeed; ctx.fillStyle = '#cdd6e3'; ctx.beginPath(); ctx.arc(site.x + Math.cos(ma) * site.moonDist, site.y + Math.sin(ma) * site.moonDist * 0.72, 5.4, 0, PI2); ctx.fill(); }
    if (site.pingGlow > 0.02) { ctx.strokeStyle = `rgba(122,242,234,${site.pingGlow * 0.92})`; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.arc(site.x, site.y, site.radius + 14 + (1 - site.pingGlow) * 32, 0, PI2); ctx.stroke(); }
    drawSiteCallout(ctx, site, world);
  }

  drawPredictedTrajectory(ctx, world); drawScanWavesAndLocks(ctx, world); drawReconProbes(ctx, world);

  const trail = world.ship.trail;
  for (let i = 1; i < trail.length; i += 1) {
    const p = trail[i - 1], c = trail[i];
    ctx.strokeStyle = c.inStream ? `rgba(255,213,132,${c.life * 0.72})` : c.thrust ? `rgba(122,242,234,${c.life * 0.72})` : `rgba(232,168,73,${c.life * 0.42})`;
    ctx.lineWidth = 1.8 + c.life * 3.8; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  }
  for (const pt of world.particles) { ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, PI2); ctx.fill(); }
  ctx.globalAlpha = 1;

  drawSurveyShip(ctx, world.ship, world.shipClass, world.time);
  for (const ft of world.floatingTexts) {
    ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
    drawText(ctx, ft.text, ft.x + 1.5, ft.y + 1.5, F_UI(15), '#060a16', 'center');
    drawText(ctx, ft.text, ft.x, ft.y, F_UI(15), ft.color, 'center');
  }
  ctx.globalAlpha = 1; ctx.restore();
  drawEdgeIndicators(ctx, world);
}

function drawSlipstreams(ctx, world) {
  const showReturn = world.mods.returnStreamBoost || world.coreScanned;
  for (const st of world.galaxy.streams) {
    if ((st.returnOnly && !showReturn) || st.points.length < 2) continue;
    const pts = st.points;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const trace = (col, w, dash) => {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = -world.time * 78; } else ctx.setLineDash([]);
      ctx.beginPath(); pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke();
    };
    trace(hexAlpha(st.color, 0.045), st.width * 1.25); trace(hexAlpha(st.color, 0.08), st.width * 0.52); trace(hexAlpha(st.color, 0.44), 2.6, [24, 24]);
    ctx.setLineDash([]); ctx.fillStyle = hexAlpha(st.color, 0.68);
    for (let i = 3; i < pts.length - 1; i += 5) {
      const a = pts[i - 1], b = pts[i];
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -5.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5.5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
}

function drawScanWavesAndLocks(ctx, world) {
  const PI2 = Math.PI * 2;
  for (const w of world.scanWaves) {
    ctx.save();
    if (w.origin === 'ship') {
      const grad = ctx.createRadialGradient(w.x, w.y, Math.max(0, w.radius - 42), w.x, w.y, w.radius);
      grad.addColorStop(0, 'rgba(62,198,198,0)'); grad.addColorStop(0.78, hexAlpha(w.color, w.alpha * 0.14)); grad.addColorStop(1, hexAlpha('#7af2ea', w.alpha * 0.34));
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(w.x, w.y, w.radius, 0, PI2); ctx.fill();
      ctx.strokeStyle = hexAlpha('#7af2ea', w.alpha * 0.92); ctx.lineWidth = 3.4; ctx.stroke();
      ctx.strokeStyle = hexAlpha('#ffffff', w.alpha * 0.52); ctx.lineWidth = 1.6;
      for (let k = 0; k < 16; k += 1) { const a = (k / 16) * PI2 + world.time * 0.2; ctx.beginPath(); ctx.moveTo(w.x + Math.cos(a) * (w.radius - 9), w.y + Math.sin(a) * (w.radius - 9)); ctx.lineTo(w.x + Math.cos(a) * w.radius, w.y + Math.sin(a) * w.radius); ctx.stroke(); }
    } else {
      ctx.strokeStyle = hexAlpha(w.color, w.alpha * 0.92); ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(w.x, w.y, w.radius, 0, PI2); ctx.stroke();
      ctx.strokeStyle = hexAlpha('#ffffff', w.alpha * 0.55); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(4, w.radius - 11), 0, PI2); ctx.stroke();
    }
    ctx.restore();
  }
  for (const lk of world.scanLocks) {
    const r = clamp(lk.timer / lk.maxTimer, 0, 1);
    ctx.save(); ctx.strokeStyle = hexAlpha(lk.color, r * 0.72); ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.moveTo(world.ship.x, world.ship.y); ctx.lineTo(lk.x, lk.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = hexAlpha(lk.color, r * 0.95); ctx.lineWidth = 2.6;
    for (let q = 0; q < 4; q += 1) { const a0 = q * Math.PI * 0.5 + 0.24; ctx.beginPath(); ctx.arc(lk.x, lk.y, lk.radius + 14, a0, a0 + 0.38); ctx.stroke(); }
    ctx.restore();
  }
}

function drawReconProbes(ctx, world) {
  for (const p of world.probes) {
    if (p.trail.length > 1) {
      ctx.strokeStyle = 'rgba(122,242,234,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); p.trail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y))); ctx.stroke();
    }
    if (p.activeBeam) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,213,132,0.85)'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.activeBeam.x, p.activeBeam.y); ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = '#ffd584'; ctx.strokeStyle = '#080e1c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7af2ea'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawSiteCallout(ctx, site, world) {
  const cam = world.camera, z = cam.zoom || 1, y = site.y + site.radius + (site.rings ? 36 : 26);
  const sx = VIEW.width * 0.5 + (site.x - cam.x) * z, sy = VIEW.height * 0.5 + (y - cam.y) * z;
  if ((sx < 230 && sy > VIEW.height - 235) || (sx < 375 && sy < 195) || (sx > VIEW.width - 375 && sy < 210)) return;
  const col = site.dockable ? PALETTE.emerald : site.scanned ? (site.surveyedSurface || !site.landable ? PALETTE.brass : PALETTE.tealGlow) : PALETTE.ivoryMuted;
  ctx.font = F_UI(14); const name = site.name.toUpperCase(), tw = ctx.measureText(name).width;
  ctx.fillStyle = 'rgba(6,10,22,0.84)'; ctx.strokeStyle = 'rgba(232,168,73,0.28)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(site.x - tw * 0.5 - 10, y - 13, tw + 20, 20, 4); ctx.fill(); ctx.stroke();
  drawText(ctx, name, site.x, y + 2, F_UI(14), PALETTE.ivory, 'center');
  const sub = site.dockable ? 'DOCK · REFIT · RETURN' : site.scanned ? (site.landable && !site.surveyedSurface ? `CHARTED · ROVER [E]${site.relic && !world.relicIds.has(site.relic.id) ? ' ★ RELIC' : ''}` : `${site.biomeLabel.toUpperCase()} · SURVEYED`) : 'UNCHARTED · SCAN [SPACE]';
  ctx.font = F_MONO(11); const sw = ctx.measureText(sub).width;
  ctx.fillStyle = 'rgba(6,10,22,0.72)'; ctx.fillRect(site.x - sw * 0.5 - 6, y + 8, sw + 12, 15);
  drawText(ctx, sub, site.x, y + 19, F_MONO(11), col, 'center');
}

function drawPredictedTrajectory(ctx, world) {
  const tr = world.trajectory;
  if (!tr || tr.points.length < 3) return;
  const color = tr.collisionSite ? '#e85d38' : tr.slingshotSite ? '#57cc99' : '#e8a849';
  ctx.save();
  for (let i = 1; i < tr.points.length; i += 2) {
    ctx.strokeStyle = hexAlpha(color, (1 - i / tr.points.length) * 0.86);
    ctx.lineWidth = tr.slingshotSite ? 3.6 : 2.3;
    ctx.beginPath(); ctx.moveTo(tr.points[i - 1].x, tr.points[i - 1].y); ctx.lineTo(tr.points[i].x, tr.points[i].y); ctx.stroke();
  }
  if (tr.slingshotSite) {
    const s = tr.slingshotSite;
    const lx = s.x + (world.ship.x < s.x ? s.periapsisRadius + 46 : -(s.periapsisRadius + 46));
    const ly = s.y - Math.max(54, s.radius + 22);
    ctx.fillStyle = 'rgba(6,14,24,0.94)'; ctx.strokeStyle = '#57cc99'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(lx - 90, ly - 13, 180, 24, 4); ctx.fill(); ctx.stroke();
    drawText(ctx, 'SLINGSHOT LOCK · +FUEL', lx, ly + 3, F_MONO(11.5), '#57cc99', 'center');
  }
  ctx.restore();
}

function drawEdgeIndicators(ctx, world) {
  if (world.screen !== SCREEN.SPACE && world.screen !== SCREEN.TITLE) return;
  const cam = world.camera, z = cam.zoom || 1, targets = [], sites = world.galaxy.sites;
  const wp = sites.find((s) => !s.hidden && s.id === world.waypointId);
  if (wp) targets.push([wp, `WP: ${wp.name}`, PALETTE.brassBright]);
  const home = sites[0], core = sites[sites.length - 1];
  if (home && (!wp || wp.id !== home.id) && hypot(world.ship.x, world.ship.y) > 950) targets.push([home, 'HOME: AETHEL', PALETTE.emerald]);
  if (core && !world.coreScanned && (!wp || wp.id !== core.id)) targets.push([core, 'DEEP CORE: HELIOS HEART', PALETTE.violet]);
  const bot = world.activeToast ? VIEW.height - 154 : VIEW.height - 76;
  for (const [site, label, color] of targets) {
    const sx = VIEW.width * 0.5 + (site.x - cam.x) * z, sy = VIEW.height * 0.5 + (site.y - cam.y) * z;
    if (sx > 68 && sx < VIEW.width - 68 && sy > 76 && sy < VIEW.height - 76) continue;
    const ang = Math.atan2(sy - VIEW.height * 0.5, sx - VIEW.width * 0.5), cos = Math.cos(ang), sin = Math.sin(ang);
    const sc = Math.min(Math.abs((VIEW.width * 0.5 - 66) / (cos || 1e-4)), Math.abs((VIEW.height * 0.5 - 92) / (sin || 1e-4)));
    const ex = VIEW.width * 0.5 + cos * sc;
    let ey = VIEW.height * 0.5 + sin * sc;
    ey = ex < 265 ? clamp(ey, 205, VIEW.height - 235) : ex > VIEW.width - 375 ? clamp(ey, 215, bot) : clamp(ey, 82, bot);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang); ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill(); ctx.restore();
    const text = `${label} (${Math.round(hypot(site.x - world.ship.x, site.y - world.ship.y) / 10)}km)`;
    ctx.font = F_MONO(11); const tw = ctx.measureText(text).width, right = ex > VIEW.width * 0.5, tx = right ? ex - 15 : ex + 15;
    ctx.fillStyle = 'rgba(6,10,22,0.8)'; ctx.beginPath(); ctx.roundRect(right ? tx - tw - 6 : tx - 6, ey - 10, tw + 12, 19, 3); ctx.fill();
    drawText(ctx, text, tx, ey + 4, F_MONO(11), color, right ? 'right' : 'left');
  }
}

function mod(n, m) { return ((n % m) + m) % m; }
function hexAlpha(hex, a) {
  if (!hex || !hex.startsWith('#')) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1)})`;
}
