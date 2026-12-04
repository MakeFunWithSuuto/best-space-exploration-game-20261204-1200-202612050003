// Full-screen interactive overlays: Title Briefing (3 Ships & 3 Modes), 5-Sector Star Atlas,
// Dock-Gated Refit Bay, Field Codex, and Collision-Free Final Expedition Star Chart Debrief.

import { GALAXY_RADIUS, GAME_MODES, PALETTE, SCREEN, SECTORS, VIEW } from './config.js';
import { RELICS } from './catalog.js';
import { SHIP_CLASSES } from './ships.js';
import { UPGRADE_DEFS, isAtHomeWaystation, isDockedAtWaystation, upgradeCost } from './upgrades.js';
import { F_MONO, F_UI, cardBox, drawButton, drawStarChartMinimap, drawText, panelBox, truncate } from './hud.js';
import { formatClock, getMedalsSummary } from './world.js';
import { hypot } from './random.js';

export function renderOverlayScreen(ctx, world, buttons) {
  if (world.screen === SCREEN.TITLE) drawTitleOverlay(ctx, world, buttons);
  else if (world.screen === SCREEN.STARMAP) drawStarMapOverlay(ctx, world, buttons);
  else if (world.screen === SCREEN.REFIT) drawRefitOverlay(ctx, world, buttons);
  else if (world.screen === SCREEN.CODEX) drawCodexOverlay(ctx, world, buttons);
  else if (world.screen === SCREEN.COMPLETE) drawCompleteOverlay(ctx, world, buttons);
}

function drawTitleOverlay(ctx, world, buttons) {
  const x = 42, y = 34, w = 516, h = 652;
  panelBox(ctx, x, y, w, h, 0.93);
  drawText(ctx, 'HELIOS FRONTIER SURVEY CORPS · 5 SECTORS · 27 SITES', x + 26, y + 32, F_MONO(11.5), PALETTE.brass);
  drawText(ctx, 'KEPLER DRIFT', x + 24, y + 78, F_UI(40), PALETTE.ivory);
  drawText(ctx, 'The Slingshot Survey', x + 26, y + 102, F_UI(15), PALETTE.tealGlow);
  drawText(ctx, 'Skim gravity wells & ion slipstreams to harvest fuel and build scan resonance.', x + 26, y + 132, F_UI(12.5, false), PALETTE.ivoryMuted);
  drawText(ctx, 'Triangulate hidden vaults, launch recon probes, and deploy your rover.', x + 26, y + 152, F_UI(12.5, false), PALETTE.ivoryMuted);

  drawText(ctx, 'SELECT SURVEY VESSEL', x + 26, y + 184, F_MONO(11.5), PALETTE.brass);
  const tags = ['BALANCED · 4 PROBES', 'WHIP +35% · FAST', 'HULL +35 · 6 PROBES'];
  SHIP_CLASSES.forEach((c, i) => {
    const cx = x + 26 + i * 158, cy = y + 194, sel = world.shipClass.id === c.id;
    cardBox(ctx, cx, cy, 148, 72, sel ? 'rgba(62,198,198,0.16)' : 'rgba(16,26,46,0.78)', sel ? c.accent : PALETTE.panelRule, 4, sel ? 2 : 1.1);
    drawText(ctx, c.name, cx + 10, cy + 21, F_UI(12.5), sel ? c.accent : PALETTE.ivory);
    drawText(ctx, truncate(c.role, 21), cx + 10, cy + 39, F_UI(10.5, false), PALETTE.ivoryMuted);
    drawText(ctx, tags[i], cx + 10, cy + 59, F_MONO(10), PALETTE.brassBright);
    buttons.push({ x: cx, y: cy, w: 148, h: 72, action: 'select_ship', payload: c.id });
  });

  drawText(ctx, 'SELECT CHARTER MODE', x + 26, y + 294, F_MONO(11.5), PALETTE.brass);
  GAME_MODES.forEach((m, i) => {
    const my = y + 306 + i * 62, sel = world.mode.id === m.id;
    cardBox(ctx, x + 26, my, w - 52, 54, sel ? 'rgba(232,168,73,0.14)' : 'rgba(16,26,46,0.72)', sel ? PALETTE.brass : PALETTE.panelRule, 4, sel ? 2 : 1.1);
    drawText(ctx, m.label, x + 40, my + 21, F_UI(13.5), sel ? PALETTE.brassBright : PALETTE.ivory);
    drawText(ctx, m.summary, x + 40, my + 40, F_UI(11.5, false), PALETTE.ivoryMuted);
    buttons.push({ x: x + 26, y: my, w: w - 52, h: 54, action: 'select_mode', payload: m.id });
  });

  drawButton(ctx, x + 26, y + 506, w - 52, 48, 'LAUNCH EXPEDITION  [ENTER]', PALETTE.emerald, buttons, 'launch', null, true);
  drawText(ctx, 'FLIGHT: WASD / Click · SCAN: Space · PROBE: Q · ROVER/DOCK: E', x + 26, y + 584, F_MONO(11, false), PALETTE.ivoryMuted);
  drawText(ctx, 'STAR ATLAS: Tab · REFIT BAY: U · CODEX: L · AUDIO: M', x + 26, y + 604, F_MONO(11, false), PALETTE.ivoryMuted);
  drawStarChartMinimap(ctx, world, VIEW.width - 210, VIEW.height - 208, 186, 186);
}

