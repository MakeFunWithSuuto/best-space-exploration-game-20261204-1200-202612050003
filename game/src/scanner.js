// Active resonance scan system: luminous sonar sweeps, answering target echo rings,
// telemetry lock-on beams, signal triangulation leads, and discovery log recording.

import { SECTORS, SHIP_SPEC } from './config.js';
import { evaluateTriangulation } from './contracts.js';
import { hypot } from './random.js';

export function triggerResonanceScan(world) {
  const ship = world.ship;
  if (ship.scanCooldown > 0 || ship.fuel < SHIP_SPEC.scanFuelCost) return false;
  ship.fuel = Math.max(0, ship.fuel - SHIP_SPEC.scanFuelCost);
  ship.scanCooldown = SHIP_SPEC.scanCooldown;
  const maxRadius = SHIP_SPEC.scanRadius * world.mods.scanRangeMult;
  world.scanWaves.push({ x: ship.x, y: ship.y, radius: 28, maxRadius, speed: maxRadius * 1.35, alpha: 1, hitIds: new Set(), origin: 'ship', color: '#3ec6c6' });
  world.stats.scansFired += 1;
  return true;
}

export function updateScanWaves(world, dt) {
  const discoveries = [];
  for (let i = world.scanLocks.length - 1; i >= 0; i -= 1) if ((world.scanLocks[i].timer -= dt) <= 0) world.scanLocks.splice(i, 1);

  for (let i = world.scanWaves.length - 1; i >= 0; i -= 1) {
    const wave = world.scanWaves[i];
    wave.radius += wave.speed * dt;
    wave.alpha = Math.max(0, 1 - wave.radius / wave.maxRadius);

    if (wave.origin === 'ship') {
      for (const site of world.galaxy.sites) {
        if (site.hidden || wave.hitIds.has(site.id)) continue;
        if (hypot(site.x - wave.x, site.y - wave.y) <= wave.radius + site.radius * 0.45) {
          wave.hitIds.add(site.id); site.discovered = true; site.pingGlow = 1;
          const col = site.biome === 'abyssal_core' ? '#ffd584' : site.scanned ? '#e8a849' : '#7af2ea';
          world.scanWaves.push({ x: site.x, y: site.y, radius: site.radius * 0.72, maxRadius: site.radius + 185, speed: 230, alpha: 1, hitIds: new Set(), origin: 'echo', color: col });
          world.scanLocks.push({ siteId: site.id, x: site.x, y: site.y, radius: site.radius, color: site.biome === 'abyssal_core' ? '#ffd584' : '#7af2ea', timer: 1.5, maxTimer: 1.5 });
          if (!site.scanned) { site.scanned = true; discoveries.push(resolveOrbitalDiscovery(world, site, false)); }
          else world.addFloatingText(site.x, site.y - site.radius - 20, `${site.name} LOCKED`, '#e8a849');
        }
      }
    }
    if (wave.radius >= wave.maxRadius) world.scanWaves.splice(i, 1);
  }
  return discoveries;
}

export function resolveOrbitalDiscovery(world, site, viaProbe = false) {
  const sec = SECTORS[site.sector] || SECTORS[0], anom = site.anomaly;
  const credits = Math.round((anom ? anom.credits : 180) * sec.rewardMult * world.resonance * world.mods.dataValueMult * (site.biome === 'abyssal_core' ? world.mods.coreBonusMult : 1));
  world.credits += credits; world.score += credits; world.stats.sitesCharted += 1;

  let fuelRec = 0;
  if (anom && !site.landable && anom.fuel > 0) {
    fuelRec = Math.round(anom.fuel * 0.5 * world.mods.slingshotFuelMult);
    world.ship.fuel = Math.min(world.ship.maxFuel, world.ship.fuel + fuelRec);
  }
  const unlockedRelic = site.relic && !site.landable && !world.relicIds.has(site.relic.id) ? world.unlockRelic(site.relic) : null;
  const { unlockedLead, completedLead } = evaluateTriangulation(world, site);

  const tag = viaProbe ? 'PROBE' : anom ? anom.tag : 'CHART';
  const headline = anom ? anom.title : `${site.name} Telemetry`;
  const detail = unlockedLead ? `→ LEAD: ${unlockedLead.targetName} (+${unlockedLead.bonusCredits} CR)`
    : completedLead ? `Contract Fulfilled · +${credits + completedLead.bonusCredits} CR`
      : site.biome === 'abyssal_core' ? 'Return stream live · Dock at Aethel'
        : site.landable ? `Land Rover [E] for haul${site.relic ? ' + Relic' : ''}`
          : fuelRec > 0 ? `+${credits} CR · +${fuelRec} Scoop Fuel` : `+${credits} CR · ${world.resonance.toFixed(1)}x Lock`;
  const accent = site.biome === 'abyssal_core' ? '#ffd584' : unlockedLead ? '#b392ff' : '#3ec6c6';

  world.pushLog({ tag, title: headline, site: site.name, credits, detail, accent });
  world.showDiscoveryToast({ tag: viaProbe ? 'PROBE TELEMETRY' : `${tag} DISCOVERY`, title: headline, site: site.name, credits, subtext: unlockedRelic ? `RELIC: ${unlockedRelic.name} (${unlockedRelic.effectTag})` : detail, accent });
  world.addFloatingText(site.x, site.y - site.radius - 28, `+${credits} CR (${world.resonance.toFixed(1)}x)`, '#7af2ea');
  world.hitstop = 0.055; world.shake = Math.max(world.shake, site.biome === 'abyssal_core' ? 12 : 6);
  if (site.biome === 'abyssal_core') world.coreScanned = true;
  return { site, credits, headline, unlockedRelic, unlockedLead };
}
