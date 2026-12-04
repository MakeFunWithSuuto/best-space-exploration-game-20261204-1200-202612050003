// Newtonian flight dynamics, inverse-square gravity wells, periapsis slingshot
// fuel harvesting, trajectory arc prediction, and obstacle interactions.

import { GALAXY_RADIUS, SHIP_SPEC } from './config.js';
import { angleDiff, clamp, hypot } from './random.js';

export function computeGravityAt(x, y, sites) {
  let gx = 0;
  let gy = 0;
  let dominant = null;
  let bestPull = 0;

  for (let i = 0; i < sites.length; i += 1) {
    const s = sites[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const distSq = dx * dx + dy * dy;
    const maxR = s.gravityRadius;
    if (distSq > maxR * maxR || distSq < 1) continue;
    const dist = Math.sqrt(distSq);
    const falloff = 1 - dist / maxR;
    const pull = (s.gravity * 1600 / Math.max(distSq, s.radius * s.radius * 1.4)) * (0.45 + 0.55 * falloff);
    gx += (dx / dist) * pull;
    gy += (dy / dist) * pull;
    if (pull > bestPull) {
      bestPull = pull;
      dominant = { site: s, dist, pull };
    }
  }

  return { gx, gy, dominant };
}

export function stepShipPhysics(world, dt, controls) {
  const ship = world.ship;
  const mods = world.mods;
  const events = [];

  // Steering: either direct keyboard turn or smooth mouse-cursor heading when holding right/left steer.
  let turning = 0;
  if (controls.left) turning -= 1;
  if (controls.right) turning += 1;

  if (turning !== 0) {
    ship.angle += turning * SHIP_SPEC.turnSpeed * mods.turnMult * dt;
    ship.rcsState = turning;
  } else if (controls.aimWorld && controls.mouseThrust) {
    const desired = Math.atan2(controls.aimWorld.y - ship.y, controls.aimWorld.x - ship.x);
    const diff = angleDiff(ship.angle, desired);
    const maxStep = SHIP_SPEC.turnSpeed * mods.turnMult * 1.25 * dt;
    ship.angle += clamp(diff, -maxStep, maxStep);
    ship.rcsState = Math.abs(diff) > 0.08 ? Math.sign(diff) : 0;
  } else {
    ship.rcsState = 0;
  }

  const thrustOn = (controls.thrust || controls.mouseThrust) && ship.fuel > 0;
  const brakeOn = controls.brake && ship.fuel > 0;
  ship.thrusting = thrustOn;
  ship.braking = brakeOn;

  const cos = Math.cos(ship.angle);
  const sin = Math.sin(ship.angle);

  if (thrustOn) {
    const accel = SHIP_SPEC.thrustAccel * mods.thrustMult;
    ship.vx += cos * accel * dt;
    ship.vy += sin * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP_SPEC.fuelBurnRate * mods.fuelEfficiencyMult * dt);
  }
  if (brakeOn) {
    const speed = hypot(ship.vx, ship.vy);
    if (speed > 6) {
      const decel = Math.min(speed, SHIP_SPEC.reverseAccel * mods.thrustMult * dt);
      ship.vx -= (ship.vx / speed) * decel;
      ship.vy -= (ship.vy / speed) * decel;
      ship.fuel = Math.max(0, ship.fuel - SHIP_SPEC.rcsBurnRate * mods.fuelEfficiencyMult * dt);
    }
  }

  // Gravity wells & periapsis slingshot harvest.
  const grav = computeGravityAt(ship.x, ship.y, world.galaxy.sites);
  ship.vx += grav.gx * dt;
  ship.vy += grav.gy * dt;
  ship.dominantSite = grav.dominant ? grav.dominant.site : null;

  // Gentle space drag keeps flight crisp and controllable while preserving authentic drift.
  const dragFactor = Math.exp(-SHIP_SPEC.linearDrag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  const maxSpeed = SHIP_SPEC.maxSpeed * (1 + (mods.slingshotBoostMult - 1) * 0.45);
  const speed = hypot(ship.vx, ship.vy);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft outer rim boundary.
  const radialDist = hypot(ship.x, ship.y);
  if (radialDist > GALAXY_RADIUS) {
    const nx = ship.x / radialDist;
    const ny = ship.y / radialDist;
    ship.x = nx * GALAXY_RADIUS;
    ship.y = ny * GALAXY_RADIUS;
    const outward = ship.vx * nx + ship.vy * ny;
    if (outward > 0) {
      ship.vx -= nx * outward * 1.4;
      ship.vy -= ny * outward * 1.4;
    }
  }

  // Evaluate site proximity: discovery, periapsis slingshot harvest, heat scorch, surface bounce.
  ship.nearbySite = null;
  let closestActionDist = Infinity;

  for (let i = 0; i < world.galaxy.sites.length; i += 1) {
    const site = world.galaxy.sites[i];
    if (site.slingshotCooldown > 0) site.slingshotCooldown = Math.max(0, site.slingshotCooldown - dt);
    if (site.pingGlow > 0) site.pingGlow = Math.max(0, site.pingGlow - dt * 1.6);

    const dx = ship.x - site.x;
    const dy = ship.y - site.y;
    const dist = hypot(dx, dy);

    if (!site.discovered && dist < site.gravityRadius + 240) {
      site.discovered = true;
    }

    const actionRange = site.radius + (site.dockable ? SHIP_SPEC.dockRadiusPadding : SHIP_SPEC.landRadiusPadding);
    if (dist < actionRange && dist < closestActionDist) {
      closestActionDist = dist;
      ship.nearbySite = site;
    }

    // Periapsis slingshot check: entering the amber harvest ring at speed.
    if (
      !site.dockable &&
      site.slingshotCooldown <= 0 &&
      dist <= site.periapsisRadius &&
      dist > site.radius + 10
    ) {
      const currSpeed = hypot(ship.vx, ship.vy);
      // Radial dot near zero or passing periapsis tangentially triggers the slingshot whip!
      const nx = dx / dist;
      const ny = dy / dist;
      const tangential = Math.abs(-ny * ship.vx + nx * ship.vy);
      if (currSpeed >= SHIP_SPEC.slingshotMinSpeed && tangential >= 95) {
        site.slingshotCooldown = 14;
        site.slingshotCount += 1;
        const lowFuelBonus = ship.fuel < 20;
        const sizeScale = site.rings ? 1.45 : site.biome === 'binary_ember' || site.biome === 'abyssal_core' ? 1.7 : 1.0;
        const fuelGain = Math.round(SHIP_SPEC.slingshotFuelBase * sizeScale * mods.slingshotFuelMult);
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + fuelGain);

        // Tangential slingshot whip impulse.
        const tx = -ny * Math.sign(-ny * ship.vx + nx * ship.vy || 1);
        const ty = nx * Math.sign(-ny * ship.vx + nx * ship.vy || 1);
        const whip = 92 * mods.slingshotBoostMult;
        ship.vx += tx * whip;
        ship.vy += ty * whip;

        world.resonance = Math.min(mods.maxResonance, +(world.resonance + SHIP_SPEC.slingshotResonanceGain).toFixed(2));
        world.resonanceTimer = 22;
        world.stats.slingshots += 1;
        world.stats.fuelHarvested += fuelGain;

        events.push({
          type: 'slingshot',
          site,
          fuelGain,
          resonance: world.resonance,
          lowFuelBonus,
        });
      }
    }

    // Thermal scorch near stars / magma / singularity core.
    if (dist < site.hazardRadius && (site.biome === 'binary_ember' || site.biome === 'abyssal_core' || site.biome === 'obsidian_forge')) {
      const dmg = (site.biome === 'abyssal_core' ? 16 : 11) * mods.hazardDamageMult * world.mode.hazardScale * dt;
      ship.hull = Math.max(0, ship.hull - dmg);
      ship.scorchTimer = 0.25;
    }

    // Physical collision bounce against planet body.
    const minDist = site.radius + 15;
    if (dist < minDist && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = site.x + nx * minDist;
      ship.y = site.y + ny * minDist;
      const impact = -(ship.vx * nx + ship.vy * ny);
      if (impact > 0) {
        ship.vx += nx * impact * 1.45;
        ship.vy += ny * impact * 1.45;
        if (!site.dockable && impact > 65) {
          const hullDmg = Math.round(clamp((impact - 55) * 0.14 * mods.hazardDamageMult, 4, 24));
          ship.hull = Math.max(0, ship.hull - hullDmg);
          events.push({ type: 'impact', site, damage: hullDmg });
        }
      }
    }
  }

  // Asteroid drift & collision.
  for (let i = 0; i < world.galaxy.asteroids.length; i += 1) {
    const a = world.galaxy.asteroids[i];
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const minDist = a.radius + 14;
    if (dx * dx + dy * dy < minDist * minDist) {
      const dist = Math.max(1, hypot(dx, dy));
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = a.x + nx * minDist;
      ship.y = a.y + ny * minDist;
      const rel = -((ship.vx - a.vx) * nx + (ship.vy - a.vy) * ny);
      if (rel > 35) {
        ship.vx += nx * rel * 1.25;
        ship.vy += ny * rel * 1.25;
        const hullDmg = Math.round(clamp(rel * 0.07 * mods.hazardDamageMult, 3, 14));
        ship.hull = Math.max(0, ship.hull - hullDmg);
        events.push({ type: 'asteroid_hit', x: a.x, y: a.y, damage: hullDmg });
      }
    }
  }

  // Record ship drift trail & expedition path history.
  ship.trailTimer -= dt;
  if (ship.trailTimer <= 0) {
    ship.trailTimer = 0.045;
    ship.trail.push({
      x: ship.x - cos * 14,
      y: ship.y - sin * 14,
      thrust: thrustOn,
      life: 1.0,
    });
    if (ship.trail.length > 52) ship.trail.shift();
  }
  for (let i = ship.trail.length - 1; i >= 0; i -= 1) {
    ship.trail[i].life -= dt * 0.85;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }

  const lastPath = world.flightPath[world.flightPath.length - 1];
  if (!lastPath || hypot(ship.x - lastPath.x, ship.y - lastPath.y) > 90) {
    world.flightPath.push({ x: ship.x, y: ship.y });
    if (world.flightPath.length > 360) world.flightPath.shift();
  }

  return events;
}

