// Three playable survey vessels with distinct flight handling, fuel capacity,
// recon probe bays, thermal armor, and visual silhouettes.

export const SHIP_CLASSES = [
  ['meridian', 'ISV Meridian-IV', 'Balanced Cartographer', '#3ec6c6', '#e8a849', 0, 0, 1, 1, 1, 1.05, 1, 1, 0],
  ['halcyon_dart', 'RSV Halcyon-Dart', 'Slingshot Skimmer', '#57cc99', '#ffd584', -15, -15, 1.18, 1.22, 1.35, 1, 1.1, 1, -1],
  ['borealis_ark', 'HSV Borealis-Ark', 'Deep-Core Survey Lab', '#b392ff', '#e8a849', 15, 35, 0.92, 0.9, 0.95, 1.1, 0.7, 1.25, 2],
].map(([id, name, role, accent, trim, maxFuelBonus, maxHullBonus, thrustMult, turnMult, slingshotFuelMult, scanRangeMult, hazardDamageMult, drillSpeedMult, extraProbes]) => ({
  id, name, role, accent, trim, mods: { maxFuelBonus, maxHullBonus, thrustMult, turnMult, slingshotFuelMult, scanRangeMult, hazardDamageMult, drillSpeedMult, extraProbes },
}));

export function getShipClassById(id) { return SHIP_CLASSES.find((c) => c.id === id) || SHIP_CLASSES[0]; }
