// Active resonance scan system: expanding sonar waves, target reply echoes,
// discovery scoring, relic unlocks, and field log recording.

import { SECTORS, SHIP_SPEC } from './config.js';
import { hypot } from './random.js';

export function triggerResonanceScan(world) {
  const ship = world.ship;
  if (ship.scanCooldown > 0) return false;
  if (ship.fuel < SHIP_SPEC.scanFuelCost) return false;

  ship.fuel = Math.max(0, ship.fuel - SHIP_SPEC.scanFuelCost);
  ship.scanCooldown = SHIP_SPEC.scanCooldown;
  const maxRadius = SHIP_SPEC.scanRadius * world.mods.scanRangeMult;

  world.scanWaves.push({
    x: ship.x,
    y: ship.y,
    radius: 26,
    maxRadius,
    speed: maxRadius * 1.45,
    alpha: 1,
    hitIds: new Set(),
    origin: 'ship',
    color: '#3ec6c6',
  });

  world.stats.scansFired += 1;
  return true;
}

export function updateScanWaves(world, dt) {
  const discoveries = [];

  for (let i = world.scanWaves.length - 1; i >= 0; i -= 1) {
    const wave = world.scanWaves[i];
    wave.radius += wave.speed * dt;
    wave.alpha = Math.max(0, 1 - wave.radius / wave.maxRadius);

    if (wave.origin === 'ship') {
      for (let j = 0; j < world.galaxy.sites.length; j += 1) {
        const site = world.galaxy.sites[j];
        if (wave.hitIds.has(site.id)) continue;
        const dist = hypot(site.x - wave.x, site.y - wave.y);
        if (dist <= wave.radius + site.radius * 0.4) {
          wave.hitIds.add(site.id);
          site.discovered = true;
          site.pingGlow = 1.0;

          // Spawn a visible return echo wave from the scanned world!
          world.scanWaves.push({
            x: site.x,
            y: site.y,
            radius: site.radius * 0.7,
            maxRadius: site.radius + 170,
            speed: 220,
            alpha: 1,
            hitIds: new Set(),
            origin: 'echo',
            color: site.scanned ? '#e8a849' : '#7af0e8',
          });

          if (!site.scanned) {
            site.scanned = true;
            const discovery = resolveOrbitalDiscovery(world, site);
            discoveries.push(discovery);
          } else {
            world.addFloatingText(site.x, site.y - site.radius - 18, `${site.name} LOCKED`, '#e8a849');
          }
        }
      }
    }

    if (wave.radius >= wave.maxRadius) {
      world.scanWaves.splice(i, 1);
    }
  }

  return discoveries;
}

export function resolveOrbitalDiscovery(world, site) {
  const sector = SECTORS[site.sector] || SECTORS[0];
  const anomaly = site.anomaly;
  const baseCredits = anomaly ? anomaly.credits : 180;
  const coreBonus = site.biome === 'abyssal_core' ? world.mods.coreBonusMult : 1.0;
  const totalMult = sector.rewardMult * world.resonance * world.mods.dataValueMult * coreBonus;
  const credits = Math.round(baseCredits * totalMult);

  world.credits += credits;
  world.score += credits;
  world.stats.sitesCharted += 1;

  // Gas giants, stars, and orbital relics yield direct scoop fuel or telemetry data on scan.
  let fuelRecovered = 0;
  if (anomaly && !site.landable) {
    fuelRecovered = Math.round(anomaly.fuel * 0.5 * world.mods.slingshotFuelMult);
    world.ship.fuel = Math.min(world.ship.maxFuel, world.ship.fuel + fuelRecovered);
  }

  // Non-landable worlds or orbital buoys immediately bestow their relic if present.
  let unlockedRelic = null;
  if (site.relic && !site.landable && !world.relicIds.has(site.relic.id)) {
    unlockedRelic = world.unlockRelic(site.relic, site.name);
  }

  const tag = anomaly ? anomaly.tag : 'CHART';
  const headline = anomaly ? anomaly.title : `${site.name} Telemetry`;
  const detail = site.landable
    ? `Land rover [E] for surface haul${site.relic ? ' + Relic' : ''}`
    : fuelRecovered > 0
      ? `+${credits} CR · +${fuelRecovered} Fuel`
      : `+${credits} CR · ${world.resonance.toFixed(1)}x Lock`;

  world.pushLog({
    tag,
    title: headline,
    site: site.name,
    credits,
    detail,
    accent: site.biome === 'abyssal_core' ? '#ffd17a' : '#3ec6c6',
  });

  world.showDiscoveryToast({
    tag,
    title: headline,
    site: site.name,
    credits,
    subtext: unlockedRelic
      ? `RELIC UNLOCKED: ${unlockedRelic.name} (${unlockedRelic.effectTag})`
      : detail,
    accent: site.biome === 'abyssal_core' ? '#ffd17a' : '#3ec6c6',
  });

  world.addFloatingText(site.x, site.y - site.radius - 26, `+${credits} CR (${world.resonance.toFixed(1)}x)`, '#7af0e8');
  world.hitstop = 0.055;
  world.shake = Math.max(world.shake, site.biome === 'abyssal_core' ? 12 : 6);

  if (site.biome === 'abyssal_core') {
    world.coreScanned = true;
  }

  return { site, credits, headline, unlockedRelic };
}