// Forward-integrates ship motion under gravity to render the cartographic trajectory arc
// and preview whether the current course hits a periapsis slingshot or collision.
export function predictTrajectory(ship, sites, steps = 42, dt = 0.11) {
  let x = ship.x;
  let y = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  const points = [{ x, y }];
  let slingshotSite = null;
  let collisionSite = null;

  for (let step = 0; step < steps; step += 1) {
    const grav = computeGravityAt(x, y, sites);
    vx = (vx + grav.gx * dt) * Math.exp(-SHIP_SPEC.linearDrag * dt);
    vy = (vy + grav.gy * dt) * Math.exp(-SHIP_SPEC.linearDrag * dt);
    x += vx * dt;
    y += vy * dt;
    points.push({ x, y });

    for (let i = 0; i < sites.length; i += 1) {
      const s = sites[i];
      const dist = hypot(x - s.x, y - s.y);
      if (dist <= s.radius + 14) {
        collisionSite = s;
        return { points, slingshotSite, collisionSite };
      }
      if (!s.dockable && !slingshotSite && s.slingshotCooldown <= 0 && dist <= s.periapsisRadius && hypot(vx, vy) >= SHIP_SPEC.slingshotMinSpeed) {
        slingshotSite = s;
      }
    }
  }

  return { points, slingshotSite, collisionSite };
}