function drawStarMapOverlay(ctx, world, buttons) {
  ctx.fillStyle = 'rgba(5,9,18,0.92)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 42, 32, VIEW.width - 84, VIEW.height - 64, 0.96);
  drawText(ctx, 'CARTOGRAPHIC STAR ATLAS — CLICK ANY SITE TO SET WAYPOINT', 70, 70, F_UI(19), PALETTE.brassBright);
  drawButton(ctx, VIEW.width - 196, 46, 130, 32, 'CLOSE [TAB]', PALETTE.brass, buttons, 'close_overlay');

  const cx = 440, cy = 382, scale = 272 / GALAXY_RADIUS;
  drawSectorRings(ctx, cx, cy, scale, true);
  drawCurvedFlightPath(ctx, world.flightPath, cx, cy, scale, PALETTE.brass, 2.2);

  const c = (ctx, x, y, r, fill, stroke, lw = 1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };
  const visible = world.galaxy.sites.filter((s) => !s.hidden);
  for (const s of visible) {
    const sx = cx + s.x * scale, sy = cy + s.y * scale;
    c(ctx, sx, sy, s.rings || s.dockable || s.biome === 'abyssal_core' ? 6 : 4.4, s.dockable ? PALETTE.emerald : s.biome === 'abyssal_core' ? PALETTE.brassBright : s.scanned ? PALETTE.tealGlow : PALETTE.ivoryMuted);
    if (s.id === world.waypointId) c(ctx, sx, sy, 11, null, PALETTE.brassBright, 2);
  }
  drawRepelledSiteLabels(ctx, visible, cx, cy, scale, world.waypointId);
  c(ctx, cx + world.ship.x * scale, cy + world.ship.y * scale, 5, '#ffffff');

  const wp = world.galaxy.sites.find((s) => !s.hidden && s.id === world.waypointId) || world.galaxy.sites[0], rx = 810;
  panelBox(ctx, rx, 100, 400, 250, 0.85);
  drawText(ctx, `WAYPOINT DOSSIER · SECTOR ${SECTORS[wp.sector].code}`, rx + 18, 126, F_MONO(11.5), PALETTE.brass);
  drawText(ctx, wp.name, rx + 18, 155, F_UI(21), PALETTE.ivory);
  drawText(ctx, `${wp.biomeLabel} · ${wp.landable ? 'ROVER LANDABLE' : wp.dockable ? 'ORBITAL DOCK' : 'SLINGSHOT WELL'}`, rx + 18, 179, F_MONO(11.5), PALETTE.tealGlow);
  drawText(ctx, truncate(wp.lore, 54), rx + 18, 208, F_UI(12.5, false), PALETTE.ivoryMuted);
  [
    `DISTANCE: ${Math.round(hypot(wp.x - world.ship.x, wp.y - world.ship.y) / 10)} km`,
    `ORBITAL SCAN: ${wp.scanned ? 'COMPLETE' : 'PENDING'}`,
    `SURFACE SURVEY: ${wp.landable ? (wp.surveyedSurface ? 'COMPLETE' : 'AVAILABLE') : 'N/A'}`,
    `RELIC SIGNAL: ${wp.relic ? (world.relicIds.has(wp.relic.id) ? 'RECOVERED' : 'DETECTED ★') : 'NONE'}`,
  ].forEach((line, i) => drawText(ctx, line, rx + 18, 244 + i * 22, F_MONO(11.5), PALETTE.ivory));

  panelBox(ctx, rx, 370, 400, 288, 0.85);
  drawText(ctx, 'FRONTIER SECTORS (RISK & PAYOUT)', rx + 18, 396, F_MONO(11.5), PALETTE.brass);
  SECTORS.forEach((sec, i) => {
    drawText(ctx, `Sector ${sec.code}: ${sec.name} (${sec.rewardMult.toFixed(1)}x)`, rx + 18, 426 + i * 44, F_UI(13), sec.accent);
    drawText(ctx, sec.subtitle, rx + 18, 443 + i * 44, F_UI(11.5, false), PALETTE.ivoryMuted);
  });
}

