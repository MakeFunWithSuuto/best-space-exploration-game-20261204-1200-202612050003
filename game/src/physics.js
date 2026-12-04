// Newtonian flight dynamics, inverse-square gravity wells, ion slipstream currents,
// periapsis slingshot fuel harvesting, trajectory prediction, and obstacle impacts.

import { GALAXY_RADIUS, SHIP_SPEC } from './config.js';
import { sampleSlipstreamAt } from './currents.js';
import { angleDiff, clamp, hypot } from './random.js';

export function computeGravityAt(x, y, sites) {
  let gx = 0, gy = 0, dominant = null, bestPull = 0;
  for (const s of sites) {
    if (s.hidden) continue;
    const dx = s.x - x, dy = s.y - y, d2 = dx * dx + dy * dy, maxR = s.gravityRadius;
    if (d2 > maxR * maxR || d2 < 1) continue;
    const dist = Math.sqrt(d2), pull = (s.gravity * 1600 / Math.max(d2, s.radius * s.radius * 1.4)) * (0.45 + 0.55 * (1 - dist / maxR));
    gx += (dx / dist) * pull; gy += (dy / dist) * pull;
    if (pull > bestPull) { bestPull = pull; dominant = { site: s, dist, pull }; }
  }
  return { gx, gy, dominant };
}

