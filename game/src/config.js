// Tunable simulation parameters, sector definitions, palette, and vehicle specs.

export const STEP = 1 / 60, VIEW = { width: 1280, height: 720 }, GALAXY_RADIUS = 4600;
export const PALETTE = { voidDeep: '#060a16', voidMid: '#0d152a', panelBg: 'rgba(9,15,29,0.88)', panelSolid: '#0b1325', panelBorder: 'rgba(232,168,73,0.44)', panelRule: 'rgba(242,234,216,0.14)', ivory: '#f4ecd8', ivoryMuted: '#aeb3be', brass: '#e8a849', brassBright: '#ffd584', teal: '#3ec6c6', tealGlow: '#7af2ea', emerald: '#57cc99', coral: '#e85d38', crimson: '#ff4d58', violet: '#b392ff', amber: '#f59e0b' };

export const SECTORS = [
  ['I', 'Aethel Reach', 'Home Waystation & Inner Moons', 0, 1150, 1.0, 1, '#1f3f6e', '#57cc99'],
  ['II', 'Amber Rift', 'Ringed Giants & Slipstreams', 1150, 2100, 1.5, 2, '#6e431f', '#e8a849'],
  ['III', 'Cobalt Nebula', 'Ion Currents & Forward Outpost', 2100, 3050, 2.0, 3, '#144c63', '#3ec6c6'],
  ['IV', 'Cinder Verge', 'Binary Embers & Magma Forges', 3050, 3900, 2.6, 4, '#692128', '#e85d38'],
  ['V', 'Abyssal Core', 'The Helios Heart Singularity', 3900, 4600, 3.5, 5, '#3d1f66', '#ffd584'],
].map(([code, name, subtitle, minRadius, maxRadius, rewardMult, hazardLevel, tint, accent], id) => ({ id, code, name, subtitle, minRadius, maxRadius, rewardMult, hazardLevel, tint, accent }));

export const SHIP_SPEC = { maxFuel: 100, maxHull: 100, baseProbes: 4, baseTimeLimit: 360, thrustAccel: 350, reverseAccel: 205, turnSpeed: 3.8, linearDrag: 0.13, maxSpeed: 560, fuelBurnRate: 9.2, rcsBurnRate: 2.2, scanRadius: 560, scanCooldown: 1.35, scanFuelCost: 3, slingshotMinSpeed: 130, slingshotFuelBase: 16, slingshotResonanceGain: 0.45, maxResonance: 3, dockRadiusPadding: 88, landRadiusPadding: 72, chartGoalSites: 6 };
export const ROVER_SPEC = { worldWidth: 1680, worldHeight: 1020, maxSpeed: 225, accel: 580, drag: 4.3, maxOxygen: 100, oxygenDrain: 3.1, drillRange: 148, drillRate: 56, pingRadius: 390 };
export const GAME_MODES = [
  { id: 'expedition', label: 'Expedition', summary: 'Chart 6+ sites or Helios Heart, then dock home.', timeScale: 1, fuelScale: 1, hazardScale: 1 },
  { id: 'ironman', label: 'Deep Core Run', summary: 'Tighter fuel & O2 budget; 1.5x score multiplier.', timeScale: 0.78, fuelScale: 0.84, hazardScale: 1.25 },
  { id: 'free', label: 'Free Charting', summary: 'Extended O2 clock to explore every sector & relic.', timeScale: 2.4, fuelScale: 1.35, hazardScale: 0.75 },
];
export const SCREEN = { TITLE: 'title', SPACE: 'space', SURFACE: 'surface', STARMAP: 'starmap', REFIT: 'refit', CODEX: 'codex', COMPLETE: 'complete' };