function drawRefitOverlay(ctx, world, buttons) {
  const docked = isDockedAtWaystation(world), atHome = isAtHomeWaystation(world);
  ctx.fillStyle = 'rgba(5,9,18,0.9)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 70, 42, VIEW.width - 140, VIEW.height - 84, 0.96);
  drawText(ctx, `${world.shipClass.name.toUpperCase()} — SHIP REFIT & WAYSTATION BAY`, 98, 82, F_UI(21), PALETTE.brassBright);
  drawText(ctx, docked ? `DOCKED: ${world.ship.nearbySite.name.toUpperCase()} · ${world.credits} CR · INSTALL ENABLED` : `IN-FLIGHT PREVIEW · ${world.credits} CR · DOCK AT WAYSTATION`, 98, 108, F_MONO(13), docked ? PALETTE.emerald : PALETTE.coral);
  drawButton(ctx, VIEW.width - 230, 56, 130, 32, 'RESUME [U]', PALETTE.teal, buttons, 'close_overlay');
  UPGRADE_DEFS.forEach((def, i) => {
    const cx = 98 + (i % 2) * 546, cy = 136 + Math.floor(i / 2) * 124, lvl = world.upgradeLevels[def.id] || 0, maxed = lvl >= def.maxLevel, cost = upgradeCost(def, lvl), canBuy = docked && !maxed && world.credits >= cost;
    cardBox(ctx, cx, cy, 524, 108, 'rgba(15,24,43,0.92)', maxed ? PALETTE.emerald : canBuy ? PALETTE.brass : PALETTE.panelRule, 4, 1.5);
    drawText(ctx, `${def.category.toUpperCase()} · TIER ${lvl}/${def.maxLevel}`, cx + 16, cy + 24, F_MONO(11), PALETTE.brass);
    drawText(ctx, def.name, cx + 16, cy + 48, F_UI(15.5), PALETTE.ivory);
    drawText(ctx, def.summary, cx + 16, cy + 72, F_UI(12, false), PALETTE.ivoryMuted);
    drawButton(ctx, cx + 356, cy + 60, 152, 34, maxed ? 'MAXED' : docked ? `INSTALL · ${cost} CR` : `DOCK · ${cost} CR`, maxed ? PALETTE.emerald : canBuy ? PALETTE.brassBright : PALETTE.ivoryMuted, buttons, 'buy_upgrade', def.id, canBuy);
  });
  drawText(ctx, atHome ? 'Docked at Aethel — refit or file report for full Return Bonus.' : docked ? 'Cobalt Outpost — refit live; fly to Aethel for full Return Bonus.' : 'Dock at Aethel or Cobalt Outpost to install upgrades.', 98, 562, F_UI(12.5, false), PALETTE.ivoryMuted);
  drawButton(ctx, 98, 586, 310, 42, atHome ? 'FILE REPORT (+FULL RETURN BONUS)' : docked ? 'FILE REPORT (+50% OUTPOST BONUS)' : 'ABORT & FILE EARLY REPORT', atHome ? PALETTE.emerald : docked ? PALETTE.brassBright : PALETTE.coral, buttons, 'finish_expedition', null, atHome);
  drawButton(ctx, 424, 586, 186, 42, 'UNDOCK & FLY [ESC]', PALETTE.teal, buttons, 'close_overlay');
}