export function stepShipPhysics(world, dt, controls) {
  const ship = world.ship, mods = world.mods, events = [];
  const turn = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
  if (turn !== 0) { ship.angle += turn * SHIP_SPEC.turnSpeed * mods.turnMult * dt; ship.rcsState = turn; }
  else if (controls.aimWorld && controls.mouseThrust) {
    const diff = angleDiff(ship.angle, Math.atan2(controls.aimWorld.y - ship.y, controls.aimWorld.x - ship.x));
    const step = SHIP_SPEC.turnSpeed * mods.turnMult * 1.25 * dt;
    ship.angle += clamp(diff, -step, step); ship.rcsState = Math.abs(diff) > 0.08 ? Math.sign(diff) : 0;
  } else ship.rcsState = 0;

  const thrustOn = (controls.thrust || controls.mouseThrust) && ship.fuel > 0;
  const brakeOn = controls.brake && ship.fuel > 0;
  ship.thrusting = thrustOn; ship.braking = brakeOn;
  const cos = Math.cos(ship.angle), sin = Math.sin(ship.angle);

  if (thrustOn) {
    const a = SHIP_SPEC.thrustAccel * mods.thrustMult;
    ship.vx += cos * a * dt; ship.vy += sin * a * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP_SPEC.fuelBurnRate * mods.fuelEfficiencyMult * dt);
  }
  if (brakeOn) {
    const sp = hypot(ship.vx, ship.vy);
    if (sp > 6) {
      const dec = Math.min(sp, SHIP_SPEC.reverseAccel * mods.thrustMult * dt);
      ship.vx -= (ship.vx / sp) * dec; ship.vy -= (ship.vy / sp) * dec;
      ship.fuel = Math.max(0, ship.fuel - SHIP_SPEC.rcsBurnRate * mods.fuelEfficiencyMult * dt);
    }
  }

  const grav = computeGravityAt(ship.x, ship.y, world.galaxy.sites);
  ship.vx += grav.gx * dt; ship.vy += grav.gy * dt;
  ship.dominantSite = grav.dominant ? grav.dominant.site : null;

  const stHit = sampleSlipstreamAt(ship.x, ship.y, world.galaxy.streams, mods.returnStreamBoost || world.coreScanned);
  ship.inStream = stHit ? stHit.stream : null;
  if (stHit) { const m = mods.streamBoostMult || 1; ship.vx += stHit.fx * m * dt; ship.vy += stHit.fy * m * dt; }

  const drag = Math.exp(-SHIP_SPEC.linearDrag * dt);
  ship.vx *= drag; ship.vy *= drag;
  const maxSp = SHIP_SPEC.maxSpeed * (1 + (mods.slingshotBoostMult - 1) * 0.45), sp = hypot(ship.vx, ship.vy);
  if (sp > maxSp) { ship.vx = (ship.vx / sp) * maxSp; ship.vy = (ship.vy / sp) * maxSp; }
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;

  const rDist = hypot(ship.x, ship.y);
  if (rDist > GALAXY_RADIUS) {
    const nx = ship.x / rDist, ny = ship.y / rDist;
    ship.x = nx * GALAXY_RADIUS; ship.y = ny * GALAXY_RADIUS;
    const out = ship.vx * nx + ship.vy * ny;
    if (out > 0) { ship.vx -= nx * out * 1.4; ship.vy -= ny * out * 1.4; }
  }

  ship.nearbySite = null;
  let closest = Infinity;
  for (const site of world.galaxy.sites) {
    if (site.hidden) continue;
    if (site.slingshotCooldown > 0) site.slingshotCooldown = Math.max(0, site.slingshotCooldown - dt);
    if (site.pingGlow > 0) site.pingGlow = Math.max(0, site.pingGlow - dt * 1.4);
    const dx = ship.x - site.x, dy = ship.y - site.y, dist = hypot(dx, dy);
    if (!site.discovered && dist < site.gravityRadius + 240) site.discovered = true;
    const range = site.radius + (site.dockable ? SHIP_SPEC.dockRadiusPadding : SHIP_SPEC.landRadiusPadding);
    if (dist < range && dist < closest) { closest = dist; ship.nearbySite = site; }

    if (!site.dockable && site.slingshotCooldown <= 0 && dist <= site.periapsisRadius && dist > site.radius + 10) {
      const cSp = hypot(ship.vx, ship.vy), nx = dx / dist, ny = dy / dist, tang = -ny * ship.vx + nx * ship.vy;
      if (cSp >= SHIP_SPEC.slingshotMinSpeed && Math.abs(tang) >= 95) {
        site.slingshotCooldown = 14; site.slingshotCount += 1;
        const lowFuelBonus = ship.fuel < ship.maxFuel * 0.22;
        const sc = site.rings ? 1.45 : (site.biome === 'binary_ember' || site.biome === 'abyssal_core' ? 1.75 : 1);
        const fuelGain = Math.round(SHIP_SPEC.slingshotFuelBase * sc * mods.slingshotFuelMult);
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + fuelGain);
        const sign = Math.sign(tang) || 1, whip = 96 * mods.slingshotBoostMult;
        ship.vx += (-ny * sign) * whip; ship.vy += (nx * sign) * whip;
        world.resonance = Math.min(mods.maxResonance, +(world.resonance + SHIP_SPEC.slingshotResonanceGain).toFixed(2));
        world.resonanceTimer = 24; world.stats.slingshots += 1; world.stats.fuelHarvested += fuelGain;
        events.push({ type: 'slingshot', site, fuelGain, resonance: world.resonance, lowFuelBonus });
      }
    }

    if (dist < site.hazardRadius && (site.biome === 'binary_ember' || site.biome === 'abyssal_core' || site.biome === 'obsidian_forge')) {
      ship.hull = Math.max(0, ship.hull - (site.biome === 'abyssal_core' ? 17 : 12) * mods.hazardDamageMult * world.mode.hazardScale * dt);
      ship.scorchTimer = 0.28;
    }

    const minD = site.radius + 17;
    if (dist < minD && dist > 0.01) {
      const nx = dx / dist, ny = dy / dist;
      ship.x = site.x + nx * minD; ship.y = site.y + ny * minD;
      const imp = -(ship.vx * nx + ship.vy * ny);
      if (imp > 0) {
        ship.vx += nx * imp * 1.45; ship.vy += ny * imp * 1.45;
        if (!site.dockable && imp > 65) {
          const dmg = Math.round(clamp((imp - 55) * 0.14 * mods.hazardDamageMult, 4, 24));
          ship.hull = Math.max(0, ship.hull - dmg); events.push({ type: 'impact', site, damage: dmg });
        }
      }
    }
  }

  for (const a of world.galaxy.asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.angle += a.spin * dt;
    const ar = hypot(a.x, a.y);
    if (ar > GALAXY_RADIUS - 120) {
      const nx = a.x / ar, ny = a.y / ar, out = a.vx * nx + a.vy * ny;
      a.x = nx * (GALAXY_RADIUS - 120); a.y = ny * (GALAXY_RADIUS - 120);
      if (out > 0) { a.vx -= nx * out * 2; a.vy -= ny * out * 2; }
    }
    const dx = ship.x - a.x, dy = ship.y - a.y, minD = a.radius + 16;
    if (dx * dx + dy * dy < minD * minD) {
      const dist = Math.max(1, hypot(dx, dy)), nx = dx / dist, ny = dy / dist;
      ship.x = a.x + nx * minD; ship.y = a.y + ny * minD;
      const rel = -((ship.vx - a.vx) * nx + (ship.vy - a.vy) * ny);
      if (rel > 35) {
        ship.vx += nx * rel * 1.25; ship.vy += ny * rel * 1.25;
        const dmg = Math.round(clamp(rel * 0.07 * mods.hazardDamageMult, 3, 14));
        ship.hull = Math.max(0, ship.hull - dmg); events.push({ type: 'asteroid_hit', x: a.x, y: a.y, damage: dmg });
      }
    }
  }

  if ((ship.trailTimer -= dt) <= 0) {
    ship.trailTimer = 0.04;
    ship.trail.push({ x: ship.x - cos * 18, y: ship.y - sin * 18, thrust: thrustOn, inStream: Boolean(stHit), life: 1 });
    if (ship.trail.length > 56) ship.trail.shift();
  }
  for (let i = ship.trail.length - 1; i >= 0; i -= 1) if ((ship.trail[i].life -= dt * 0.82) <= 0) ship.trail.splice(i, 1);

  const last = world.flightPath[world.flightPath.length - 1];
  if (!last || hypot(ship.x - last.x, ship.y - last.y) > 95) {
    world.flightPath.push({ x: ship.x, y: ship.y });
    if (world.flightPath.length > 360) world.flightPath.shift();
  }
  return events;
}

