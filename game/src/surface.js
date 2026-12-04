// Planetary surface rover expedition: full-bleed procedural terrain with recessed craters,
// iconic biome landmarks, 6-wheeled Aegis rover, core-drill extraction, and Lander return stakes.

import { ROVER_SPEC, SECTORS } from './config.js';
import { BIOME_ARCHETYPES } from './catalog.js';
import { clamp, createRng, hypot, randRange } from './random.js';

export function createSurfaceSession(site, world) {
  const rng = createRng(site.seed * 31 + 17);
  const arch = BIOME_ARCHETYPES[site.biome] || BIOME_ARCHETYPES.salt_desert;
  const width = ROVER_SPEC.worldWidth, height = ROVER_SPEC.worldHeight;
  const lander = { x: 290, y: height * 0.52, radius: 44 };
  const rover = { x: lander.x + 92, y: lander.y, vx: 0, vy: 0, angle: 0, aimAngle: 0, oxygen: ROVER_SPEC.maxOxygen, maxOxygen: ROVER_SPEC.maxOxygen, drilling: false, drillTarget: null, wheelPhase: 0, tracks: [], trackTimer: 0 };

  const craters = [];
  for (let i = 0; i < 36 && craters.length < 11; i += 1) {
    const cx = randRange(rng, 140, width - 140), cy = randRange(rng, 120, height - 120), radius = randRange(rng, 38, 78);
    if (hypot(cx - lander.x, cy - lander.y) < radius + 115 || craters.some((c) => hypot(cx - c.x, cy - c.y) < radius + c.radius + 36)) continue;
    craters.push({ x: cx, y: cy, radius });
  }

  const landmark = { kind: arch.landmark || 'obelisk', x: width * 0.67 + randRange(rng, -50, 50), y: height * 0.38 + randRange(rng, -40, 40), radius: 52, rot: randRange(rng, -0.35, 0.35) };

  const boulders = [];
  for (let i = 0; i < 42 && boulders.length < 18; i += 1) {
    const bx = randRange(rng, 220, width - 110), by = randRange(rng, 110, height - 110), radius = randRange(rng, 20, 38);
    if (hypot(bx - lander.x, by - lander.y) < 165 || hypot(bx - landmark.x, by - landmark.y) < 130 || boulders.some((b) => hypot(bx - b.x, by - b.y) < radius + b.radius + 26)) continue;
    const verts = [], nV = 6 + Math.floor(rng() * 5);
    for (let k = 0; k < nV; k += 1) { const a = (k / nV) * Math.PI * 2, rad = radius * randRange(rng, 0.66, 1.15); verts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad }); }
    boulders.push({ x: bx, y: by, radius, rot: randRange(rng, 0, Math.PI * 2), verts });
  }

  const vents = [];
  for (let i = 0; i < 5 + site.sector; i += 1) {
    const vx = randRange(rng, 420, width - 150), vy = randRange(rng, 140, height - 140);
    if (hypot(vx - lander.x, vy - lander.y) < 200) continue;
    vents.push({ x: vx, y: vy, radius: randRange(rng, 40, 54), phase: randRange(rng, 0, 5.5), period: randRange(rng, 4.4, 6.2), active: false, warning: false });
  }

  const baseSpecs = [
    ['fuel', 'Cryo-Fuel Seam', '#57cc99', 18, 120], ['fuel', 'Condensed Hydrazine', '#57cc99', 16, 110],
    ['alloy', 'Basalt Hull Alloy', '#e8a849', 20, 150],
    ['specimen', site.anomaly ? site.anomaly.title : 'Core Sample', '#3ec6c6', 1, site.anomaly ? Math.round(site.anomaly.credits * 0.9) : 280],
  ];
  const nodeSpecs = baseSpecs.map(([kind, label, color, amount, credits]) => ({ kind, label, color, amount, credits }));
  nodeSpecs.push(site.relic && !world.relicIds.has(site.relic.id)
    ? { kind: 'relic', label: site.relic.name, color: '#ffd584', amount: 1, credits: 380, relic: site.relic }
    : { kind: 'specimen', label: 'Deep Mantle Crystal', color: '#b392ff', amount: 1, credits: 260 });

  const prior = site.extractedNodeIds || new Set();
  const nodes = nodeSpecs.map((spec, i) => {
    const id = `node_${i}`, done = prior.has(id);
    const nx = spec.kind === 'relic' ? clamp(landmark.x + 88, 360, width - 130) : clamp(440 + ((i + 0.5) / nodeSpecs.length) * (width - 580) + randRange(rng, -65, 65), 360, width - 130);
    let ny = spec.kind === 'relic' ? clamp(landmark.y + 84, 150, height - 150) : randRange(rng, 160, height - 160);
    for (const b of boulders) if (hypot(nx - b.x, ny - b.y) < b.radius + 46) ny = clamp(ny + 74, 140, height - 140);
    return { id, ...spec, relic: spec.relic || null, x: nx, y: ny, progress: done ? 100 : 0, extracted: done, revealed: i < 2 || done, pulse: randRange(rng, 0, Math.PI * 2) };
  });

  return { site, arch, width, height, lander, landmark, rover, camera: { x: lander.x + 220, y: lander.y }, craters, boulders, vents, nodes, pings: [], particles: [], haul: { fuel: 0, hull: 0, credits: 0, samples: 0, relic: null, nodeIds: [] }, time: 0, extractedCount: prior.size, nearLander: true, returnHintTimer: 0 };
}