function drawCodexOverlay(ctx, world, buttons) {
  ctx.fillStyle = 'rgba(5,9,18,0.92)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 54, 36, VIEW.width - 108, VIEW.height - 72, 0.96);
  drawText(ctx, `FIELD CODEX — RELICS (${world.relicIds.size}/12) & MEDALS (${world.unlockedMedals.size}/16)`, 82, 74, F_UI(20), PALETTE.brassBright);
  drawButton(ctx, VIEW.width - 204, 48, 126, 32, 'CLOSE [L]', PALETTE.brass, buttons, 'close_overlay');

  drawText(ctx, 'SHIP-ALTERING RELICS', 82, 108, F_MONO(11.5), PALETTE.tealGlow);
  RELICS.forEach((rel, i) => {
    const has = world.relicIds.has(rel.id), rx = 82 + (i % 2) * 290, ry = 120 + Math.floor(i / 2) * 86;
    cardBox(ctx, rx, ry, 276, 76, has ? 'rgba(62,198,198,0.14)' : 'rgba(16,24,42,0.65)', has ? PALETTE.teal : PALETTE.panelRule, 4, 1.2);
    drawText(ctx, has ? rel.name : '??? Unrecovered Relic', rx + 12, ry + 22, F_UI(13), has ? PALETTE.brassBright : PALETTE.ivoryMuted);
    drawText(ctx, has ? rel.effectTag : 'Explore surfaces & relays', rx + 12, ry + 41, F_MONO(10), has ? PALETTE.emerald : PALETTE.ivoryMuted);
    if (has) drawText(ctx, truncate(rel.summary, 42), rx + 12, ry + 61, F_UI(10.5, false), PALETTE.ivoryMuted);
  });

  drawText(ctx, 'EXPEDITION MEDALS', 694, 108, F_MONO(11.5), PALETTE.brass);
  getMedalsSummary(world).forEach((m, i) => {
    const mx = 694 + (i % 2) * 260, my = 120 + Math.floor(i / 2) * 64;
    cardBox(ctx, mx, my, 248, 54, m.unlocked ? 'rgba(232,168,73,0.16)' : 'rgba(16,24,42,0.55)', m.unlocked ? PALETTE.brass : PALETTE.panelRule, 4, 1.1);
    drawText(ctx, `${m.unlocked ? '★ ' : '○ '}${m.name}`, mx + 10, my + 21, F_UI(12), m.unlocked ? PALETTE.brassBright : PALETTE.ivoryMuted);
    drawText(ctx, truncate(m.desc, 36), mx + 10, my + 40, F_UI(10.5, false), PALETTE.ivoryMuted);
  });
}

