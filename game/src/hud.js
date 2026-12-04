// Live in-flight and planetary surface HUD: telemetry gauges, Star Chart minimap,
// Field Discovery Log, discovery toasts, and shared UI primitives.

import { GALAXY_RADIUS, PALETTE, SCREEN, SECTORS, VIEW } from './config.js';
import { sectorForDistance } from './galaxy.js';
import { renderOverlayScreen } from './overlays.js';
import { formatClock } from './world.js';
import { clamp, hypot } from './random.js';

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

  panelBox(ctx, 18, 16, 336, 150);
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ISV MERIDIAN-IV', 32, 37);

  ctx.fillStyle = sec.accent;
  ctx.font = 'bold 11.5px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`S-${sec.code} · ${sec.name.toUpperCase()}`, 340, 37);

  const fuelPct = clamp(ship.fuel / ship.maxFuel, 0, 1);
  const hullPct = clamp(ship.hull / ship.maxHull, 0, 1);
  drawBarGauge(ctx, 32, 48, 308, 16, 'FUEL', `${Math.round(ship.fuel)}/${ship.maxFuel}`, fuelPct, fuelPct < 0.24 ? PALETTE.coral : PALETTE.emerald);
  drawBarGauge(ctx, 32, 74, 308, 16, 'HULL', `${Math.round(ship.hull)}/${ship.maxHull}`, hullPct, hullPct < 0.3 ? PALETTE.crimson : PALETTE.teal);

  drawStatChip(ctx, 32, 102, 72, 52, 'O2 TIME', formatClock(world.timeRemaining), world.timeRemaining < 45 ? PALETTE.coral : PALETTE.ivory);
  drawStatChip(ctx, 110, 102, 82, 52, 'CREDITS', `${world.credits}`, PALETTE.brassBright);
  drawStatChip(ctx, 198, 102, 68, 52, 'SITES', `${world.stats.sitesCharted}/22`, PALETTE.tealGlow);
  drawStatChip(ctx, 272, 102, 68, 52, 'SLING', `${world.resonance.toFixed(1)}x`, world.resonance > 1.05 ? PALETTE.emerald : PALETTE.ivoryMuted);

  const nearby = ship.nearbySite;
  const headerW = 472;
  const headerX = (VIEW.width - headerW) * 0.5;
  panelBox(ctx, headerX, 16, headerW, nearby ? 64 : 52);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.fillText('KEPLER DRIFT — SLINGSHOT SURVEY', VIEW.width * 0.5, 36);

  ctx.font = 'bold 11.5px "DejaVu Sans Mono", monospace';
  if (nearby) {
    ctx.fillStyle = PALETTE.emerald;
    const prompt = nearby.dockable
      ? `IN DOCK RANGE: ${nearby.name.toUpperCase()} — PRESS [E] TO REFIT / RETURN`
      : nearby.landable
        ? `ORBIT LOCKED: ${nearby.name.toUpperCase()} — PRESS [E] TO DEPLOY ROVER`
        : `GRAVITY WELL: ${nearby.name.toUpperCase()} — SKIM RING FOR FUEL`;
    ctx.fillText(prompt, VIEW.width * 0.5, 55);
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(nearby.lore, VIEW.width * 0.5, 71);
  } else {
    ctx.fillStyle = PALETTE.ivoryMuted;
    const goalText = world.coreScanned
      ? 'HELIOS HEART CHARTED! RETURN TO WAYSTATION AETHEL TO COMPLETE'
      : `CHART 6+ SITES OR HELIOS HEART (${world.stats.sitesCharted}/6) · SKIM RINGS FOR FUEL`;
    ctx.fillText(goalText, VIEW.width * 0.5, 55);
  }

  drawDiscoveryLogPanel(ctx, world, VIEW.width - 362, 16, 344, 178);
  if (world.activeToast) drawDiscoveryToast(ctx, world.activeToast);
  drawStarChartMinimap(ctx, world, 18, VIEW.height - 204, 186, 186);

  const barY = VIEW.height - 48;
  const actions = [
    { label: '[SPACE] SCAN', action: 'scan', accent: PALETTE.teal, w: 124 },
    { label: nearby && nearby.dockable ? '[E] DOCK' : '[E] LAND', action: 'interact', accent: nearby ? PALETTE.emerald : PALETTE.ivoryMuted, w: 108 },
    { label: '[TAB] STAR MAP', action: 'toggle_map', accent: PALETTE.brass, w: 132 },
    { label: '[U] REFIT', action: 'toggle_refit', accent: PALETTE.brassBright, w: 96 },
    { label: '[L] CODEX', action: 'toggle_codex', accent: PALETTE.violet, w: 100 },
    { label: audioMuted ? '[M] MUTED' : '[M] AUDIO', action: 'toggle_mute', accent: PALETTE.ivoryMuted, w: 98 },
  ];
  let bx = VIEW.width - 18 - actions.reduce((s, a) => s + a.w + 8, -8);
  for (const act of actions) {
    drawButton(ctx, bx, barY, act.w, 32, act.label, act.accent, buttons, act.action);
    bx += act.w + 8;
  }

  ctx.textAlign = 'left';
  ctx.font = '11px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.fillText(`WASD / L-CLICK THRUST · R-CLICK SCAN · RELICS: ${world.relicIds.size}/12`, 216, VIEW.height - 26);
}