export function predictTrajectory(ship, sites, streams = [], returnBoostActive = false, streamBoostMult = 1, steps = 44, dt = 0.105) {
  let x = ship.x, y = ship.y, vx = ship.vx, vy = ship.vy, slingshotSite = null, collisionSite = null;
  const points = [{ x, y }];
  for (let step = 0; step < steps; step += 1) {
    const g = computeGravityAt(x, y, sites), st = sampleSlipstreamAt(x, y, streams, returnBoostActive);
    vx = (vx + (g.gx + (st ? st.fx * streamBoostMult : 0)) * dt) * Math.exp(-SHIP_SPEC.linearDrag * dt);
    vy = (vy + (g.gy + (st ? st.fy * streamBoostMult : 0)) * dt) * Math.exp(-SHIP_SPEC.linearDrag * dt);
    x += vx * dt; y += vy * dt; points.push({ x, y });
    for (const s of sites) {
      if (s.hidden) continue;
      const dx = x - s.x, dy = y - s.y, dist = hypot(dx, dy);
      if (dist <= s.radius + 16) { collisionSite = s; return { points, slingshotSite, collisionSite }; }
      if (!s.dockable && !slingshotSite && s.slingshotCooldown <= 0 && dist <= s.periapsisRadius && dist > 1) {
        const tang = Math.abs((-dy / dist) * vx + (dx / dist) * vy);
        if (hypot(vx, vy) >= SHIP_SPEC.slingshotMinSpeed && tang >= 95) slingshotSite = s;
      }
    }
  }
  return { points, slingshotSite, collisionSite };
}
