// Full-screen interactive overlays: Title Briefing, 5-Sector Star Atlas,
// Ship Refit Bay, Field Codex (12 Relics & 16 Medals), and Expedition Debrief.

import { GALAXY_RADIUS, GAME_MODES, PALETTE, SCREEN, SECTORS, VIEW } from './config.js';
import { RELICS } from './catalog.js';
import { UPGRADE_DEFS, upgradeCost } from './upgrades.js';
import { cardBox, drawButton, drawStarChartMinimap, panelBox, truncate } from './hud.js';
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
  const x = 44;
  const y = 52;
  const w = 472;
  const h = 592;
  panelBox(ctx, x, y, w, h, 0.92);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText('HELIOS FRONTIER SURVEY CORPS · 5 SECTORS · 24 SITES', x + 28, y + 36);
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = 'bold 42px "Trebuchet MS", sans-serif';
  ctx.fillText('KEPLER DRIFT', x + 26, y + 86);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.fillText('The Slingshot Survey', x + 28, y + 114);

  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillText('Skim planet gravity wells to harvest fuel & build scan resonance.', x + 28, y + 150);
  ctx.fillText('Deploy the Aegis rover on alien surfaces to unearth ship relics.', x + 28, y + 172);
  ctx.fillText('Chart the outer sectors or Helios Heart, then dock home.', x + 28, y + 194);

  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText('SELECT CHARTER MODE', x + 28, y + 234);

  for (let i = 0; i < GAME_MODES.length; i += 1) {
    const m = GAME_MODES[i];
    const my = y + 248 + i * 68;
    const sel = world.mode.id === m.id;
    cardBox(ctx, x + 28, my, w - 56, 58, sel ? 'rgba(62, 198, 198, 0.16)' : 'rgba(18, 28, 48, 0.72)', sel ? PALETTE.teal : PALETTE.panelRule, 6, sel ? 2 : 1.2);
    ctx.fillStyle = sel ? PALETTE.tealGlow : PALETTE.ivory;
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.fillText(m.label, x + 42, my + 22);
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillText(m.summary, x + 42, my + 42);
    buttons.push({ x: x + 28, y: my, w: w - 56, h: 58, action: 'select_mode', payload: m.id });
  }

  drawButton(ctx, x + 28, y + 468, w - 56, 48, 'LAUNCH EXPEDITION  [ENTER]', PALETTE.emerald, buttons, 'launch', null, true);
  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.font = '11.5px "DejaVu Sans Mono", monospace';
  ctx.fillText('FLIGHT: WASD / Arrows / Click · SCAN: Space / R-Click', x + 28, y + 544);
  ctx.fillText('ROVER & DOCK: E · STAR MAP: Tab · REFIT: U · CODEX: L', x + 28, y + 566);

  drawStarChartMinimap(ctx, world, VIEW.width - 210, VIEW.height - 208, 186, 186);
}

