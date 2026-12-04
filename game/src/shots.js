// Deterministic real-engine screenshot staging (?shot=start|scan|surface|complete).
// Runs actual simulation rules, physics, scanning, and surface extraction so every
// screenshot is a real browser render of live game state.

import { STEP } from './config.js';
import { predictTrajectory } from './physics.js';
import { triggerSurfacePing } from './surface.js';
import { hypot } from './random.js';

const NO_CONTROLS = { thrust: false, brake: false, left: false, right: false, drill: false, mouseThrust: false };

export function stageShot(name, world) {
  world.reset(world.seed, 'expedition');
  world.startExpedition('expedition');

  const vespera = world.galaxy.sites.find((s) => s.id === 'vespera');
  const cryo = world.galaxy.sites.find((s) => s.id === 'cryo_nereid');
  const saffron = world.galaxy.sites.find((s) => s.id === 'saffron_v');
  const orrery = world.galaxy.sites.find((s) => s.id === 'orrery_isle');
  const cinder = world.galaxy.sites.find((s) => s.id === 'cinder_spire');
  const cerulean = world.galaxy.sites.find((s) => s.id === 'cerulean_ix');

  if (name === 'start' || name === 'cover') {
    // Stage 1 (COVER): Wide multi-planet view framing Cryo-Nereid, ringed Saffron V,
    // and Cinder Spire in one vibrant frame, with ISV Meridian-IV curving onto an emerald
    // periapsis slingshot arc while firing a resonance scan wave!
    vespera.scanned = true;
    cryo.scanned = true;
    cryo.discovered = true;
    saffron.discovered = true;
    cinder.discovered = true;
    world.stats.sitesCharted = 2;
    world.stats.maxSectorReached = 1;
    world.credits = 890;
    world.score = 740;
    world.timeRemaining = 312;
    world.resonance = 1.45;
    world.resonanceTimer = 20;
    world.flightPath = [
      { x: 0, y: 0 },
      { x: vespera.x - 45, y: vespera.y + 75 },
      { x: cryo.x - 10, y: cryo.y + 115 },
    ];
    world.pushLog({
      tag: 'SLING',
      title: 'Vespera Crater Periapsis Whip',
      site: 'Aethel Reach',
      credits: 0,
      detail: '+14 Fuel · Resonance 1.4x',
      accent: '#57cc99',
    });
    world.pushLog({
      tag: 'BIO',
      title: 'Bioluminescent Ice Plume',
      site: 'Cryo-Nereid',
      credits: 348,
      detail: 'Land rover [E] for surface haul + Relic',
      accent: '#3ec6c6',
    });
    world.pushLog({
      tag: 'SECTOR',
      title: 'Entered Sector II: Amber Rift',
      site: '1.5x Survey Multiplier',
      credits: 0,
      detail: 'Ringed Giants & Cryo Plumes',
      accent: '#e8a849',
    });

    // Place ship curving tangentially above-left of Saffron V so predicted arc curves green around periapsis!
    world.ship.x = saffron.x - 275;
    world.ship.y = saffron.y - 110;
    world.ship.vx = 205;
    world.ship.vy = -34;
    world.ship.angle = Math.atan2(world.ship.vy, world.ship.vx);
    world.ship.fuel = 74;
    world.ship.hull = 94;
    world.ship.trail = [];
    world.floatingTexts = [];
    world.waypointId = 'saffron_v';
    world.ship.scanCooldown = 0;
    world.fireScan();

    for (let i = 0; i < 20; i += 1) {
      world.step(STEP, { ...NO_CONTROLS, thrust: true });
    }
    world.floatingTexts = [];
    world.activeToast = null;
    // Frame Cryo-Nereid (left), ship + scan wave (center-left), ringed Saffron V (center), Cinder Spire (right)!
    world.camera.x = saffron.x - 55;
    world.camera.y = saffron.y - 42;
    world.camera.zoom = 0.72;
    world.trajectory = predictTrajectory(world.ship, world.galaxy.sites);
    return;
  }

  if (name === 'scan' || name === 'play') {
    // Stage 2: Deep-space Sector II/III slingshot whip + active resonance scan locking Orrery Shard
    // with ringed Cerulean IX glowing in the cobalt nebula and a Relic Discovery Toast landing!
    vespera.scanned = true;
    cryo.scanned = true;
    saffron.scanned = true;
    world.unlockRelic(vespera.relic, vespera.name);
    world.unlockRelic(cryo.relic, cryo.name);
    world.stats.sitesCharted = 3;
    world.stats.maxSectorReached = 1;
    world.stats.slingshots = 4;
    world.stats.fuelHarvested = 72;
    world.credits = 1320;
    world.score = 1860;
    world.timeRemaining = 264;
    world.resonance = 2.35;
    world.resonanceTimer = 22;
    world.flightPath = [
      { x: 0, y: 0 },
      { x: vespera.x, y: vespera.y + 80 },
      { x: saffron.x - 80, y: saffron.y - 120 },
      { x: orrery.x - 190, y: orrery.y + 115 },
    ];
    world.pushLog({
      tag: 'RELIC',
      title: 'Periapsis Ramscoop',
      site: 'Cryo-Nereid',
      credits: 340,
      detail: 'SLING FUEL +45% · Surface Haul',
      accent: '#ffd17a',
    });
    world.pushLog({
      tag: 'SLING',
      title: 'Saffron V Periapsis Whip',
      site: 'Amber Rift',
      credits: 0,
      detail: '+29 Fuel · Resonance 2.4x',
      accent: '#57cc99',
    });

    world.ship.x = orrery.x - 185;
    world.ship.y = orrery.y + 108;
    world.ship.vx = 175;
    world.ship.vy = -120;
    world.ship.angle = Math.atan2(world.ship.vy, world.ship.vx);
    world.ship.fuel = 86;
    world.ship.hull = 88;
    world.ship.trail = [];
    world.floatingTexts = [];
    world.waypointId = 'cerulean_ix';
    world.ship.scanCooldown = 0;
    world.fireScan();

    for (let i = 0; i < 24; i += 1) {
      world.step(STEP, { ...NO_CONTROLS, thrust: true });
    }
    world.camera.x = (orrery.x + cerulean.x) * 0.5 - 35;
    world.camera.y = (orrery.y + cerulean.y) * 0.5 + 115;
    world.camera.zoom = 0.72;
    world.trajectory = predictTrajectory(world.ship, world.galaxy.sites);
    return;
  }

  if (name === 'surface') {
    // Stage 3: Planetary Surface Rover Survey on Cryo-Nereid — rover actively drilling
    // the Periapsis Ramscoop relic with laser sparks, tire tracks, cryo-geyser, and sonar ping!
    world.credits = 980;
    world.score = 1640;
    world.stats.sitesCharted = 5;
    world.stats.slingshots = 3;
    world.stats.fuelHarvested = 58;
    world.ship.x = cryo.x + cryo.radius + 32;
    world.ship.y = cryo.y;
    world.ship.nearbySite = cryo;
    world.ship.fuel = 66;
    world.ship.hull = 88;
    world.timeRemaining = 248;
    world.pushLog({
      tag: 'SLING',
      title: 'Saffron V Periapsis Whip',
      site: 'Amber Rift',
      credits: 0,
      detail: '+20 Fuel · Resonance 1.9x',
      accent: '#57cc99',
    });
    world.pushLog({
      tag: 'BIO',
      title: 'Bioluminescent Ice Plume',
      site: 'Cryo-Nereid',
      credits: 410,
      detail: 'Land rover [E] for surface haul + Relic',
      accent: '#3ec6c6',
    });

    world.interactNearby();
    const s = world.surface;
    if (s) {
      for (const n of s.nodes) n.revealed = true;
      const fuelNode = s.nodes.find((n) => n.kind === 'fuel');
      const relicNode = s.nodes.find((n) => n.kind === 'relic') || s.nodes[s.nodes.length - 1];

      if (fuelNode) {
        s.rover.x = fuelNode.x - 44;
        s.rover.y = fuelNode.y + 8;
        for (let i = 0; i < 120; i += 1) {
          world.step(STEP, { ...NO_CONTROLS, drill: true });
          if (fuelNode.extracted) break;
        }
      }

      // Build curved tire tracks from Lander Pad across the crater floor up to the Relic crystal!
      s.rover.tracks = [];
      const startX = s.lander.x + 65;
      const startY = s.lander.y + 10;
      const targetX = relicNode.x - 86;
      const targetY = relicNode.y - 26;
      for (let k = 0; k < 28; k += 1) {
        const t = k / 27;
        const tx = startX + (targetX - startX) * t;
        const ty = startY + (targetY - startY) * t - Math.sin(t * Math.PI) * 58;
        const nextT = Math.min(1, t + 0.04);
        const nx = startX + (targetX - startX) * nextT;
        const ny = startY + (targetY - startY) * nextT - Math.sin(nextT * Math.PI) * 58;
        s.rover.tracks.push({ x: tx, y: ty, angle: Math.atan2(ny - ty, nx - tx), alpha: 0.55 });
      }
      s.rover.x = targetX;
      s.rover.y = targetY;
      s.rover.angle = Math.atan2(relicNode.y - targetY, relicNode.x - targetX);
      s.rover.oxygen = 79;

      // Erupt a nearby cryo-geyser for vibrant atmospheric hazard contrast.
      if (s.vents.length > 0) {
        s.vents[0].phase = s.vents[0].period * 0.86;
        s.vents[0].active = true;
      }
      if (s.vents.length > 1) {
        s.vents[1].phase = s.vents[1].period * 0.68;
        s.vents[1].warning = true;
      }

      // Fire sonar ping and drill the relic to ~68% so beam + sparks + progress ring all shine!
      triggerSurfacePing(s);
      for (let i = 0; i < 66; i += 1) {
        world.step(STEP, { ...NO_CONTROLS, drill: true });
        if (relicNode.progress >= 68) break;
      }
    }
    return;
  }

  // Stage 4 ('complete' / 'end'): Full 5-sector expedition return & Grand Cartographer Debrief!
  const visitedIds = [
    'aethel_station', 'vespera', 'halcyon', 'cryo_nereid', 'saffron_v',
    'orrery_isle', 'cinder_spire', 'pelagia', 'cerulean_ix', 'leviathan_shoal',
    'pyre_twins', 'meridian_glass', 'vault_alpha', 'helios_heart', 'aethel_station',
  ];
  world.flightPath = [];
  for (let i = 0; i < visitedIds.length; i += 1) {
    const s = world.galaxy.sites.find((site) => site.id === visitedIds[i]);
    if (!s) continue;
    world.flightPath.push({ x: s.x, y: s.y });
    s.discovered = true;
    if (!s.dockable) {
      s.scanned = true;
      if (s.landable && i % 2 === 1) s.surveyedSurface = true;
    }
    if (s.relic && world.relicIds.size < 6) {
      world.unlockRelic(s.relic, s.name);
    }
  }
  world.stats.sitesCharted = 13;
  world.stats.surfacesSurveyed = 4;
  world.stats.slingshots = 9;
  world.stats.fuelHarvested = 168;
  world.stats.upgradesInstalled = 3;
  world.stats.maxSectorReached = 4;
  world.stats.peakResonance = 2.8;
  world.coreScanned = true;
  world.credits = 2480;
  world.score = 4120;
  world.timeRemaining = 114;
  world.ship.fuel = 62;
  world.ship.hull = 86;
  world.pushLog({
    tag: 'CORE',
    title: 'Helios Heart Hawking Choir',
    site: 'Helios Heart',
    credits: 1850,
    detail: 'Abyssal Singularity Surveyed · 2.8x Lock',
    accent: '#ffd17a',
  });
  world.pushLog({
    tag: 'DOCK',
    title: 'Returned to Waystation Aethel',
    site: 'Sector I · Aethel Reach',
    credits: 0,
    detail: 'Full Cartographic Dossier Transmitted',
    accent: '#57cc99',
  });
  world.concludeExpedition('returned');
}