export function triggerSurfacePing(surface) {
  surface.pings.push({ x: surface.rover.x, y: surface.rover.y, radius: 18, maxRadius: ROVER_SPEC.pingRadius, alpha: 1 });
  for (const n of surface.nodes) if (hypot(n.x - surface.rover.x, n.y - surface.rover.y) <= ROVER_SPEC.pingRadius + 55) n.revealed = true;
}

export function stepSurfaceSession(surface, world, dt, controls) {
  surface.time += dt;
  if (surface.returnHintTimer > 0) surface.returnHintTimer = Math.max(0, surface.returnHintTimer - dt);
  const rover = surface.rover, mods = world.mods, events = [];

  let ix = (controls.right ? 1 : 0) - (controls.left ? 1 : 0), iy = (controls.brake ? 1 : 0) - (controls.thrust ? 1 : 0);
  const mag = hypot(ix, iy);
  if (mag > 0) { rover.vx += (ix / mag) * ROVER_SPEC.accel * dt; rover.vy += (iy / mag) * ROVER_SPEC.accel * dt; }

  const drag = Math.exp(-ROVER_SPEC.drag * dt);
  rover.vx *= drag; rover.vy *= drag;
  const speed = hypot(rover.vx, rover.vy);
  if (speed > ROVER_SPEC.maxSpeed) { rover.vx = (rover.vx / speed) * ROVER_SPEC.maxSpeed; rover.vy = (rover.vy / speed) * ROVER_SPEC.maxSpeed; }

  rover.x = clamp(rover.x + rover.vx * dt, 52, surface.width - 52);
  rover.y = clamp(rover.y + rover.vy * dt, 52, surface.height - 52);

  if (speed > 12) {
    rover.angle = Math.atan2(rover.vy, rover.vx);
    rover.wheelPhase += speed * dt * 0.14;
    if ((rover.trackTimer -= dt) <= 0) {
      rover.trackTimer = 0.075;
      rover.tracks.push({ x: rover.x, y: rover.y, angle: rover.angle, alpha: 0.6 });
      if (rover.tracks.length > 130) rover.tracks.shift();
    }
  }

  surface.camera.x += (clamp(rover.x + rover.vx * 0.22, 640, surface.width - 640) - surface.camera.x) * Math.min(1, dt * 5.2);
  surface.camera.y += (clamp(rover.y + rover.vy * 0.22, 360, surface.height - 360) - surface.camera.y) * Math.min(1, dt * 5.2);
  rover.aimAngle = controls.surfaceMouse ? Math.atan2(controls.surfaceMouse.y - rover.y, controls.surfaceMouse.x - rover.x) : rover.angle;

  for (const b of surface.boulders) {
    const dx = rover.x - b.x, dy = rover.y - b.y, minD = b.radius + 20, d = hypot(dx, dy);
    if (d < minD && d > 0.01) { rover.x = b.x + (dx / d) * minD; rover.y = b.y + (dy / d) * minD; }
  }

  surface.nearLander = hypot(rover.x - surface.lander.x, rover.y - surface.lander.y) < surface.lander.radius + 68;
  rover.oxygen = surface.nearLander ? Math.min(rover.maxOxygen, rover.oxygen + 30 * dt) : Math.max(0, rover.oxygen - ROVER_SPEC.oxygenDrain * mods.roverOxygenMult * world.mode.hazardScale * dt);

  for (const v of surface.vents) {
    v.phase = (v.phase + dt) % v.period;
    const ratio = v.phase / v.period;
    v.warning = ratio > 0.56 && ratio <= 0.76; v.active = ratio > 0.76;
    if (v.active && Math.random() < 0.65) {
      const a = Math.random() * Math.PI * 2, ice = surface.site.biome === 'cryo_moon' || surface.site.biome === 'biolum_mire';
      surface.particles.push({ x: v.x + Math.cos(a) * v.radius * 0.25, y: v.y + Math.sin(a) * v.radius * 0.25, vx: Math.cos(a) * (24 + Math.random() * 44), vy: Math.sin(a) * (24 + Math.random() * 44) - 18, size: 6 + Math.random() * 10, color: ice ? '#7af2ea' : '#ff8a4c', life: 0.65, maxLife: 0.65, mist: true });
    }
    if (v.active && hypot(rover.x - v.x, rover.y - v.y) < v.radius + 12) {
      rover.oxygen = Math.max(0, rover.oxygen - 20 * mods.hazardDamageMult * dt);
      world.ship.hull = Math.max(5, world.ship.hull - 8 * mods.hazardDamageMult * dt);
      world.shake = Math.max(world.shake, 3.5);
    }
  }

  for (let i = surface.pings.length - 1; i >= 0; i -= 1) {
    const p = surface.pings[i]; p.radius += 440 * dt; p.alpha = Math.max(0, 1 - p.radius / p.maxRadius);
    if (p.radius >= p.maxRadius) surface.pings.splice(i, 1);
  }

  let target = null, bestDist = ROVER_SPEC.drillRange;
  for (const n of surface.nodes) {
    n.pulse += dt * 3.1;
    if (n.extracted) continue;
    const d = hypot(n.x - rover.x, n.y - rover.y);
    if (d < 190) n.revealed = true;
    if (d < bestDist) { bestDist = d; target = n; }
  }

  rover.drilling = Boolean((controls.mouseThrust || controls.drill || (target && bestDist < 96)) && target);
  rover.drillTarget = rover.drilling ? target : null;

  if (rover.drilling && target) {
    rover.aimAngle = Math.atan2(target.y - rover.y, target.x - rover.x);
    target.progress = Math.min(100, target.progress + ROVER_SPEC.drillRate * mods.drillSpeedMult * dt);
    if (Math.random() < 0.72) {
      surface.particles.push({ x: target.x + (Math.random() - 0.5) * 16, y: target.y + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, size: 2.6 + Math.random() * 2.4, color: Math.random() > 0.4 ? target.color : '#fff6d6', life: 0.48, maxLife: 0.48, mist: false });
    }
    if (target.progress >= 100) {
      target.extracted = true; surface.extractedCount += 1;
      const cr = Math.round(target.credits * (SECTORS[surface.site.sector] || SECTORS[0]).rewardMult * world.mods.dataValueMult);
      surface.haul.credits += cr; surface.haul.samples += 1; surface.haul.nodeIds.push(target.id);
      if (target.kind === 'fuel') { const fg = Math.round(target.amount * mods.surfaceYieldMult); surface.haul.fuel += fg; world.pushLog({ tag: 'ROVER', title: target.label, site: surface.site.name, credits: cr, detail: `+${fg} Fuel · +${cr} CR (At Lander)`, accent: '#57cc99' }); }
      else if (target.kind === 'alloy') { const hg = Math.round(target.amount * mods.surfaceYieldMult); surface.haul.hull += hg; world.pushLog({ tag: 'ALLOY', title: target.label, site: surface.site.name, credits: cr, detail: `+${hg} Hull · +${cr} CR (At Lander)`, accent: '#e8a849' }); }
      else if (target.kind === 'relic' && target.relic) { surface.haul.relic = target.relic; world.pushLog({ tag: 'RELIC', title: target.relic.name, site: surface.site.name, credits: cr, detail: 'Stowed · Return to Lander', accent: '#ffd584' }); world.showDiscoveryToast({ tag: 'SURFACE RELIC', title: target.relic.name, site: surface.site.name, credits: cr, subtext: `${target.relic.effectTag} — Return to Lander`, accent: '#ffd584' }); }
      else world.pushLog({ tag: 'SAMPLE', title: target.label, site: surface.site.name, credits: cr, detail: `Core stowed · +${cr} CR (At Lander)`, accent: '#3ec6c6' });
      world.hitstop = 0.04; world.shake = Math.max(world.shake, 5.5); events.push({ type: 'extracted', node: target, credits: cr });
    }
  }

  for (let i = surface.particles.length - 1; i >= 0; i -= 1) {
    const pt = surface.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    if (pt.life <= 0) surface.particles.splice(i, 1);
  }
  if (rover.oxygen <= 0) events.push({ type: 'oxygen_abort' });
  return events;
}
