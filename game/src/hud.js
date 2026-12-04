// Celestial Astrolabe HUD: brass-bracketed instrument bezels, calibrated telemetry bars,
// slim context ribbon, Star Chart & Surface Mini-Radar, Discovery Log, and toasts.

import { GALAXY_RADIUS, PALETTE, SCREEN, SECTORS, SHIP_SPEC, VIEW } from './config.js';
import { sectorForDistance } from './galaxy.js';
import { renderOverlayScreen } from './overlays.js';
import { formatClock } from './world.js';
import { clamp, hypot } from './random.js';

export const F_UI = (sz, b = true) => `${b ? 'bold ' : ''}${sz}px "Trebuchet MS",sans-serif`;
export const F_MONO = (sz, b = true) => `${b ? 'bold ' : ''}${sz}px "DejaVu Sans Mono",monospace`;

export function drawText(ctx, text, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function renderHud(ctx, world, audioMuted) {
  const buttons = [];
  if (world.screen === SCREEN.SPACE) drawSpaceHud(ctx, world, audioMuted, buttons);
  else if (world.screen === SCREEN.SURFACE && world.surface) drawSurfaceHud(ctx, world, audioMuted, buttons);
  else renderOverlayScreen(ctx, world, buttons);
  return buttons;
}

function drawSpaceHud(ctx, world, audioMuted, buttons) {
  const ship = world.ship;
  const sec = sectorForDistance(hypot(ship.x, ship.y));

  panelBox(ctx, 18, 16, 344, 162);
  drawText(ctx, world.shipClass.name.toUpperCase(), 32, 37, F_UI(13), PALETTE.brassBright);
  drawText(ctx, `S-${sec.code} · ${sec.name.toUpperCase()}`, 348, 37, F_MONO(11.5), sec.accent, 'right');

  const fuelPct = clamp(ship.fuel / ship.maxFuel, 0, 1), hullPct = clamp(ship.hull / ship.maxHull, 0, 1);
  drawBarGauge(ctx, 32, 47, 316, 18, 'FUEL', `${Math.round(ship.fuel)}/${ship.maxFuel}`, fuelPct, fuelPct < 0.3 ? PALETTE.coral : PALETTE.emerald);
  drawBarGauge(ctx, 32, 72, 316, 18, 'HULL', `${Math.round(ship.hull)}/${ship.maxHull}`, hullPct, hullPct < 0.35 ? PALETTE.crimson : PALETTE.teal);
  const totalSites = world.galaxy.sites.filter((s) => !s.dockable).length;
  [
    [32, 60, 'O2', formatClock(world.timeRemaining), world.timeRemaining < 45 ? PALETTE.coral : PALETTE.ivory],
    [97, 68, 'CREDITS', `${world.credits}`, PALETTE.brassBright],
    [170, 58, 'SITES', `${world.stats.sitesCharted}/${totalSites}`, PALETTE.tealGlow],
    [233, 56, 'RELICS', `${world.relicIds.size}/12`, PALETTE.violet],
    [294, 54, 'SLING', `${world.resonance.toFixed(1)}x`, world.resonance > 1.05 ? PALETTE.emerald : PALETTE.ivoryMuted],
  ].forEach(([cx, cw, lbl, val, col]) => drawStatChip(ctx, cx, 99, cw, 46, lbl, val, col));

  const sub = ship.inStream ? `SLIPSTREAM: ${ship.inStream.name.toUpperCase()} (0 FUEL)` : `PROBES: ${ship.probes}/${ship.maxProbes}  ·  LEADS: ${world.activeLeads.filter((l) => !l.completed).length}`;
  drawText(ctx, sub, 32, 165, F_MONO(10.5), ship.inStream ? PALETTE.brassBright : PALETTE.ivoryMuted);

  const nearby = ship.nearbySite, rx = (VIEW.width - 468) * 0.5;
  panelBox(ctx, rx, 16, 468, nearby ? 44 : 34);
  if (nearby) {
    const depleted = nearby.extractedNodeIds && nearby.extractedNodeIds.size >= 5;
    const pr = nearby.dockable ? `DOCK RANGE: ${nearby.name.toUpperCase()} — [E] REFIT & RESUPPLY` : nearby.landable ? (depleted ? `SURFACE DEPLETED: ${nearby.name.toUpperCase()} — ALL CORES EXTRACTED` : `ORBIT LOCKED: ${nearby.name.toUpperCase()} — [E] DEPLOY AEGIS ROVER`) : `GRAVITY WELL: ${nearby.name.toUpperCase()} — SKIM RING FOR FUEL`;
    drawText(ctx, pr, VIEW.width * 0.5, 35, F_MONO(11.5), PALETTE.emerald, 'center');
    drawText(ctx, truncate(nearby.lore, 66), VIEW.width * 0.5, 51, F_UI(11, false), PALETTE.ivoryMuted, 'center');
  } else {
    const lead = world.activeLeads.find((l) => !l.completed);
    const goal = world.coreScanned ? 'HELIOS HEART CHARTED · RETURN CORRIDOR ACTIVE → DOCK AT AETHEL' : lead ? `TRIANGULATED LEAD: ${lead.targetName.toUpperCase()} (+${lead.bonusCredits} CR)` : `GOAL: CHART ${SHIP_SPEC.chartGoalSites}+ SITES OR HELIOS HEART (${world.stats.sitesCharted}/${SHIP_SPEC.chartGoalSites}) · SKIM RINGS`;
    drawText(ctx, goal, VIEW.width * 0.5, 37, F_MONO(11.5), world.coreScanned ? PALETTE.emerald : PALETTE.brassBright, 'center');
  }

  drawDiscoveryLogPanel(ctx, world, VIEW.width - 362, 16, 344, 178);
  if (world.activeToast) drawDiscoveryToast(ctx, world.activeToast);
  drawStarChartMinimap(ctx, world, 18, VIEW.height - 204, 186, 186);

  const barY = VIEW.height - 46;
  const actions = [
    ['[SPACE] SCAN', 'scan', PALETTE.teal, 118], [`[Q] PROBE (${ship.probes})`, 'probe', PALETTE.tealGlow, 122],
    [nearby && nearby.dockable ? '[E] DOCK' : '[E] LAND', 'interact', nearby ? PALETTE.emerald : PALETTE.ivoryMuted, 98],
    ['[TAB] ATLAS', 'toggle_map', PALETTE.brass, 112], ['[U] REFIT', 'toggle_refit', PALETTE.brassBright, 92],
    ['[L] CODEX', 'toggle_codex', PALETTE.violet, 96], [audioMuted ? '[M] MUTE' : '[M] AUDIO', 'toggle_mute', PALETTE.ivoryMuted, 92],
  ];
  let bx = VIEW.width - 18 - actions.reduce((s, a) => s + a[3] + 7, -7);
  for (const [lbl, act, acc, w] of actions) {
    drawButton(ctx, bx, barY, w, 30, lbl, acc, buttons, act);
    bx += w + 7;
  }

  const hint = 'WASD / L-CLICK THRUST · R-CLICK SCAN';
  ctx.font = F_MONO(10.5);
  const hw = ctx.measureText(hint).width + 18;
  cardBox(ctx, 214, barY + 3, hw, 24, 'rgba(9,15,29,0.84)', PALETTE.panelRule, 4, 1);
  drawText(ctx, hint, 223, barY + 18, F_MONO(10.5), PALETTE.ivoryMuted);
}

function drawSurfaceHud(ctx, world, audioMuted, buttons) {
  const s = world.surface, r = s.rover, o2Pct = clamp(r.oxygen / r.maxOxygen, 0, 1);
  panelBox(ctx, 18, 16, 354, 134);
  drawText(ctx, `AEGIS ROVER · ${s.site.name.toUpperCase()}`, 32, 36, F_UI(13), PALETTE.brassBright);
  drawText(ctx, s.site.biomeLabel.toUpperCase(), 32, 51, F_MONO(10.5), PALETTE.tealGlow);
  drawBarGauge(ctx, 32, 60, 326, 18, 'ROVER O2', `${Math.round(r.oxygen)}%`, o2Pct, o2Pct < 0.28 ? PALETTE.coral : PALETTE.teal);
  drawBarGauge(ctx, 32, 84, 326, 18, 'SHIP FUEL', `${Math.round(world.ship.fuel)}/${world.ship.maxFuel}`, clamp(world.ship.fuel / world.ship.maxFuel, 0, 1), PALETTE.emerald);
  drawText(ctx, `UNBANKED HAUL: +${s.haul.credits} CR · +${s.haul.fuel} FUEL · ${s.extractedCount}/${s.nodes.length}`, 32, 122, F_MONO(11), PALETTE.ivory);
  drawText(ctx, s.nearLander ? 'IN LANDER ZONE · PRESS [E] TO BANK & LAUNCH' : 'RETURN TO LANDER PAD [E] TO BANK HAUL', 32, 139, F_MONO(10.5), s.nearLander ? PALETTE.emerald : PALETTE.brass);
  panelBox(ctx, 394, 16, 492, 40);
  drawText(ctx, `PLANETARY SURFACE SURVEY — ${s.site.name.toUpperCase()}`, VIEW.width * 0.5, 33, F_UI(12.5), PALETTE.ivory, 'center');
  const sub = s.returnHintTimer > 0 ? 'DRIVE BACK TO LANDER PAD BEFORE LAUNCHING TO ORBIT!' : s.nearLander ? 'AT LANDER PAD (O2 RECHARGING) · PRESS [E] TO LAUNCH TO ORBIT' : 'WASD DRIVE · CLICK/F CORE DRILL · [SPACE] SONAR PING · RETURN TO LANDER';
  drawText(ctx, sub, VIEW.width * 0.5, 49, F_MONO(10.5), s.returnHintTimer > 0 ? PALETTE.coral : s.nearLander ? PALETTE.emerald : PALETTE.brassBright, 'center');

  drawDiscoveryLogPanel(ctx, world, VIEW.width - 362, 16, 344, 152);
  if (world.activeToast) drawDiscoveryToast(ctx, world.activeToast);
  drawSurfaceRadar(ctx, s, 18, VIEW.height - 178, 176, 120);

  const barY = VIEW.height - 46;
  drawButton(ctx, 18, barY, 134, 30, '[SPACE] PING', PALETTE.teal, buttons, 'scan');
  drawButton(ctx, 160, barY, 198, 30, s.nearLander ? '[E] BANK & ORBIT' : '[E] LANDER REQUIRED', s.nearLander ? PALETTE.emerald : PALETTE.ivoryMuted, buttons, 'interact');
  drawButton(ctx, VIEW.width - 118, barY, 100, 30, audioMuted ? '[M] MUTE' : '[M] AUDIO', PALETTE.ivoryMuted, buttons, 'toggle_mute');
}

function drawSurfaceRadar(ctx, s, x, y, w, h) {
  panelBox(ctx, x, y, w, h, 0.92);
  drawText(ctx, 'SURFACE RADAR', x + 10, y + 15, F_MONO(10), PALETTE.brass);
  const rx = x + 10, ry = y + 22, rw = w - 20, rh = h - 30, sx = rw / s.width, sy = rh / s.height;
  ctx.fillStyle = 'rgba(18,34,52,0.72)'; ctx.strokeStyle = PALETTE.panelRule; ctx.fillRect(rx, ry, rw, rh); ctx.strokeRect(rx, ry, rw, rh);
  dot(ctx, rx + s.lander.x * sx, ry + s.lander.y * sy, 4.2, PALETTE.emerald);
  for (const n of s.nodes) if (!n.extracted && n.revealed) dot(ctx, rx + n.x * sx, ry + n.y * sy, n.kind === 'relic' ? 3.8 : 2.8, n.color);
  dot(ctx, rx + s.rover.x * sx, ry + s.rover.y * sy, 3.6, '#ffffff');
}

export function drawDiscoveryLogPanel(ctx, world, x, y, w, h) {
  panelBox(ctx, x, y, w, h);
  drawText(ctx, 'FIELD DISCOVERY LOG', x + 14, y + 22, F_UI(12), PALETTE.brass);
  drawText(ctx, `SCORE ${world.score}`, x + w - 14, y + 22, F_MONO(11), PALETTE.ivoryMuted, 'right');
  ctx.strokeStyle = PALETTE.panelRule; ctx.beginPath(); ctx.moveTo(x + 12, y + 30); ctx.lineTo(x + w - 12, y + 30); ctx.stroke();
  world.discoveryLog.slice(0, h >= 170 ? 4 : 3).forEach((e, i) => {
    const ry = y + 48 + i * 33;
    ctx.fillStyle = e.accent || PALETTE.teal; ctx.beginPath(); ctx.roundRect(x + 12, ry - 11, 48, 15, 3); ctx.fill();
    drawText(ctx, e.tag.slice(0, 6), x + 36, ry, F_MONO(9.5), '#060a16', 'center');
    drawText(ctx, truncate(e.title, 33), x + 68, ry, F_UI(11.5), PALETTE.ivory);
    drawText(ctx, truncate(e.detail, 39), x + 68, ry + 13, F_MONO(10.5, false), PALETTE.ivoryMuted);
  });
}

function drawDiscoveryToast(ctx, toast) {
  const w = 492, h = 76, x = (VIEW.width - w) * 0.5, y = VIEW.height - 134;
  ctx.save();
  ctx.globalAlpha = clamp(toast.timer < 0.7 ? toast.timer / 0.7 : 1, 0, 1);
  panelBox(ctx, x, y, w, h, 0.96, toast.accent || PALETTE.teal);
  ctx.fillStyle = toast.accent || PALETTE.teal;
  ctx.fillRect(x + 2, y + 2, 6, h - 4);
  drawText(ctx, `${toast.tag} · ${toast.site.toUpperCase()}`, x + 20, y + 22, F_MONO(11), toast.accent || PALETTE.teal);
  drawText(ctx, truncate(toast.title, 34), x + 20, y + 44, F_UI(17), PALETTE.ivory);
  drawText(ctx, truncate(toast.subtext, 56), x + 20, y + 63, F_MONO(11), PALETTE.brassBright);
  if (toast.credits > 0) drawText(ctx, `+${toast.credits} CR`, x + w - 16, y + 36, F_MONO(15), PALETTE.emerald, 'right');
  ctx.restore();
}

export function drawStarChartMinimap(ctx, world, x, y, w, h) {
  panelBox(ctx, x, y, w, h, 0.96);
  const cx = x + w * 0.5, cy = y + h * 0.5 + 4, scale = (w * 0.43) / GALAXY_RADIUS;
  drawText(ctx, 'STAR CHART', x + 10, y + 16, F_MONO(10.5), PALETTE.brass);
  drawText(ctx, '5 SECTORS', x + w - 10, y + 16, F_MONO(10.5), PALETTE.ivoryMuted, 'right');

  for (let i = 0; i < SECTORS.length; i += 1) {
    ctx.strokeStyle = i === 4 ? 'rgba(255,213,132,0.34)' : 'rgba(244,236,216,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, SECTORS[i].maxRadius * scale, 0, Math.PI * 2); ctx.stroke();
  }
  const st = world.galaxy.sites;
  if (world.flightPath.length > 1) {
    ctx.strokeStyle = 'rgba(232,168,73,0.65)'; ctx.lineWidth = 1.5; ctx.beginPath();
    world.flightPath.forEach((p, i) => (i === 0 ? ctx.moveTo(cx + p.x * scale, cy + p.y * scale) : ctx.lineTo(cx + p.x * scale, cy + p.y * scale)));
    ctx.stroke();
  }
  for (const s of st) {
    if (s.hidden) continue;
    const sx = cx + s.x * scale, sy = cy + s.y * scale;
    dot(ctx, sx, sy, s.biome === 'abyssal_core' || s.dockable ? 3.8 : s.rings ? 3.1 : 2.3, s.dockable ? PALETTE.emerald : s.biome === 'abyssal_core' ? PALETTE.brassBright : s.scanned ? PALETTE.tealGlow : s.discovered ? PALETTE.ivory : 'rgba(174,179,190,0.42)');
    if (s.id === world.waypointId) { ctx.strokeStyle = PALETTE.brassBright; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(sx, sy, 6.5, 0, Math.PI * 2); ctx.stroke(); }
  }
  ctx.save(); ctx.translate(cx + world.ship.x * scale, cy + world.ship.y * scale); ctx.rotate(world.ship.angle);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -3.5); ctx.lineTo(-4, 3.5); ctx.closePath(); ctx.fill(); ctx.restore();
}