function drawCompleteOverlay(ctx, world, buttons) {
  ctx.fillStyle = 'rgba(5,9,18,0.94)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 40, 30, VIEW.width - 80, VIEW.height - 60, 0.97);
  const out = world.outcome || { reason: 'returned', grade: { letter: 'B', title: 'Chartered Navigator' } }, rx = 648;
  const mapCx = 342, mapCy = 374, mapScale = 236 / GALAXY_RADIUS, labeled = [];
  drawText(ctx, 'FINAL EXPEDITION STAR CHART · FLIGHT LOG', 70, 68, F_MONO(12), PALETTE.brass);
  drawSectorRings(ctx, mapCx, mapCy, mapScale, false);
  drawCurvedFlightPath(ctx, world.flightPath, mapCx, mapCy, mapScale, PALETTE.brassBright, 2.5);
  for (const s of world.galaxy.sites) {
    if (s.hidden) continue;
    ctx.fillStyle = s.dockable ? PALETTE.emerald : s.biome === 'abyssal_core' ? PALETTE.brassBright : s.scanned ? PALETTE.tealGlow : 'rgba(174,179,190,0.3)';
    ctx.beginPath(); ctx.arc(mapCx + s.x * mapScale, mapCy + s.y * mapScale, s.scanned || s.dockable ? 5.2 : 3, 0, Math.PI * 2); ctx.fill();
    if (s.scanned || s.dockable || s.biome === 'abyssal_core') labeled.push(s);
  }
  drawRepelledSiteLabels(ctx, labeled, mapCx, mapCy, mapScale, null);
  const head = out.reason === 'returned' ? `EXPEDITION COMPLETE — ${world.shipClass.name.toUpperCase()} RETURNED` : out.reason === 'outpost' ? `OUTPOST REPORT — ${world.shipClass.name.toUpperCase()} AT COBALT` : 'EXPEDITION CONCLUDED — FRONTIER SIGNAL LOST';
  drawText(ctx, head, rx, 70, F_MONO(12), out.reason === 'returned' ? PALETTE.emerald : out.reason === 'outpost' ? PALETTE.brassBright : PALETTE.coral);
  ctx.fillStyle = 'rgba(232,168,73,0.16)'; ctx.strokeStyle = PALETTE.brassBright; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(rx + 42, 128, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  drawText(ctx, out.grade.letter, rx + 42, 142, F_UI(40), PALETTE.brassBright, 'center');
  drawText(ctx, out.grade.title, rx + 98, 120, F_UI(26), PALETTE.ivory);
  drawText(ctx, `FINAL SCORE: ${world.score.toLocaleString('en-US')}`, rx + 98, 152, F_MONO(22), PALETTE.tealGlow);

  const totalSites = world.galaxy.sites.filter((s) => !s.dockable).length;
  const hullPct = Math.round((world.ship.hull / world.ship.maxHull) * 100);
  [
    ['SITES CHARTED', `${world.stats.sitesCharted} / ${totalSites}`, PALETTE.tealGlow], ['SURFACE SURVEYS', `${world.stats.surfacesSurveyed}`, PALETTE.emerald],
    ['SLINGSHOT WHIPS', `${world.stats.slingshots} (+${world.stats.fuelHarvested} Fuel)`, PALETTE.brassBright], ['RELICS RECOVERED', `${world.relicIds.size} / 12`, PALETTE.violet],
    ['HELIOS CORE', world.coreScanned ? 'CHARTED (+1,200)' : 'UNREACHED', world.coreScanned ? PALETTE.brassBright : PALETTE.ivoryMuted],
    ['HULL & O2 LEFT', `${hullPct}% · ${formatClock(world.timeRemaining)}`, PALETTE.ivory],
  ].forEach(([k, v, col], i) => {
    const mx = rx + (i % 2) * 284, my = 190 + Math.floor(i / 2) * 68;
    cardBox(ctx, mx, my, 270, 56, 'rgba(15,24,43,0.88)', PALETTE.panelRule, 4, 1.2);
    drawText(ctx, k, mx + 14, my + 20, F_MONO(10.5), PALETTE.ivoryMuted);
    drawText(ctx, v, mx + 14, my + 43, F_MONO(16), col);
  });

  const extraMedals = Math.max(0, world.unlockedMedals.size - 6);
  drawText(ctx, `MEDALS EARNED (${world.unlockedMedals.size}/16${extraMedals > 0 ? `, +${extraMedals} MORE` : ''}) & TOP DISCOVERIES`, rx, 418, F_MONO(12), PALETTE.brass);
  getMedalsSummary(world).filter((m) => m.unlocked).slice(0, 6).forEach((m, i) => {
    const bx = rx + (i % 2) * 284, by = 430 + Math.floor(i / 2) * 34;
    cardBox(ctx, bx, by, 270, 26, 'rgba(232,168,73,0.14)', 'rgba(232,168,73,0.48)', 4, 1);
    drawText(ctx, `★ ${m.name}`, bx + 10, by + 17, F_UI(11.5), PALETTE.brassBright);
  });
  world.discoveryLog.slice(0, 2).forEach((l, i) => drawText(ctx, truncate(`[${l.tag}] ${l.title} (${l.site})`, 64), rx, 548 + i * 24, F_MONO(11.5, false), PALETTE.ivoryMuted));
  drawButton(ctx, rx, 608, 268, 44, 'NEW EXPEDITION  [R]', PALETTE.emerald, buttons, 'restart', null, true);
  drawButton(ctx, rx + 284, 608, 270, 44, 'FREE CHARTING MODE', PALETTE.teal, buttons, 'start_free', null, false);
}

function drawSectorRings(ctx, cx, cy, scale, showLabels) {
  for (let i = SECTORS.length - 1; i >= 0; i -= 1) {
    const sec = SECTORS[i];
    ctx.strokeStyle = sec.accent; ctx.globalAlpha = 0.36; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, cy, sec.maxRadius * scale, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    if (showLabels) drawText(ctx, `S-${sec.code} ${sec.rewardMult.toFixed(1)}x`, cx, cy - sec.maxRadius * scale + 13, F_MONO(10), sec.accent, 'center');
  }
}

function drawCurvedFlightPath(ctx, path, cx, cy, scale, color, width) {
  if (!path || path.length < 2) return;
  const pts = path.map((p) => ({ x: cx + p.x * scale, y: cy + p.y * scale }));
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
  }
  ctx.stroke(); ctx.restore();
}

