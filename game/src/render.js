// Main viewport renderer for deep-space cartography, orbital gravity/trajectory arcs,
// scan waves, procedural planetary surfaces, and particle feedback.

import { PALETTE, ROVER_SPEC, SCREEN, SECTORS, VIEW } from './config.js';
import { drawLanderPad, drawPlanetRings, drawSurfaceRover, drawSurveyShip, getPlanetSprite } from './sprites.js';
import { clamp, hypot } from './random.js';

export function renderViewport(ctx, world) {
  ctx.save();
  ctx.fillStyle = PALETTE.voidDeep;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  if (world.shake > 0.2) {
    const sx = (Math.random() - 0.5) * world.shake * 1.4;
    const sy = (Math.random() - 0.5) * world.shake * 1.4;
    ctx.translate(sx, sy);
  }

  if (world.screen === SCREEN.SURFACE && world.surface) {
    renderSurfaceView(ctx, world);
  } else {
    renderSpaceView(ctx, world);
  }

  ctx.restore();
}

function renderSpaceView(ctx, world) {
  const cam = world.camera;
  const z = cam.zoom || 1;

  // Deep ink-navy gradient backdrop.
  const bg = ctx.createRadialGradient(VIEW.width * 0.5, VIEW.height * 0.45, 80, VIEW.width * 0.5, VIEW.height * 0.5, 920);
  bg.addColorStop(0, '#101b33');
  bg.addColorStop(0.55, '#0a1122');
  bg.addColorStop(1, '#060a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Parallax starfield layers.
  for (let i = 0; i < world.galaxy.stars.length; i += 1) {
    const st = world.galaxy.stars[i];
    const par = st.layer === 0 ? 0.14 : st.layer === 1 ? 0.3 : 0.52;
    const sx = mod(st.x - cam.x * par, VIEW.width + 80) - 40;
    const sy = mod(st.y - cam.y * par, VIEW.height + 80) - 40;
    const alpha = 0.42 + 0.45 * (0.5 + 0.5 * Math.sin(world.time * 2.1 + st.twinkle));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = st.hue;
    ctx.beginPath();
    ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Enter world camera space.
  ctx.save();
  ctx.translate(VIEW.width * 0.5, VIEW.height * 0.5);
  ctx.scale(z, z);
  ctx.translate(-cam.x, -cam.y);

  // Sector nebula clouds with rich atmospheric color contrast.
  for (let i = 0; i < world.galaxy.nebulae.length; i += 1) {
    const neb = world.galaxy.nebulae[i];
    if (Math.abs(neb.x - cam.x) > 1650 || Math.abs(neb.y - cam.y) > 1150) continue;
    const g = ctx.createRadialGradient(neb.x, neb.y, neb.radius * 0.08, neb.x, neb.y, neb.radius);
    g.addColorStop(0, neb.color);
    g.addColorStop(0.55, hexAlpha(neb.accent, neb.alpha * 0.55));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(0.45, neb.alpha * 1.45);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Astrolabe concentric sector boundary rings & faint cartographic meridian grid.
  ctx.strokeStyle = 'rgba(232, 168, 73, 0.11)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < SECTORS.length; i += 1) {
    const sec = SECTORS[i];
    if (sec.maxRadius <= 0) continue;
    ctx.setLineDash([14, 18]);
    ctx.beginPath();
    ctx.arc(0, 0, sec.maxRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Subtle radial astrolabe spokes from Waystation Aethel.
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.05)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 140, Math.sin(a) * 140);
    ctx.lineTo(Math.cos(a) * 4600, Math.sin(a) * 4600);
    ctx.stroke();
  }

  // Player's charted flight history line.
  if (world.flightPath.length > 1) {
    ctx.strokeStyle = 'rgba(232, 168, 73, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(world.flightPath[0].x, world.flightPath[0].y);
    for (let i = 1; i < world.flightPath.length; i += 1) {
      ctx.lineTo(world.flightPath[i].x, world.flightPath[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Asteroid shoals.
  for (let i = 0; i < world.galaxy.asteroids.length; i += 1) {
    const a = world.galaxy.asteroids[i];
    if (Math.abs(a.x - cam.x) > 1050 || Math.abs(a.y - cam.y) > 750) continue;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = a.rich ? '#4f4656' : '#323a4c';
    ctx.strokeStyle = a.rich ? '#e8a849' : '#65738c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a.verts[0].x, a.verts[0].y);
    for (let v = 1; v < a.verts.length; v += 1) ctx.lineTo(a.verts[v].x, a.verts[v].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Celestial bodies: gravity wells, periapsis slingshot rings, back rings, planet sprite, front rings, labels.
  for (let i = 0; i < world.galaxy.sites.length; i += 1) {
    const site = world.galaxy.sites[i];
    if (Math.abs(site.x - cam.x) > 1300 || Math.abs(site.y - cam.y) > 950) continue;

    // Gravity well faint field circle.
    ctx.strokeStyle = 'rgba(110, 180, 210, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.gravityRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Periapsis slingshot harvest ring (amber dashed when ready, subtle green when cooling).
    if (!site.dockable) {
      const ready = site.slingshotCooldown <= 0;
      const isPredTarget = world.trajectory.slingshotSite && world.trajectory.slingshotSite.id === site.id;
      ctx.strokeStyle = isPredTarget
        ? 'rgba(87, 204, 153, 0.88)'
        : ready
          ? 'rgba(232, 168, 73, 0.45)'
          : 'rgba(87, 204, 153, 0.22)';
      ctx.lineWidth = isPredTarget ? 3.2 : 1.8;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.periapsisRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(87, 204, 153, 0.48)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Back half of planetary rings.
    drawPlanetRings(ctx, site, false);

    // Cached procedural planet texture.
    const sprite = getPlanetSprite(site);
    ctx.drawImage(sprite, site.x - sprite.width * 0.5, site.y - sprite.height * 0.5);

    // Front half of planetary rings.
    drawPlanetRings(ctx, site, true);

    // Orbiting minor moon for scale.
    if (site.hasMoon) {
      const ma = site.orbitPhase + world.time * site.moonSpeed;
      const mx = site.x + Math.cos(ma) * site.moonDist;
      const my = site.y + Math.sin(ma) * site.moonDist * 0.72;
      ctx.fillStyle = '#c8cfd9';
      ctx.beginPath();
      ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ping glow highlight when scanned.
    if (site.pingGlow > 0.02) {
      ctx.strokeStyle = `rgba(122, 240, 232, ${site.pingGlow * 0.9})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 14 + (1 - site.pingGlow) * 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Diegetic cartographic callout tag beneath planet.
    drawSiteCallout(ctx, site, world);
  }

  // Real-time predicted curved trajectory arc (core slingshot visual signifier!).
  drawPredictedTrajectory(ctx, world);

  // Active resonance scan waves & planet echo waves.
  for (let i = 0; i < world.scanWaves.length; i += 1) {
    const w = world.scanWaves[i];
    ctx.strokeStyle = hexAlpha(w.color, w.alpha * 0.85);
    ctx.lineWidth = w.origin === 'ship' ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (w.origin === 'ship') {
      ctx.strokeStyle = hexAlpha('#ffffff', w.alpha * 0.35);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, Math.max(4, w.radius - 10), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Ship drift trail ribbon.
  const trail = world.ship.trail;
  if (trail.length > 2) {
    for (let i = 1; i < trail.length; i += 1) {
      const prev = trail[i - 1];
      const cur = trail[i];
      ctx.strokeStyle = cur.thrust
        ? `rgba(122, 240, 232, ${cur.life * 0.65})`
        : `rgba(232, 168, 73, ${cur.life * 0.38})`;
      ctx.lineWidth = 1.5 + cur.life * 3.2;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(cur.x, cur.y);
      ctx.stroke();
    }
  }

  // Particles.
  for (let i = 0; i < world.particles.length; i += 1) {
    const pt = world.particles[i];
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Player survey ship: ISV Meridian-IV.
  drawSurveyShip(ctx, world.ship, world.time);

  // Floating telemetry popups (+FUEL, +CR, HULL DMG).
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < world.floatingTexts.length; i += 1) {
    const ft = world.floatingTexts[i];
    ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
    ctx.fillStyle = '#070b17';
    ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Edge-of-screen directional compass indicators for waypoint & nearest uncharted world.
  drawEdgeIndicators(ctx, world);
}

function drawSiteCallout(ctx, site, world) {
  const y = site.y + site.radius + (site.rings ? 36 : 26);
  const statusColor = site.dockable
    ? PALETTE.emerald
    : site.scanned
      ? site.surveyedSurface || !site.landable
        ? PALETTE.brass
        : PALETTE.tealGlow
      : PALETTE.ivoryMuted;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  const name = site.name.toUpperCase();
  const tw = ctx.measureText(name).width;

  ctx.fillStyle = 'rgba(7, 11, 23, 0.78)';
  ctx.beginPath();
  ctx.roundRect(site.x - tw * 0.5 - 10, y - 13, tw + 20, 20, 4);
  ctx.fill();

  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(name, site.x, y + 2);

  let sub = site.dockable
    ? 'DOCK · REFIT · RETURN'
    : site.scanned
      ? site.landable && !site.surveyedSurface
        ? `CHARTED · LAND ROVER [E]${site.relic && !world.relicIds.has(site.relic.id) ? ' ★ RELIC' : ''}`
        : `${site.biomeLabel} · SURVEYED`
      : `UNCHARTED · SCAN [SPACE]`;

  ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = statusColor;
  ctx.fillText(sub, site.x, y + 19);
  ctx.restore();
}

function drawPredictedTrajectory(ctx, world) {
  const tr = world.trajectory;
  if (!tr || tr.points.length < 3) return;
  const color = tr.collisionSite
    ? '#e55934'
    : tr.slingshotSite
      ? '#57cc99'
      : '#e8a849';

  ctx.save();
  for (let i = 1; i < tr.points.length; i += 1) {
    const p0 = tr.points[i - 1];
    const p1 = tr.points[i];
    const alpha = (1 - i / tr.points.length) * 0.78;
    ctx.strokeStyle = hexAlpha(color, alpha);
    ctx.lineWidth = tr.slingshotSite ? 3.2 : 2.1;
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  // Callout tag on predicted slingshot periapsis, always placed on the clear upper flank away from ship & labels.
  if (tr.slingshotSite) {
    const s = tr.slingshotSite;
    const shipLeft = world.ship.x < s.x;
    const lx = s.x + (shipLeft ? s.periapsisRadius + 46 : -(s.periapsisRadius + 46));
    const ly = s.y - Math.max(48, s.radius + 18);
    ctx.fillStyle = 'rgba(7, 14, 24, 0.92)';
    ctx.strokeStyle = '#57cc99';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(lx - 86, ly - 13, 172, 24, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#57cc99';
    ctx.font = 'bold 11.5px "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SLINGSHOT LOCK · +FUEL', lx, ly + 3);
  }
  ctx.restore();
}

function drawEdgeIndicators(ctx, world) {
  if (world.screen !== SCREEN.SPACE && world.screen !== SCREEN.TITLE) return;
  const cam = world.camera;
  const z = cam.zoom || 1;

  // Highlight active waypoint, Waystation Aethel, and Helios Heart if off-screen.
  const targets = [];
  const wp = world.galaxy.sites.find((s) => s.id === world.waypointId);
  if (wp) targets.push({ site: wp, label: `WP: ${wp.name}`, color: PALETTE.brassBright });

  const home = world.galaxy.sites[0];
  if (home && (!wp || wp.id !== home.id) && hypot(world.ship.x, world.ship.y) > 950) {
    targets.push({ site: home, label: 'HOME: AETHEL', color: PALETTE.emerald });
  }

  const core = world.galaxy.sites[world.galaxy.sites.length - 1];
  if (core && !world.coreScanned && (!wp || wp.id !== core.id)) {
    targets.push({ site: core, label: 'DEEP CORE: HELIOS HEART', color: PALETTE.violet });
  }

  for (const t of targets) {
    const sx = VIEW.width * 0.5 + (t.site.x - cam.x) * z;
    const sy = VIEW.height * 0.5 + (t.site.y - cam.y) * z;
    if (sx > 60 && sx < VIEW.width - 60 && sy > 70 && sy < VIEW.height - 70) continue;

    const ang = Math.atan2(sy - VIEW.height * 0.5, sx - VIEW.width * 0.5);
    const padX = VIEW.width * 0.5 - 64;
    const padY = VIEW.height * 0.5 - 88;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const scale = Math.min(Math.abs(padX / (cos || 0.0001)), Math.abs(padY / (sin || 0.0001)));
    const ex = VIEW.width * 0.5 + cos * scale;
    let ey = VIEW.height * 0.5 + sin * scale;
    // Keep edge indicators clear of top HUD panels and bottom-left Star Chart minimap.
    if (ex < 260) ey = clamp(ey, 195, VIEW.height - 230);
    else if (ex > VIEW.width - 360) ey = clamp(ey, 215, VIEW.height - 85);
    const distKm = Math.round(hypot(t.site.x - world.ship.x, t.site.y - world.ship.y) / 10);

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
    ctx.textAlign = ex > VIEW.width * 0.5 ? 'right' : 'left';
    const tx = ex + (ex > VIEW.width * 0.5 ? -14 : 14);
    ctx.fillStyle = t.color;
    ctx.fillText(`${t.label} (${distKm}km)`, tx, ey + 4);
    ctx.restore();
  }
}

function renderSurfaceView(ctx, world) {
  const s = world.surface;
  const ox = (VIEW.width - s.width) * 0.5;
  const oy = (VIEW.height - s.height) * 0.5 + 10;

  // Frame surround.
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  ctx.translate(ox, oy);

  // Clip inside planetary survey zone.
  ctx.beginPath();
  ctx.roundRect(0, 0, s.width, s.height, 10);
  ctx.clip();

  // Base planetary regolith.
  ctx.fillStyle = s.arch.surfaceGround;
  ctx.fillRect(0, 0, s.width, s.height);

  // Smooth satellite-shaded terrain regolith cached offscreen per surface session.
  if (!s.terrainCanvas) {
    const tc = document.createElement('canvas');
    tc.width = s.cols;
    tc.height = s.rows;
    const tctx = tc.getContext('2d');
    const img = tctx.createImageData(s.cols, s.rows);
    const gRgb = hexToRgbSimple(s.arch.surfaceGround);
    const rRgb = hexToRgbSimple(s.arch.surfaceRidge);
    for (let i = 0; i < s.grid.length; i += 1) {
      const v = s.grid[i];
      const mix = clamp((v - 0.34) / 0.42, 0, 1);
      // Subtle stepped topographic strata terraces.
      const band = Math.floor(mix * 6) / 6;
      const m = mix * 0.62 + band * 0.38;
      const p = i * 4;
      img.data[p] = Math.round(gRgb[0] * (1 - m) + rRgb[0] * m);
      img.data[p + 1] = Math.round(gRgb[1] * (1 - m) + rRgb[1] * m);
      img.data[p + 2] = Math.round(gRgb[2] * (1 - m) + rRgb[2] * m);
      img.data[p + 3] = 255;
    }
    tctx.putImageData(img, 0, 0);
    s.terrainCanvas = tc;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(s.terrainCanvas, 0, 0, s.width, s.height);

  // Sweeping topographic contour arcs across the survey sector.
  ctx.strokeStyle = hexAlpha(s.arch.surfaceRidge, 0.32);
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 5; k += 1) {
    ctx.beginPath();
    ctx.ellipse(s.width * (0.28 + k * 0.16), s.height * (0.45 + ((k % 2) - 0.5) * 0.28), 110 + k * 34, 70 + k * 24, 0.3 * k, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle topographic grid overlay.
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 80; gx < s.width; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, s.height);
    ctx.stroke();
  }
  for (let gy = 80; gy < s.height; gy += 80) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(s.width, gy);
    ctx.stroke();
  }

  // Directional-lit impact craters with sunlit outer rim and shadowed basin floor.
  for (const cr of s.craters) {
    const cg = ctx.createRadialGradient(cr.x - cr.radius * 0.25, cr.y - cr.radius * 0.25, cr.radius * 0.1, cr.x, cr.y, cr.radius);
    cg.addColorStop(0, 'rgba(6, 10, 20, 0.44)');
    cg.addColorStop(0.78, 'rgba(6, 10, 20, 0.22)');
    cg.addColorStop(1, 'rgba(242, 234, 216, 0.08)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, cr.radius, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit bottom-right inner rim & shadowed top-left lip.
    ctx.strokeStyle = 'rgba(220, 242, 255, 0.28)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, cr.radius, 0.15, Math.PI * 0.85);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(5, 9, 18, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, cr.radius, Math.PI + 0.2, Math.PI * 1.9);
    ctx.stroke();
  }

  // Rover tire tracks.
  for (const tr of s.rover.tracks) {
    ctx.save();
    ctx.translate(tr.x, tr.y);
    ctx.rotate(tr.angle);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.35)';
    ctx.fillRect(-3, -12, 6, 3);
    ctx.fillRect(-3, 9, 6, 3);
    ctx.restore();
  }

  // Thermal / Cryo / Arc hazard vents.
  for (const v of s.vents) {
    ctx.fillStyle = 'rgba(12, 16, 26, 0.72)';
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();

    if (v.warning) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (v.active) {
      const ventGrad = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, v.radius * 1.15);
      const isIce = s.site.biome === 'cryo_moon' || s.site.biome === 'biolum_mire';
      ventGrad.addColorStop(0, isIce ? 'rgba(122, 240, 232, 0.92)' : 'rgba(255, 130, 62, 0.92)');
      ventGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ventGrad;
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(229, 89, 52, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Directional-lit rock formations with cast shadow and sunlit bevel facet.
  for (const b of s.boulders) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(4, 8, 16, 0.48)';
    ctx.beginPath();
    ctx.ellipse(7, 9, b.radius * 1.08, b.radius * 0.78, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(b.rot);
    const rockGrad = ctx.createLinearGradient(-b.radius, -b.radius, b.radius, b.radius);
    rockGrad.addColorStop(0, '#96c2d9');
    rockGrad.addColorStop(0.45, s.arch.surfaceRidge);
    rockGrad.addColorStop(1, '#1b2b3d');
    ctx.fillStyle = rockGrad;
    ctx.strokeStyle = '#0c1524';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < 7; k += 1) {
      const a = (k / 7) * Math.PI * 2;
      const rad = b.radius * (k % 2 === 0 ? 1.0 : 0.76);
      if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner sunlit ridge facet.
    ctx.fillStyle = 'rgba(230, 246, 255, 0.24)';
    ctx.beginPath();
    ctx.moveTo(-b.radius * 0.55, -b.radius * 0.25);
    ctx.lineTo(-b.radius * 0.1, -b.radius * 0.65);
    ctx.lineTo(b.radius * 0.3, -b.radius * 0.15);
    ctx.lineTo(-b.radius * 0.15, b.radius * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Bespoke surface resource nodes: crystal clusters, ore seams, bio-pods, and astrolabe relics.
  for (const n of s.nodes) {
    if (n.extracted) {
      ctx.strokeStyle = 'rgba(242, 234, 216, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    const pulse = 0.6 + 0.4 * Math.sin(n.pulse);
    const g = ctx.createRadialGradient(n.x, n.y, 2, n.x, n.y, 30 + pulse * 10);
    g.addColorStop(0, hexAlpha(n.color, 0.58));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(n.x, n.y);
    if (n.kind === 'fuel') {
      // Triple-spire cryo-fuel crystal cluster.
      const spires = [[-8, 5, -0.35, 16], [7, 5, 0.32, 15], [0, 6, 0, 21]];
      for (const [sx, sy, rot, len] of spires) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.fillStyle = n.color;
        ctx.strokeStyle = '#0c1524';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.lineTo(5, -len * 0.25);
        ctx.lineTo(3, 0);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, -len * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (n.kind === 'alloy') {
      // Metallic hexagonal basalt-alloy vein outcrop.
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        const r = k % 2 === 0 ? 14 : 11;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = n.color;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'relic') {
      // Ancient brass astrolabe relic pedestal with orbiting rings.
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 7, s.time * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Bioluminescent coral/plume specimen cluster.
      for (let k = 0; k < 5; k += 1) {
        const a = (k / 5) * Math.PI * 2 + 0.3;
        ctx.strokeStyle = n.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.stroke();
        ctx.fillStyle = '#e6fffa';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 13, Math.sin(a) * 13, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    if (n.progress > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 22, -Math.PI * 0.5, -Math.PI * 0.5 + (n.progress / 100) * Math.PI * 2);
      ctx.stroke();
    }

    if (n.revealed) {
      ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(n.label).width;
      ctx.fillStyle = 'rgba(7, 11, 23, 0.78)';
      ctx.beginPath();
      ctx.roundRect(n.x - tw * 0.5 - 6, n.y - 34, tw + 12, 16, 3);
      ctx.fill();
      ctx.fillStyle = n.color;
      ctx.fillText(n.label, n.x, n.y - 22);
    }
  }

  // Lander pad, rover, pings, and sparks.
  drawLanderPad(ctx, s.lander, s.time);
  drawSurfaceRover(ctx, s.rover, s.time);

  for (const p of s.pings) {
    ctx.strokeStyle = hexAlpha('#7af0e8', p.alpha * 0.85);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const pt of s.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = clamp(pt.life * 2, 0, 1);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Crisp brass viewport border around surface sector.
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(ox, oy, s.width, s.height, 10);
  ctx.stroke();
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

function hexToRgbSimple(hex) {
  const clean = (hex || '#22384a').replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hexAlpha(hex, alpha) {
  if (!hex || !hex.startsWith('#')) return hex;
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}