export function panelBox(ctx, x, y, w, h, alpha = 0.88, borderColor = PALETTE.panelBorder) {
  ctx.save();
  ctx.fillStyle = `rgba(9,15,29,${alpha})`; ctx.strokeStyle = borderColor; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill(); ctx.stroke();
  const b = 9; ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2; ctx.beginPath();
  for (const [cx, cy, dx, dy] of [[x, y, b, b], [x + w, y, -b, b], [x, y + h, b, -b], [x + w, y + h, -b, -b]]) {
    ctx.moveTo(cx, cy + dy); ctx.lineTo(cx, cy); ctx.lineTo(cx + dx, cy);
  }
  ctx.stroke(); ctx.restore();
}

export function cardBox(ctx, x, y, w, h, fill, stroke, radius = 4, lw = 1.2) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke();
}

function drawBarGauge(ctx, x, y, w, h, label, valueText, ratio, fillColor) {
  ctx.save();
  const bw = 68, tw = w - bw - 6, fw = Math.max(0, Math.round((tw - 2) * clamp(ratio, 0, 1)));
  ctx.fillStyle = 'rgba(244,236,216,0.08)'; ctx.beginPath(); ctx.roundRect(x, y, tw, h, 3); ctx.fill();
  if (fw > 0) { ctx.fillStyle = fillColor; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, fw, h - 2, 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(6,10,22,0.38)'; ctx.lineWidth = 1;
  for (let t = 1; t < 4; t += 1) { const tx = x + Math.round((tw * t) / 4); ctx.beginPath(); ctx.moveTo(tx, y + 1); ctx.lineTo(tx, y + h - 1); ctx.stroke(); }
  drawText(ctx, label, x + 8, y + 13.5, F_MONO(10.5), '#060a16'); drawText(ctx, label, x + 7, y + 12.5, F_MONO(10.5), PALETTE.ivory);
  cardBox(ctx, x + tw + 6, y, bw, h, 'rgba(15,24,42,0.94)', PALETTE.panelRule, 3, 1);
  drawText(ctx, valueText, x + tw + 6 + bw * 0.5, y + 13, F_MONO(10.5), ratio < 0.3 ? fillColor : PALETTE.ivory, 'center');
  ctx.restore();
}

function drawStatChip(ctx, x, y, w, h, label, value, color) {
  cardBox(ctx, x, y, w, h, 'rgba(16,25,44,0.82)', PALETTE.panelRule, 4, 1);
  drawText(ctx, label, x + w * 0.5, y + 15, F_MONO(9), PALETTE.ivoryMuted, 'center');
  drawText(ctx, value, x + w * 0.5, y + 36, F_MONO(14), color, 'center');
}

export function drawButton(ctx, x, y, w, h, label, accent, buttons, action, payload = null, solid = false) {
  cardBox(ctx, x, y, w, h, solid ? accent : 'rgba(11,18,35,0.92)', accent, 4, 1.5);
  drawText(ctx, label, x + w * 0.5, y + h * 0.5 + 4, F_MONO(11.5), solid ? '#060a16' : accent, 'center');
  buttons.push({ x, y, w, h, action, payload });
}

export function truncate(text, maxLen) {
  return !text || text.length <= maxLen ? (text || '') : `${text.slice(0, maxLen - 1)}…`;
}

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
