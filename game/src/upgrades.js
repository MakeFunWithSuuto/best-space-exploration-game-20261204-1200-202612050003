// Ship refit bay and relic modifier aggregation: upgrades require docking at
// Waystation Aethel or Cobalt Outpost, creating genuine outbound/return routing choices.

import { SHIP_SPEC } from './config.js';
import { RELICS } from './catalog.js';
import { getShipClassById } from './ships.js';

export const UPGRADE_DEFS = [
  ['ion_thruster', 'Tri-Arc Ion Thrusters', 'Propulsion', 340, 3, '+18% thrust & sharper drift braking/tier.', (m, l) => { m.thrustMult += 0.18 * l; m.turnMult += 0.12 * l; }],
  ['ramscoop_vane', 'Periapsis Scoop Vanes', 'Fuel', 310, 3, '+30% slingshot fuel & +20 tank/tier.', (m, l) => { m.slingshotFuelMult += 0.3 * l; m.maxFuelBonus += 20 * l; }],
  ['resonance_dish', 'Deep-Band Dish Array', 'Sensors', 330, 3, '+25% scan, +20% payout & +1 probe/tier.', (m, l) => { m.scanRangeMult += 0.25 * l; m.dataValueMult += 0.2 * l; m.extraProbes += l; }],
  ['ablative_shell', 'Ablative Ceramic Hull', 'Defense', 300, 3, '+25 max hull & -22% hazard dmg/tier.', (m, l) => { m.maxHullBonus += 25 * l; m.hazardDamageMult *= 0.78 ** l; }],
  ['rover_chassis', 'Aegis Mk-II Rover Core', 'Surface', 350, 3, '+35% drill speed & +25% yield/tier.', (m, l) => { m.drillSpeedMult += 0.35 * l; m.surfaceYieldMult += 0.25 * l; }],
  ['o2_reserve', 'Cryo-Life Support Bank', 'Endurance', 280, 3, '+45s O2 reserve & -12% fuel burn/tier.', (m, l) => { m.bonusSeconds += 45 * l; m.fuelEfficiencyMult *= 0.88 ** l; }],
].map(([id, name, category, baseCost, maxLevel, summary, apply]) => ({ id, name, category, baseCost, maxLevel, summary, apply }));

export function upgradeCost(def, lvl) { return Math.round(def.baseCost * (1 + lvl * 0.65)); }
export function isDockedAtWaystation(world) { return Boolean(world.ship && world.ship.nearbySite && world.ship.nearbySite.dockable); }
export function isAtHomeWaystation(world) { return Boolean(world.ship && world.ship.nearbySite && world.ship.nearbySite.id === 'aethel_station'); }

export function computeShipModifiers(shipClassId, upgradeLevels, relicIds) {
  const cm = getShipClassById(shipClassId).mods;
  const mods = {
    thrustMult: cm.thrustMult, turnMult: cm.turnMult, fuelEfficiencyMult: 1, slingshotFuelMult: cm.slingshotFuelMult,
    slingshotBoostMult: 1, streamBoostMult: 1, scanRangeMult: cm.scanRangeMult, dataValueMult: 1,
    hazardDamageMult: cm.hazardDamageMult, drillSpeedMult: cm.drillSpeedMult, surfaceYieldMult: 1,
    roverOxygenMult: 1, maxFuelBonus: cm.maxFuelBonus, maxHullBonus: cm.maxHullBonus, extraProbes: cm.extraProbes,
    bonusSeconds: 0, maxResonance: SHIP_SPEC.maxResonance, coreBonusMult: 1, revealHiddenSites: false, returnStreamBoost: false,
  };
  for (const d of UPGRADE_DEFS) { const l = upgradeLevels[d.id] || 0; if (l > 0) d.apply(mods, l); }
  for (const r of RELICS) if (relicIds.has(r.id)) r.apply(mods);
  return mods;
}

export function purchaseUpgrade(world, id) {
  if (!isDockedAtWaystation(world)) return { ok: false, reason: 'Dock at Waystation to refit' };
  const def = UPGRADE_DEFS.find((u) => u.id === id);
  if (!def) return { ok: false, reason: 'Unknown module' };
  const lvl = world.upgradeLevels[id] || 0;
  if (lvl >= def.maxLevel) return { ok: false, reason: 'Max tier reached' };
  const cost = upgradeCost(def, lvl);
  if (world.credits < cost) return { ok: false, reason: `Need ${cost} CR` };

  const pSec = world.mods.bonusSeconds, pProbes = world.mods.extraProbes;
  world.credits -= cost; world.upgradeLevels[id] = lvl + 1; world.stats.upgradesInstalled += 1;
  world.recomputeModifiers();
  if (world.mods.bonusSeconds > pSec) world.timeRemaining += world.mods.bonusSeconds - pSec;
  if (world.mods.extraProbes > pProbes) world.ship.probes = Math.min(world.ship.maxProbes, world.ship.probes + (world.mods.extraProbes - pProbes));
  world.pushLog({ tag: 'REFIT', title: `${def.name} Mk.${lvl + 1}`, site: world.ship.nearbySite.name, credits: -cost, detail: def.summary, accent: '#e8a849' });
  return { ok: true, def, level: lvl + 1 };
}

export function serviceAtWaystation(world, site) {
  const f = Math.max(0, Math.ceil(world.ship.maxFuel - world.ship.fuel)), h = Math.max(0, Math.ceil(world.ship.maxHull - world.ship.hull)), p = Math.max(0, world.ship.maxProbes - world.ship.probes);
  const cost = Math.min(world.credits, Math.round(f * 1.4 + h * 1.8 + p * 45));
  world.credits -= cost; world.ship.fuel = world.ship.maxFuel; world.ship.hull = world.ship.maxHull; world.ship.probes = world.ship.maxProbes;
  world.pushLog({ tag: 'DOCK', title: `Serviced at ${site.name}`, site: site.name, credits: -cost, detail: `Fuel/Hull/Probes 100%${cost > 0 ? ` (-${cost} CR)` : ' (Emergency Grant)'}`, accent: '#57cc99' });
  return { cost, fuelNeeded: f, hullNeeded: h, probesNeeded: p };
}
