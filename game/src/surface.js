// Planetary surface rover expedition: procedural contoured terrain per planet,
// 6-wheeled Aegis rover physics, core-drill extraction, thermal vents, and extraction.

import { ROVER_SPEC, SECTORS } from './config.js';
import { BIOME_ARCHETYPES } from './catalog.js';
import { clamp, createRng, fbm2D, hypot, randRange } from './random.js';

export function createSurfaceSession(site, world) {
  const rng = createRng(site.seed * 31 + 17);
  const arch = BIOME_ARCHETYPES[site.biome] || BIOME_ARCHETYPES.salt_desert;
  const width = ROVER_SPEC.arenaWidth;
  const height = ROVER_SPEC.arenaHeight;

  // Build elevation grid for crisp cartographic contour lines & boulders.
  const cols = 44;
  const rows = 25;
  const grid = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      grid[r * cols + c] = fbm2D(c * 0.14, r * 0.14, site.seed, 4);
    }
  }

  const lander = { x: 145, y: height * 0.5, radius: 34 };
  const rover = {
    x: lander.x + 70,
    y: lander.y,
    vx: 0,
    vy: 0,
    angle: 0,
    aimAngle: 0,
    oxygen: ROVER_SPEC.maxOxygen,
    maxOxygen: ROVER_SPEC.maxOxygen,
    drilling: false,
    drillTarget: null,
    wheelPhase: 0,
    tracks: [],
    trackTimer: 0,
  };

  // Crater rings for visual scale and landmarks.
  const craters = [];
  for (let i = 0; i < 14; i += 1) {
    craters.push({
      x: randRange(rng, 90, width - 90),
      y: randRange(rng, 70, height - 70),
      radius: randRange(rng, 24, 72),
    });
  }

  // Rock formations (impassable obstacles).
  const boulders = [];
  for (let i = 0; i < 16; i += 1) {
    const bx = randRange(rng, 260, width - 80);
    const by = randRange(rng, 80, height - 80);
    if (hypot(bx - lander.x, by - lander.y) < 130) continue;
    boulders.push({
      x: bx,
      y: by,
      radius: randRange(rng, 16, 30),
      rot: randRange(rng, 0, Math.PI * 2),
    });
  }

  // Thermal / Cryo / Arc hazard vents with periodic telegraphed eruptions.
  const vents = [];
  const ventCount = 4 + site.sector;
  for (let i = 0; i < ventCount; i += 1) {
    const vx = randRange(rng, 300, width - 110);
    const vy = randRange(rng, 95, height - 95);
    if (hypot(vx - lander.x, vy - lander.y) < 160) continue;
    vents.push({
      x: vx,
      y: vy,
      radius: randRange(rng, 34, 48),
      phase: randRange(rng, 0, 5.5),
      period: randRange(rng, 4.4, 6.2),
      active: false,
    });
  }

  // Extractable surface nodes: Fuel Ice, Hull Alloy, Scientific Specimen, and Planet Relic!
  const nodes = [];
  const nodeSpecs = [
    { kind: 'fuel', label: 'Cryo-Fuel Seam', color: '#57cc99', amount: 18, credits: 110 },
    { kind: 'fuel', label: 'Condensed Hydrazine', color: '#57cc99', amount: 16, credits: 100 },
    { kind: 'alloy', label: 'Basalt Hull Alloy', color: '#e8a849', amount: 18, credits: 140 },
    { kind: 'specimen', label: site.anomaly ? site.anomaly.title : 'Core Sample', color: '#3ec6c6', amount: 1, credits: site.anomaly ? Math.round(site.anomaly.credits * 0.85) : 260 },
  ];
  if (site.relic && !world.relicIds.has(site.relic.id)) {
    nodeSpecs.push({
      kind: 'relic',
      label: site.relic.name,
      color: '#ffd17a',
      amount: 1,
      credits: 340,
      relic: site.relic,
    });
  } else {
    nodeSpecs.push({
      kind: 'specimen',
      label: 'Deep Mantle Crystal',
      color: '#a78bfa',
      amount: 1,
      credits: 240,
    });
  }

  for (let i = 0; i < nodeSpecs.length; i += 1) {
    const spec = nodeSpecs[i];
    const bandX = 320 + ((i + 0.5) / nodeSpecs.length) * (width - 420);
    let nx = clamp(bandX + randRange(rng, -70, 70), 270, width - 90);
    let ny = randRange(rng, 100, height - 100);
    // Keep clear of boulders.
    for (const b of boulders) {
      if (hypot(nx - b.x, ny - b.y) < b.radius + 34) {
        ny = clamp(ny + 54, 90, height - 90);
      }
    }
    nodes.push({
      id: `node_${i}`,
      kind: spec.kind,
      label: spec.label,
      color: spec.color,
      amount: spec.amount,
      credits: spec.credits,
      relic: spec.relic || null,
      x: nx,
      y: ny,
      progress: 0,
      extracted: false,
      revealed: i < 2,
      pulse: randRange(rng, 0, Math.PI * 2),
    });
  }

  return {
    site,
    arch,
    width,
    height,
    cols,
    rows,
    grid,
    lander,
    rover,
    craters,
    boulders,
    vents,
    nodes,
    pings: [],
    particles: [],
    haul: { fuel: 0, hull: 0, credits: 0, samples: 0, relic: null },
    time: 0,
    extractedCount: 0,
    nearLander: true,
    exitRequested: false,
  };
}