function drawSurfaceHud(ctx, world, audioMuted, buttons) {
  const s = world.surface;
  const r = s.rover;

  panelBox(ctx, 18, 12, 356, 124);
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`AEGIS ROVER · ${s.site.name.toUpperCase()}`, 30, 31);

  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = 'bold 10.5px "DejaVu Sans Mono", monospace';
  ctx.fillText(s.site.biomeLabel.toUpperCase(), 30, 46);

  const o2Pct = clamp(r.oxygen / r.maxOxygen, 0, 1);
  const fuelPct = clamp(world.ship.fuel / world.ship.maxFuel, 0, 1);
  drawBarGauge(ctx, 30, 55, 332, 16, 'ROVER O2', `${Math.round(r.oxygen)}%`, o2Pct, o2Pct < 0.25 ? PALETTE.coral : PALETTE.teal);
  drawBarGauge(ctx, 30, 79, 332, 16, 'SHIP FUEL', `${Math.round(world.ship.fuel)}/${world.ship.maxFuel}`, fuelPct, PALETTE.emerald);

  ctx.textAlign = 'left';
  ctx.font = 'bold 11.5px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(`HAUL: +${s.haul.fuel} FUEL · +${s.haul.hull} HULL · +${s.haul.credits} CR · ${s.extractedCount}/${s.nodes.length}`, 30, 118);

  panelBox(ctx, 396, 12, 488, 46);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText(`PLANETARY SURFACE SURVEY — ${s.site.name.toUpperCase()}`, VIEW.width * 0.5, 31);
  ctx.fillStyle = s.nearLander ? PALETTE.emerald : PALETTE.brassBright;
  ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
  ctx.fillText(
    s.nearLander
      ? 'AT LANDER PAD (O2 RECHARGING) · PRESS [E] TO RETURN TO ORBIT'
      : 'WASD DRIVE · CLICK/F CORE DRILL · [SPACE] SONAR PING · [E] EXTRACT',
    VIEW.width * 0.5,
    48,
  );

  drawDiscoveryLogPanel(ctx, world, VIEW.width - 362, 12, 344, 152);
  if (world.activeToast) drawDiscoveryToast(ctx, world.activeToast);

  const barY = VIEW.height - 44;
  drawButton(ctx, 20, barY, 140, 30, '[SPACE] PING', PALETTE.teal, buttons, 'scan');
  drawButton(ctx, 168, barY, 178, 30, '[E] RETURN TO ORBIT', PALETTE.emerald, buttons, 'interact');
  drawButton(ctx, VIEW.width - 122, barY, 102, 30, audioMuted ? '[M] MUTED' : '[M] AUDIO', PALETTE.ivoryMuted, buttons, 'toggle_mute');
}

