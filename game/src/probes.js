// Autonomous recon probes ([Q]): coast along gravity trajectories to remotely scan
// scorching stars, singularities, and outer sites without risking hull or burning fuel.

import { computeGravityAt } from './physics.js';
import { resolveOrbitalDiscovery } from './scanner.js';
import { hypot } from './random.js';

export function launchReconProbe(world) {
  const ship = world.ship;
  if (ship.probes <= 0) return false;
  ship.probes -= 1;
  const cos = Math.cos(ship.angle), sin = Math.sin(ship.angle);
  world.probes.push({ x: ship.x + cos * 24, y: ship.y + sin * 24, vx: ship.vx + cos * 270, vy: ship.vy + sin * 270, life: 6.5, maxLife: 6.5, trail: [], scannedIds: new Set(), activeBeam: null });
  world.stats.probesLaunched += 1; world.audioQueue.push('scan');
  world.pushLog({ tag: 'PROBE', title: 'Recon Probe Deployed', site: `${ship.probes} Probes Left`, credits: 0, detail: 'Gravity-assisted probe scan active', accent: '#7af2ea' });
  return true;
}

export function updateReconProbes(world, dt) {
  const discoveries = [];
  for (let i = world.probes.length - 1; i >= 0; i -= 1) {
    const p = world.probes[i];
    p.life -= dt;
    if (p.activeBeam && (p.activeBeam.timer -= dt) <= 0) p.activeBeam = null;
    const g = computeGravityAt(p.x, p.y, world.galaxy.sites);
    p.vx += g.gx * 0.72 * dt; p.vy += g.gy * 0.72 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 26) p.trail.shift();

    for (const s of world.galaxy.sites) {
      if (s.hidden || p.scannedIds.has(s.id)) continue;
      if (hypot(s.x - p.x, s.y - p.y) <= s.periapsisRadius + 48) {
        p.scannedIds.add(s.id); s.discovered = true; s.pingGlow = 1; p.activeBeam = { x: s.x, y: s.y, timer: 1.4 };
        world.scanWaves.push({ x: s.x, y: s.y, radius: s.radius * 0.75, maxRadius: s.radius + 175, speed: 220, alpha: 1, hitIds: new Set(), origin: 'echo', color: s.biome === 'abyssal_core' ? '#ffd584' : '#7af2ea' });
        if (!s.scanned) { s.scanned = true; discoveries.push(resolveOrbitalDiscovery(world, s, true)); world.unlockedMedals.add('probe_scout'); }
      }
    }
    if (p.life <= 0) world.probes.splice(i, 1);
  }
  return discoveries;
}