function drawStarMapOverlay(ctx, world, buttons) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.9)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 44, 34, VIEW.width - 88, VIEW.height - 68, 0.95);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('CARTOGRAPHIC STAR ATLAS — CLICK ANY SITE TO SET WAYPOINT', 72, 72);
  drawButton(ctx, VIEW.width - 200, 48, 134, 32, 'CLOSE [TAB]', PALETTE.brass, buttons, 'close_overlay');

  const cx = 460;
  const cy = 382;
  const scale = 278 / GALAXY_RADIUS;

  for (let i = SECTORS.length - 1; i >= 0; i -= 1) {
    const sec = SECTORS[i];
    ctx.strokeStyle = sec.accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, sec.maxRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = sec.accent;
    ctx.font = 'bold 10.5px "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`S-${sec.code} ${sec.rewardMult.toFixed(1)}x`, cx, cy - sec.maxRadius * scale + 14);
  }

  if (world.flightPath.length > 1) {
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 2;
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
    const isWp = s.id === world.waypointId;
    ctx.fillStyle = s.dockable ? PALETTE.emerald : s.biome === 'abyssal_core' ? PALETTE.brassBright : s.scanned ? PALETTE.tealGlow : PALETTE.ivoryMuted;
    ctx.beginPath();
    ctx.arc(sx, sy, s.rings || s.dockable || s.biome === 'abyssal_core' ? 6.2 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (isWp) {
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = isWp ? PALETTE.brassBright : PALETTE.ivory;
    ctx.font = '10.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(s.name, sx + 9, sy + 3);
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + world.ship.x * scale, cy + world.ship.y * scale, 5, 0, Math.PI * 2);
  ctx.fill();

  const wp = world.galaxy.sites.find((s) => s.id === world.waypointId) || world.galaxy.sites[0];
  const rx = 810;
  panelBox(ctx, rx, 102, 398, 250, 0.8);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText(`WAYPOINT DOSSIER · SECTOR ${SECTORS[wp.sector].code}`, rx + 18, 128);
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText(wp.name, rx + 18, 158);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText(`${wp.biomeLabel} · ${wp.landable ? 'ROVER LANDABLE' : wp.dockable ? 'ORBITAL DOCK' : 'SLINGSHOT WELL'}`, rx + 18, 182);
  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(wp.lore, rx + 18, 212);

  const distKm = Math.round(hypot(wp.x - world.ship.x, wp.y - world.ship.y) / 10);
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText(`DISTANCE: ${distKm} km`, rx + 18, 248);
  ctx.fillText(`ORBITAL SCAN: ${wp.scanned ? 'COMPLETE' : 'PENDING'}`, rx + 18, 270);
  ctx.fillText(`SURFACE SURVEY: ${wp.landable ? (wp.surveyedSurface ? 'COMPLETE' : 'AVAILABLE') : 'N/A'}`, rx + 18, 292);
  ctx.fillText(`RELIC SIGNAL: ${wp.relic ? (world.relicIds.has(wp.relic.id) ? 'RECOVERED' : 'DETECTED ★') : 'NONE'}`, rx + 18, 314);

  panelBox(ctx, rx, 372, 398, 286, 0.8);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillText('FRONTIER SECTORS (RISK & PAYOUT)', rx + 18, 398);
  for (let i = 0; i < SECTORS.length; i += 1) {
    const sec = SECTORS[i];
    const sy = 428 + i * 44;
    ctx.fillStyle = sec.accent;
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`Sector ${sec.code}: ${sec.name} (${sec.rewardMult.toFixed(1)}x)`, rx + 18, sy);
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = '11.5px "Trebuchet MS", sans-serif';
    ctx.fillText(sec.subtitle, rx + 18, sy + 17);
  }
}