export function drawDiscoveryLogPanel(ctx, world, x, y, w, h) {
  panelBox(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FIELD DISCOVERY LOG', x + 14, y + 22);

  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${world.score}`, x + w - 14, y + 22);

  ctx.strokeStyle = PALETTE.panelRule;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 30);
  ctx.lineTo(x + w - 12, y + 30);
  ctx.stroke();

  const maxRows = h >= 170 ? 4 : 3;
  const rows = world.discoveryLog.slice(0, maxRows);
  for (let i = 0; i < rows.length; i += 1) {
    const entry = rows[i];
    const ry = y + 48 + i * 33;
    ctx.fillStyle = entry.accent || PALETTE.teal;
    ctx.beginPath();
    ctx.roundRect(x + 12, ry - 11, 48, 15, 3);
    ctx.fill();
    ctx.fillStyle = '#070b17';
    ctx.font = 'bold 9.5px "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(entry.tag.slice(0, 6), x + 36, ry);

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ivory;
    ctx.font = 'bold 11.5px "Trebuchet MS", sans-serif';
    ctx.fillText(truncate(entry.title, 34), x + 68, ry);
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = '10.5px "DejaVu Sans Mono", monospace';
    ctx.fillText(truncate(entry.detail, 40), x + 68, ry + 13);
  }
}

function drawDiscoveryToast(ctx, toast) {
  const w = 470;
  const h = 76;
  const x = (VIEW.width - w) * 0.5;
  const y = VIEW.height - 134;
  ctx.save();
  ctx.globalAlpha = clamp(toast.timer < 0.7 ? toast.timer / 0.7 : 1, 0, 1);
  ctx.fillStyle = 'rgba(10, 17, 32, 0.94)';
  ctx.strokeStyle = toast.accent || PALETTE.teal;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = toast.accent || PALETTE.teal;
  ctx.fillRect(x + 2, y + 2, 6, h - 4);

  ctx.textAlign = 'left';
  ctx.fillStyle = toast.accent || PALETTE.teal;
  ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
  ctx.fillText(`${toast.tag} DISCOVERY · ${toast.site.toUpperCase()}`, x + 20, y + 22);
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.fillText(toast.title, x + 20, y + 44);
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 11.5px "DejaVu Sans Mono", monospace';
  ctx.fillText(toast.subtext, x + 20, y + 63);
  if (toast.credits > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.emerald;
    ctx.font = 'bold 15px "DejaVu Sans Mono", monospace';
    ctx.fillText(`+${toast.credits} CR`, x + w - 16, y + 36);
  }
  ctx.restore();
}

export function drawStarChartMinimap(ctx, world, x, y, w, h) {
  panelBox(ctx, x, y, w, h, 0.98);
  const cx = x + w * 0.5;
  const cy = y + h * 0.5 + 4;
  const scale = (w * 0.43) / GALAXY_RADIUS;

  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 10.5px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('STAR CHART', x + 10, y + 16);
  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.textAlign = 'right';
  ctx.fillText('5 SECTORS', x + w - 10, y + 16);

  for (let i = 0; i < SECTORS.length; i += 1) {
    ctx.strokeStyle = i === 4 ? 'rgba(255, 209, 122, 0.32)' : 'rgba(242, 234, 216, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, SECTORS[i].maxRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (world.flightPath.length > 1) {
    ctx.strokeStyle = 'rgba(232, 168, 73, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < world.flightPath.length; i += 1) {
      const px = cx + world.flightPath[i].x * scale;
      const py = cy + world.flightPath[i].y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  for (const s of world.galaxy.sites) {
    const sx = cx + s.x * scale;
    const sy = cy + s.y * scale;
    ctx.fillStyle = s.dockable ? PALETTE.emerald : s.biome === 'abyssal_core' ? PALETTE.brassBright : s.scanned ? PALETTE.tealGlow : s.discovered ? PALETTE.ivory : 'rgba(183, 179, 168, 0.42)';
    const r = s.biome === 'abyssal_core' || s.dockable ? 3.8 : s.rings ? 3.1 : 2.3;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    if (s.id === world.waypointId) {
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(cx + world.ship.x * scale, cy + world.ship.y * scale);
  ctx.rotate(world.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function panelBox(ctx, x, y, w, h, alpha = 0.86) {
  ctx.save();
  ctx.fillStyle = `rgba(10, 16, 30, ${alpha})`;
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function cardBox(ctx, x, y, w, h, fill, stroke, radius = 6, lw = 1.2) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

function drawBarGauge(ctx, x, y, w, h, label, valueText, ratio, fillColor) {
  ctx.save();
  ctx.fillStyle = 'rgba(242, 234, 216, 0.08)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  const fillW = Math.max(0, Math.round((w - 2) * clamp(ratio, 0, 1)));
  if (fillW > 0) {
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, fillW, h - 2, 3);
    ctx.fill();
  }
  ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#070b17';
  ctx.fillText(label, x + 8, y + 12.5);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(label, x + 7, y + 11.5);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#070b17';
  ctx.fillText(valueText, x + w - 6, y + 12.5);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(valueText, x + w - 7, y + 11.5);
  ctx.restore();
}

function drawStatChip(ctx, x, y, w, h, label, value, color) {
  ctx.save();
  cardBox(ctx, x, y, w, h, 'rgba(18, 28, 48, 0.78)', PALETTE.panelRule, 5, 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.font = 'bold 9.5px "DejaVu Sans Mono", monospace';
  ctx.fillText(label, x + w * 0.5, y + 17);
  ctx.fillStyle = color;
  ctx.font = 'bold 15px "DejaVu Sans Mono", monospace';
  ctx.fillText(value, x + w * 0.5, y + 40);
  ctx.restore();
}

export function drawButton(ctx, x, y, w, h, label, accent, buttons, action, payload = null, solid = false) {
  ctx.save();
  cardBox(ctx, x, y, w, h, solid ? accent : 'rgba(12, 20, 38, 0.9)', accent, 6, 1.6);
  ctx.fillStyle = solid ? '#070b17' : accent;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 4);
  ctx.restore();
  buttons.push({ x, y, w, h, action, payload });
}

export function truncate(text, maxLen) {
  if (!text || text.length <= maxLen) return text || '';
  return `${text.slice(0, maxLen - 1)}…`;
}