export function triggerSurfacePing(surface) {
  surface.pings.push({
    x: surface.rover.x,
    y: surface.rover.y,
    radius: 16,
    maxRadius: ROVER_SPEC.pingRadius,
    alpha: 1,
  });
  for (const node of surface.nodes) {
    if (hypot(node.x - surface.rover.x, node.y - surface.rover.y) <= ROVER_SPEC.pingRadius + 40) {
      node.revealed = true;
    }
  }
}

export function stepSurfaceSession(surface, world, dt, controls) {
  surface.time += dt;
  const rover = surface.rover;
  const mods = world.mods;
  const events = [];

  // Rover movement (WASD / Arrows).
  let ix = 0;
  let iy = 0;
  if (controls.left) ix -= 1;
  if (controls.right) ix += 1;
  if (controls.thrust) iy -= 1;
  if (controls.brake) iy += 1;
  const mag = hypot(ix, iy);
  if (mag > 0) {
    ix /= mag;
    iy /= mag;
    rover.vx += ix * ROVER_SPEC.accel * dt;
    rover.vy += iy * ROVER_SPEC.accel * dt;
  }

  const drag = Math.exp(-ROVER_SPEC.drag * dt);
  rover.vx *= drag;
  rover.vy *= drag;
  const speed = hypot(rover.vx, rover.vy);
  if (speed > ROVER_SPEC.maxSpeed) {
    rover.vx = (rover.vx / speed) * ROVER_SPEC.maxSpeed;
    rover.vy = (rover.vy / speed) * ROVER_SPEC.maxSpeed;
  }

  rover.x = clamp(rover.x + rover.vx * dt, 34, surface.width - 34);
  rover.y = clamp(rover.y + rover.vy * dt, 34, surface.height - 34);

  if (speed > 12) {
    rover.angle = Math.atan2(rover.vy, rover.vx);
    rover.wheelPhase += speed * dt * 0.14;
    rover.trackTimer -= dt;
    if (rover.trackTimer <= 0) {
      rover.trackTimer = 0.08;
      rover.tracks.push({ x: rover.x, y: rover.y, angle: rover.angle, alpha: 0.55 });
      if (rover.tracks.length > 90) rover.tracks.shift();
    }
  }

  // Aim drill toward mouse cursor (or forward heading).
  if (controls.surfaceMouse) {
    rover.aimAngle = Math.atan2(controls.surfaceMouse.y - rover.y, controls.surfaceMouse.x - rover.x);
  } else {
    rover.aimAngle = rover.angle;
  }

  // Boulder collision resolution.
  for (const b of surface.boulders) {
    const dx = rover.x - b.x;
    const dy = rover.y - b.y;
    const minDist = b.radius + 16;
    const dist = hypot(dx, dy);
    if (dist < minDist && dist > 0.01) {
      rover.x = b.x + (dx / dist) * minDist;
      rover.y = b.y + (dy / dist) * minDist;
    }
  }

  // Oxygen drain (recharges when parked next to the Lander!).
  const distToLander = hypot(rover.x - surface.lander.x, rover.y - surface.lander.y);
  surface.nearLander = distToLander < surface.lander.radius + 54;
  if (surface.nearLander) {
    rover.oxygen = Math.min(rover.maxOxygen, rover.oxygen + 28 * dt);
  } else {
    const drain = ROVER_SPEC.oxygenDrain * mods.roverOxygenMult * world.mode.hazardScale;
    rover.oxygen = Math.max(0, rover.oxygen - drain * dt);
  }

  // Thermal vents cycle between dormant -> telegraph -> erupting.
  for (const v of surface.vents) {
    v.phase = (v.phase + dt) % v.period;
    const ratio = v.phase / v.period;
    v.warning = ratio > 0.58 && ratio <= 0.78;
    v.active = ratio > 0.78;
    if (v.active && hypot(rover.x - v.x, rover.y - v.y) < v.radius + 10) {
      rover.oxygen = Math.max(0, rover.oxygen - 18 * mods.hazardDamageMult * dt);
      world.ship.hull = Math.max(5, world.ship.hull - 7 * mods.hazardDamageMult * dt);
      world.shake = Math.max(world.shake, 3.5);
    }
  }

  // Update surface sonar pings.
  for (let i = surface.pings.length - 1; i >= 0; i -= 1) {
    const p = surface.pings[i];
    p.radius += 420 * dt;
    p.alpha = Math.max(0, 1 - p.radius / p.maxRadius);
    if (p.radius >= p.maxRadius) surface.pings.splice(i, 1);
  }

  // Core-drill extraction (automatic when holding Left-Click or F, or close proximity auto-lock).
  let targetNode = null;
  let bestDist = ROVER_SPEC.drillRange;
  for (const node of surface.nodes) {
    node.pulse += dt * 3.1;
    if (node.extracted) continue;
    const d = hypot(node.x - rover.x, node.y - rover.y);
    if (d < 165) node.revealed = true;
    if (d < bestDist) {
      bestDist = d;
      targetNode = node;
    }
  }

  const wantsDrill = controls.mouseThrust || controls.drill || (targetNode && bestDist < 88);
  rover.drilling = Boolean(wantsDrill && targetNode);
  rover.drillTarget = rover.drilling ? targetNode : null;

  if (rover.drilling && targetNode) {
    rover.aimAngle = Math.atan2(targetNode.y - rover.y, targetNode.x - rover.x);
    targetNode.progress = Math.min(100, targetNode.progress + ROVER_SPEC.drillRate * mods.drillSpeedMult * dt);

    if (Math.random() < 0.45) {
      surface.particles.push({
        x: targetNode.x + (Math.random() - 0.5) * 14,
        y: targetNode.y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 85,
        vy: (Math.random() - 0.5) * 85,
        color: targetNode.color,
        life: 0.45,
      });
    }

    if (targetNode.progress >= 100) {
      targetNode.extracted = true;
      surface.extractedCount += 1;
      const sector = SECTORS[surface.site.sector] || SECTORS[0];
      const earnedCredits = Math.round(targetNode.credits * sector.rewardMult * world.mods.dataValueMult);
      surface.haul.credits += earnedCredits;
      surface.haul.samples += 1;
      world.credits += earnedCredits;
      world.score += earnedCredits;

      if (targetNode.kind === 'fuel') {
        const fuelGain = Math.round(targetNode.amount * mods.surfaceYieldMult);
        surface.haul.fuel += fuelGain;
        world.ship.fuel = Math.min(world.ship.maxFuel, world.ship.fuel + fuelGain);
        world.stats.fuelHarvested += fuelGain;
        world.pushLog({
          tag: 'ROVER',
          title: targetNode.label,
          site: surface.site.name,
          credits: earnedCredits,
          detail: `+${fuelGain} Fuel · +${earnedCredits} CR`,
          accent: '#57cc99',
        });
      } else if (targetNode.kind === 'alloy') {
        const hullGain = Math.round(targetNode.amount * mods.surfaceYieldMult);
        surface.haul.hull += hullGain;
        world.ship.hull = Math.min(world.ship.maxHull, world.ship.hull + hullGain);
        world.pushLog({
          tag: 'ALLOY',
          title: targetNode.label,
          site: surface.site.name,
          credits: earnedCredits,
          detail: `+${hullGain} Hull · +${earnedCredits} CR`,
          accent: '#e8a849',
        });
      } else if (targetNode.kind === 'relic' && targetNode.relic) {
        surface.haul.relic = targetNode.relic;
        const unlocked = world.unlockRelic(targetNode.relic, surface.site.name);
        world.pushLog({
          tag: 'RELIC',
          title: targetNode.relic.name,
          site: surface.site.name,
          credits: earnedCredits,
          detail: `${targetNode.relic.effectTag} · +${earnedCredits} CR`,
          accent: '#ffd17a',
        });
        world.showDiscoveryToast({
          tag: 'SURFACE RELIC',
          title: targetNode.relic.name,
          site: surface.site.name,
          credits: earnedCredits,
          subtext: unlocked ? `${unlocked.effectTag} — ${unlocked.summary}` : `+${earnedCredits} CR`,
          accent: '#ffd17a',
        });
      } else {
        world.pushLog({
          tag: 'SAMPLE',
          title: targetNode.label,
          site: surface.site.name,
          credits: earnedCredits,
          detail: `Surface Core Extracted · +${earnedCredits} CR`,
          accent: '#3ec6c6',
        });
      }

      world.hitstop = 0.04;
      world.shake = Math.max(world.shake, 5);
      events.push({ type: 'extracted', node: targetNode, credits: earnedCredits });
    }
  }

  for (let i = surface.particles.length - 1; i >= 0; i -= 1) {
    const pt = surface.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) surface.particles.splice(i, 1);
  }

  // Emergency auto-extraction if rover oxygen hits 0.
  if (rover.oxygen <= 0) {
    events.push({ type: 'oxygen_abort' });
  }

  return events;
}
