// Ship refit bay and relic modifier aggregation: upgrades funded by survey credits
// plus immediate hardware upgrades unlocked by discovered relics.

import { SHIP_SPEC } from './config.js';
import { RELICS } from './catalog.js';

export const UPGRADE_DEFS = [
  {
    id: 'ion_thruster',
    name: 'Tri-Arc Ion Thrusters',
    category: 'Propulsion',
    baseCost: 350,
    maxLevel: 3,
    summary: '+18% thrust & sharper drift braking per tier.',
    apply: (mods, lvl) => {
      mods.thrustMult += 0.18 * lvl;
      mods.turnMult += 0.12 * lvl;
    },
  },
  {
    id: 'ramscoop_vane',
    name: 'Periapsis Scoop Vanes',
    category: 'Fuel',
    baseCost: 320,
    maxLevel: 3,
    summary: '+30% fuel harvested per gravity slingshot + 20 tank capacity.',
    apply: (mods, lvl) => {
      mods.slingshotFuelMult += 0.3 * lvl;
      mods.maxFuelBonus += 20 * lvl;
    },
  },
  {
    id: 'resonance_dish',
    name: 'Deep-Band Dish Array',
    category: 'Sensors',
    baseCost: 340,
    maxLevel: 3,
    summary: '+25% active scan radius & +20% discovery data value.',
    apply: (mods, lvl) => {
      mods.scanRangeMult += 0.25 * lvl;
      mods.dataValueMult += 0.2 * lvl;
    },
  },
  {
    id: 'ablative_shell',
    name: 'Ablative Ceramic Hull',
    category: 'Defense',
    baseCost: 300,
    maxLevel: 3,
    summary: '+25 max hull & -22% thermal/impact damage per tier.',
    apply: (mods, lvl) => {
      mods.maxHullBonus += 25 * lvl;
      mods.hazardDamageMult *= Math.pow(0.78, lvl);
    },
  },
  {
    id: 'rover_chassis',
    name: 'Aegis Mk-II Rover Core',
    category: 'Surface',
    baseCost: 360,
    maxLevel: 3,
    summary: '+35% core drill speed & +25% surface resource yield.',
    apply: (mods, lvl) => {
      mods.drillSpeedMult += 0.35 * lvl;
      mods.surfaceYieldMult += 0.25 * lvl;
    },
  },
  {
    id: 'o2_reserve',
    name: 'Cryo-Life Support Bank',
    category: 'Endurance',
    baseCost: 280,
    maxLevel: 3,
    summary: '+45s expedition time reserve & -12% propellant burn.',
    apply: (mods, lvl) => {
      mods.bonusSeconds += 45 * lvl;
      mods.fuelEfficiencyMult *= Math.pow(0.88, lvl);
    },
  },
];

export function upgradeCost(def, currentLevel) {
  return Math.round(def.baseCost * (1 + currentLevel * 0.65));
}

export function computeShipModifiers(upgradeLevels, relicIds) {
  const mods = {
    thrustMult: 1.0,
    turnMult: 1.0,
    fuelEfficiencyMult: 1.0,
    slingshotFuelMult: 1.0,
    slingshotBoostMult: 1.0,
    scanRangeMult: 1.0,
    dataValueMult: 1.0,
    hazardDamageMult: 1.0,
    drillSpeedMult: 1.0,
    surfaceYieldMult: 1.0,
    roverOxygenMult: 1.0,
    maxFuelBonus: 0,
    maxHullBonus: 0,
    bonusSeconds: 0,
    maxResonance: SHIP_SPEC.maxResonance,
    coreBonusMult: 1.0,
  };

  for (const def of UPGRADE_DEFS) {
    const lvl = upgradeLevels[def.id] || 0;
    if (lvl > 0) def.apply(mods, lvl);
  }

  for (const relic of RELICS) {
    if (relicIds.has(relic.id)) relic.apply(mods);
  }

  return mods;
}

export function purchaseUpgrade(world, upgradeId) {
  const def = UPGRADE_DEFS.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, reason: 'Unknown module' };
  const lvl = world.upgradeLevels[upgradeId] || 0;
  if (lvl >= def.maxLevel) return { ok: false, reason: 'Max tier reached' };
  const cost = upgradeCost(def, lvl);
  if (world.credits < cost) return { ok: false, reason: `Need ${cost} CR` };

  const prevBonusSec = world.mods.bonusSeconds;
  world.credits -= cost;
  world.upgradeLevels[upgradeId] = lvl + 1;
  world.stats.upgradesInstalled += 1;
  world.recomputeModifiers();

  const addedSeconds = world.mods.bonusSeconds - prevBonusSec;
  if (addedSeconds > 0) world.timeRemaining += addedSeconds;

  world.pushLog({
    tag: 'REFIT',
    title: `${def.name} Mk.${lvl + 1}`,
    site: 'Waystation Aethel',
    credits: -cost,
    detail: def.summary,
    accent: '#e8a849',
  });

  return { ok: true, def, level: lvl + 1 };
}

export function serviceAtWaystation(world, site) {
  const fuelNeeded = Math.max(0, Math.ceil(world.ship.maxFuel - world.ship.fuel));
  const hullNeeded = Math.max(0, Math.ceil(world.ship.maxHull - world.ship.hull));
  const cost = Math.min(world.credits, Math.round(fuelNeeded * 1.2 + hullNeeded * 1.6));

  // Waystation Aethel always grants at least emergency fuel up to 65% free so players never softlock.
  world.credits -= cost;
  world.ship.fuel = world.ship.maxFuel;
  world.ship.hull = world.ship.maxHull;
  world.pushLog({
    tag: 'DOCK',
    title: `Resupplied at ${site.name}`,
    site: site.name,
    credits: -cost,
    detail: `Fuel 100% · Hull 100%${cost > 0 ? ` (${cost} CR)` : ' (Charter Grant)'}`,
    accent: '#57cc99',
  });
  return { cost, fuelNeeded, hullNeeded };
}