function drawRefitOverlay(ctx, world, buttons) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 72, 46, VIEW.width - 144, VIEW.height - 92, 0.96);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText('ISV MERIDIAN-IV — SHIP REFIT & WAYSTATION BAY', 102, 88);
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = 'bold 14px "DejaVu Sans Mono", monospace';
  ctx.fillText(`AVAILABLE CREDITS: ${world.credits} CR   ·   RELICS: ${world.relicIds.size}/12   ·   SITES: ${world.stats.sitesCharted}/22`, 102, 114);
  drawButton(ctx, VIEW.width - 236, 62, 134, 34, 'RESUME [U]', PALETTE.teal, buttons, 'close_overlay');

  for (let i = 0; i < UPGRADE_DEFS.length; i += 1) {
    const def = UPGRADE_DEFS[i];
    const cx = 102 + (i % 2) * 545;
    const cy = 142 + Math.floor(i / 2) * 126;
    const lvl = world.upgradeLevels[def.id] || 0;
    const maxed = lvl >= def.maxLevel;
    const cost = upgradeCost(def, lvl);
    const canBuy = !maxed && world.credits >= cost;

    cardBox(ctx, cx, cy, 522, 110, 'rgba(16, 26, 46, 0.9)', maxed ? PALETTE.emerald : canBuy ? PALETTE.brass : PALETTE.panelRule, 8, 1.6);
    ctx.fillStyle = PALETTE.brass;
    ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${def.category.toUpperCase()} · TIER ${lvl}/${def.maxLevel}`, cx + 16, cy + 24);
    ctx.fillStyle = PALETTE.ivory;
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.fillText(def.name, cx + 16, cy + 48);
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = '12.5px "Trebuchet MS", sans-serif';
    ctx.fillText(def.summary, cx + 16, cy + 72);
    drawButton(ctx, cx + 356, cy + 62, 150, 34, maxed ? 'MAXED' : `INSTALL · ${cost} CR`, maxed ? PALETTE.emerald : canBuy ? PALETTE.brassBright : PALETTE.ivoryMuted, buttons, 'buy_upgrade', def.id, canBuy);
  }

  const atHome = world.ship.nearbySite && world.ship.nearbySite.id === 'aethel_station';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ivoryMuted;
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(
    atHome ? 'Docked at Waystation Aethel — conclude your expedition now to claim Return & Time Bonuses.' : 'Return to Waystation Aethel (Sector I center) to refuel free and bank your full Return Bonus.',
    102,
    570,
  );
  drawButton(ctx, 102, 594, 280, 40, 'CONCLUDE & FILE EXPEDITION REPORT', PALETTE.emerald, buttons, 'finish_expedition', null, true);
  drawButton(ctx, 400, 594, 180, 40, 'UNDOCK & FLY [ESC]', PALETTE.teal, buttons, 'close_overlay');
}

function drawCodexOverlay(ctx, world, buttons) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.9)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 56, 38, VIEW.width - 112, VIEW.height - 76, 0.96);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.fillText(`FIELD CODEX — RELICS (${world.relicIds.size}/12) & MEDALS (${world.unlockedMedals.size}/16)`, 84, 78);
  drawButton(ctx, VIEW.width - 208, 52, 128, 32, 'CLOSE [L]', PALETTE.brass, buttons, 'close_overlay');

  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText('SHIP-ALTERING RELICS', 84, 112);

  for (let i = 0; i < RELICS.length; i += 1) {
    const rel = RELICS[i];
    const has = world.relicIds.has(rel.id);
    const rx = 84 + (i % 2) * 290;
    const ry = 124 + Math.floor(i / 2) * 86;
    cardBox(ctx, rx, ry, 276, 76, has ? 'rgba(62, 198, 198, 0.14)' : 'rgba(18, 26, 44, 0.65)', has ? PALETTE.teal : PALETTE.panelRule, 6, 1.2);
    ctx.fillStyle = has ? PALETTE.brassBright : PALETTE.ivoryMuted;
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillText(has ? rel.name : '??? Unrecovered Relic', rx + 12, ry + 22);
    ctx.fillStyle = has ? PALETTE.emerald : PALETTE.ivoryMuted;
    ctx.font = 'bold 10.5px "DejaVu Sans Mono", monospace';
    ctx.fillText(has ? rel.effectTag : 'Explore planetary surfaces & relays', rx + 12, ry + 41);
    if (has) {
      ctx.fillStyle = PALETTE.ivoryMuted;
      ctx.font = '11px "Trebuchet MS", sans-serif';
      ctx.fillText(truncate(rel.summary, 42), rx + 12, ry + 61);
    }
  }

  const medals = getMedalsSummary(world);
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText('EXPEDITION MEDALS', 694, 112);

  for (let i = 0; i < medals.length; i += 1) {
    const m = medals[i];
    const mx = 694 + (i % 2) * 260;
    const my = 124 + Math.floor(i / 2) * 64;
    cardBox(ctx, mx, my, 248, 54, m.unlocked ? 'rgba(232, 168, 73, 0.16)' : 'rgba(18, 26, 44, 0.55)', m.unlocked ? PALETTE.brass : PALETTE.panelRule, 5, 1.1);
    ctx.fillStyle = m.unlocked ? PALETTE.brassBright : PALETTE.ivoryMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`${m.unlocked ? '★ ' : '○ '}${m.name}`, mx + 10, my + 21);
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = '10.5px "Trebuchet MS", sans-serif';
    ctx.fillText(truncate(m.desc, 36), mx + 10, my + 40);
  }
}

function drawCompleteOverlay(ctx, world, buttons) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.92)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panelBox(ctx, 44, 34, VIEW.width - 88, VIEW.height - 68, 0.96);

  const out = world.outcome || { reason: 'returned', grade: { letter: 'B', title: 'Chartered Navigator' } };
  const mapCx = 350;
  const mapCy = 374;
  const mapScale = 248 / GALAXY_RADIUS;

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText('FINAL EXPEDITION STAR CHART · FLIGHT LOG', 76, 74);

  for (let i = SECTORS.length - 1; i >= 0; i -= 1) {
    ctx.strokeStyle = SECTORS[i].accent;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mapCx, mapCy, SECTORS[i].maxRadius * mapScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (world.flightPath.length > 1) {
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < world.flightPath.length; i += 1) {
      const px = mapCx + world.flightPath[i].x * mapScale;
      const py = mapCy + world.flightPath[i].y * mapScale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const labelOffsets = {
    aethel_station: [-8, 13, 'right'],
    vespera: [-8, -6, 'right'],
    cryo_nereid: [-8, -5, 'right'],
    saffron_v: [9, -5, 'left'],
    halcyon: [-6, 14, 'right'],
    cinder_spire: [-8, 14, 'right'],
    pelagia: [10, 12, 'left'],
    orrery_isle: [-8, -4, 'right'],
    cerulean_ix: [9, -5, 'left'],
  };

  for (const s of world.galaxy.sites) {
    const sx = mapCx + s.x * mapScale;
    const sy = mapCy + s.y * mapScale;
    ctx.fillStyle = s.dockable ? PALETTE.emerald : s.biome === 'abyssal_core' ? PALETTE.brassBright : s.scanned ? PALETTE.tealGlow : 'rgba(183, 179, 168, 0.32)';
    ctx.beginPath();
    ctx.arc(sx, sy, s.scanned || s.dockable ? 5.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (s.scanned || s.dockable || s.biome === 'abyssal_core') {
      ctx.fillStyle = PALETTE.ivory;
      ctx.font = '10px "Trebuchet MS", sans-serif';
      const cfg = labelOffsets[s.id];
      if (cfg) {
        ctx.textAlign = cfg[2];
        ctx.fillText(s.name, sx + cfg[0], sy + cfg[1]);
      } else {
        ctx.textAlign = sx < mapCx ? 'right' : 'left';
        ctx.fillText(s.name, sx + (sx < mapCx ? -8 : 8), sy + 3);
      }
    }
  }

  const rx = 648;
  ctx.textAlign = 'left';
  ctx.fillStyle = out.reason === 'returned' ? PALETTE.emerald : PALETTE.coral;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText(out.reason === 'returned' ? 'EXPEDITION COMPLETE — SAFE RETURN TO AETHEL' : 'EXPEDITION CONCLUDED — FRONTIER SIGNAL LOST', rx, 76);

  ctx.fillStyle = 'rgba(232, 168, 73, 0.16)';
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(rx + 42, 134, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
  ctx.fillText(out.grade.letter, rx + 42, 148);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText(out.grade.title, rx + 98, 126);
  ctx.fillStyle = PALETTE.tealGlow;
  ctx.font = 'bold 22px "DejaVu Sans Mono", monospace';
  ctx.fillText(`FINAL SCORE: ${world.score.toLocaleString('en-US')}`, rx + 98, 158);

  const metrics = [
    ['SITES CHARTED', `${world.stats.sitesCharted} / 22`, PALETTE.tealGlow],
    ['SURFACE SURVEYS', `${world.stats.surfacesSurveyed}`, PALETTE.emerald],
    ['SLINGSHOT WHIPS', `${world.stats.slingshots} (+${world.stats.fuelHarvested} Fuel)`, PALETTE.brassBright],
    ['RELICS RECOVERED', `${world.relicIds.size} / 12`, PALETTE.violet],
    ['HELIOS CORE', world.coreScanned ? 'CHARTED (+1,200)' : 'UNREACHED', world.coreScanned ? PALETTE.brassBright : PALETTE.ivoryMuted],
    ['HULL & O2 LEFT', `${Math.round(world.ship.hull)}% · ${formatClock(world.timeRemaining)}`, PALETTE.ivory],
  ];
  for (let i = 0; i < metrics.length; i += 1) {
    const mx = rx + (i % 2) * 282;
    const my = 196 + Math.floor(i / 2) * 68;
    cardBox(ctx, mx, my, 268, 56, 'rgba(16, 26, 46, 0.85)', PALETTE.panelRule, 6, 1.2);
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = 'bold 10.5px "DejaVu Sans Mono", monospace';
    ctx.fillText(metrics[i][0], mx + 14, my + 20);
    ctx.fillStyle = metrics[i][2];
    ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
    ctx.fillText(metrics[i][1], mx + 14, my + 43);
  }

  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText(`MEDALS EARNED (${world.unlockedMedals.size}/16) & TOP DISCOVERIES`, rx, 424);

  const unlockedList = getMedalsSummary(world).filter((m) => m.unlocked).slice(0, 6);
  for (let i = 0; i < unlockedList.length; i += 1) {
    const bx = rx + (i % 2) * 282;
    const by = 436 + Math.floor(i / 2) * 34;
    cardBox(ctx, bx, by, 268, 26, 'rgba(232, 168, 73, 0.14)', 'rgba(232, 168, 73, 0.45)', 4, 1);
    ctx.fillStyle = PALETTE.brassBright;
    ctx.font = 'bold 11.5px "Trebuchet MS", sans-serif';
    ctx.fillText(`★ ${unlockedList[i].name}`, bx + 10, by + 17);
  }

  const topLogs = world.discoveryLog.slice(0, 2);
  for (let i = 0; i < topLogs.length; i += 1) {
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.font = '12px "DejaVu Sans Mono", monospace';
    ctx.fillText(`[${topLogs[i].tag}] ${topLogs[i].title} (${topLogs[i].site})`, rx, 552 + i * 24);
  }

  drawButton(ctx, rx, 608, 264, 44, 'NEW EXPEDITION  [R]', PALETTE.emerald, buttons, 'restart', null, true);
  drawButton(ctx, rx + 280, 608, 268, 44, 'FREE CHARTING MODE', PALETTE.teal, buttons, 'start_free', null, false);
}