function drawRepelledSiteLabels(ctx, sites, cx, cy, scale, waypointId) {
  ctx.save(); ctx.font = F_UI(10);
  const boxes = sites.map((s) => {
    const ax = cx + s.x * scale, ay = cy + s.y * scale, ang = Math.atan2(ay - cy, ax - cx) || -0.6, push = s.dist < 1100 ? 34 : 24;
    return { site: s, ax, ay, x: ax + Math.cos(ang) * push, y: ay + Math.sin(ang) * push, w: ctx.measureText(s.name).width + 10, h: 15 };
  });
  for (let i = 0; i < 42; i += 1) {
    for (let j = 0; j < boxes.length; j += 1) {
      const a = boxes[j];
      for (let k = j + 1; k < boxes.length; k += 1) {
        const b = boxes[k], dx = a.x - b.x, dy = a.y - b.y;
        const ox = (a.w + b.w) * 0.5 + 6 - Math.abs(dx), oy = (a.h + b.h) * 0.5 + 4 - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (oy < ox) { const sh = (dy >= 0 ? 1 : -1) * oy * 0.55; a.y += sh; b.y -= sh; }
          else { const sh = (dx >= 0 ? 1 : -1) * ox * 0.55; a.x += sh; b.x -= sh; }
        }
      }
      a.x = Math.max(66 + a.w * 0.5, Math.min(622 - a.w * 0.5, a.x)); a.y = Math.max(92, Math.min(654, a.y));
    }
  }
  for (const b of boxes) {
    ctx.strokeStyle = 'rgba(244,236,216,0.32)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(b.ax, b.ay); ctx.lineTo(b.x, b.y); ctx.stroke();
    cardBox(ctx, b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h, 'rgba(7,12,24,0.9)', b.site.id === waypointId ? PALETTE.brassBright : 'rgba(232,168,73,0.25)', 3, 1);
    drawText(ctx, b.site.name, b.x, b.y + 3.5, F_UI(10), b.site.id === waypointId || b.site.biome === 'abyssal_core' ? PALETTE.brassBright : PALETTE.ivory, 'center');
  }
  ctx.restore();
}
