// Named catalog of 27 celestial sites (including 3 hidden triangulatable vaults),
// 12 biome archetypes, 20 anomalies, 12 ship-altering relics, and 16 expedition medals.

const B_RAW = {
  waystation: ['Orbital Waystation', 0, 1, '#4c5f7a', '#e8a849', 'rgba(94,212,200,0.28)', '#243044', '#3f536e', '#e8a849', 'dish'],
  terran: ['Archipelago World', 1, 0, '#1f5e8a', '#4da674', 'rgba(96,198,255,0.36)', '#224542', '#4f7a68', '#7af2ea', 'arch'],
  saffron_giant: ['Saffron Gas Giant', 0, 0, '#c98842', '#f5d9a1', 'rgba(245,185,96,0.42)', '#7a4f24', '#b57b3d', '#ffd584', 'none'],
  cryo_moon: ['Cryo-Geyser Moon', 1, 0, '#7ebfd8', '#e6f7ff', 'rgba(122,236,255,0.38)', '#1b3146', '#4b7c9c', '#7af2ea', 'obelisk'],
  salt_desert: ['Salt Canyon World', 1, 0, '#b56c47', '#e8b382', 'rgba(232,148,92,0.32)', '#4a2b20', '#875138', '#ffd584', 'dish'],
  obsidian_forge: ['Obsidian Magma Forge', 1, 0, '#2a2128', '#f55d2c', 'rgba(238,94,54,0.42)', '#22171b', '#5e2b25', '#ff7a3d', 'obelisk'],
  verdant_canopy: ['Verdant Biosphere', 1, 0, '#206b5a', '#78d99a', 'rgba(87,204,153,0.36)', '#173830', '#3b735d', '#7af2ea', 'arch'],
  cobalt_giant: ['Cobalt Ice Giant', 0, 0, '#25558f', '#6ad8ed', 'rgba(62,198,198,0.42)', '#1a324d', '#376a91', '#7af2ea', 'none'],
  shattered_relic: ['Shattered Monolith', 1, 0, '#48425c', '#f0be59', 'rgba(232,168,73,0.36)', '#252134', '#5c5275', '#ffd584', 'obelisk'],
  biolum_mire: ['Bioluminescent Mire', 1, 0, '#1d2a4d', '#4cf0d2', 'rgba(116,240,224,0.4)', '#15223b', '#315470', '#63f5dc', 'arch'],
  binary_ember: ['Binary Ember Star', 0, 0, '#ffd478', '#ff6333', 'rgba(255,150,66,0.52)', '#5c2614', '#a84724', '#ffd584', 'none'],
  abyssal_core: ['Abyssal Singularity', 0, 0, '#070710', '#ffd584', 'rgba(255,209,122,0.52)', '#120e21', '#4e3c78', '#ffd584', 'none'],
};

export const BIOME_ARCHETYPES = Object.fromEntries(
  Object.entries(B_RAW).map(([k, [label, land, dock, baseColor, detailColor, atmoColor, surfaceGround, surfaceRidge, surfaceAccent, landmark]]) => [
    k, { label, landable: Boolean(land), dockable: Boolean(dock), baseColor, detailColor, atmoColor, surfaceGround, surfaceRidge, surfaceAccent, landmark },
  ]),
);

export const RELICS = [
  ['orrery_lens', 'Orrery Harmonic Lens', 'SCAN +35% · REVEAL VAULTS', 'Widens scan pulses and unveils hidden deep vaults.', (m) => { m.scanRangeMult += 0.35; m.revealHiddenSites = true; }],
  ['periapsis_ramscoop', 'Periapsis Ramscoop', 'SLING FUEL +45%', 'Extracts dense hydrogen during close slingshots.', (m) => { m.slingshotFuelMult += 0.45; }],
  ['ceramic_heatshield', 'Ceramic Heatshield', 'SCORCH -55%', 'Cuts thermal hull scorch near stars and Core.', (m) => { m.hazardDamageMult *= 0.45; }],
  ['gyro_rcs_array', 'Gyroscopic RCS Array', 'THRUST +22% · TURN +25%', 'Boosts ion thrust and orbital drift control.', (m) => { m.thrustMult += 0.22; m.turnMult += 0.25; }],
  ['cryo_drill_cap', 'Cryo-Drill Capacitor', 'DRILL +60% · YIELD +35%', 'Speeds extraction and boosts cryo-fuel yields.', (m) => { m.drillSpeedMult += 0.6; m.surfaceYieldMult += 0.35; }],
  ['beacon_transponder', 'Aethel Return Beacon', 'O2 +45s · HOME STREAM', 'Extends O2 clock and opens Aethel return stream.', (m) => { m.bonusSeconds += 45; m.returnStreamBoost = true; }],
  ['ion_baffle', 'Cobalt Ion Baffle', 'FUEL BURN -22%', 'Trims propellant burn across deep cruises.', (m) => { m.fuelEfficiencyMult *= 0.78; }],
  ['chrono_astrolabe', 'Chrono-Astrolabe', 'DATA +35% · +2 PROBES', 'Boosts scan payout 35% and adds 2 probes.', (m) => { m.dataValueMult += 0.35; m.extraProbes += 2; }],
  ['magneto_sail', 'Magneto-Drift Sail', 'STREAM +40% · WHIP +25%', 'Catches slipstreams harder and boosts whip.', (m) => { m.slingshotBoostMult += 0.25; m.streamBoostMult += 0.4; }],
  ['rover_o2_scrubber', 'Closed-Loop Scrubber', 'ROVER O2 +45%', 'Nearly doubles rover endurance on surfaces.', (m) => { m.roverOxygenMult *= 0.55; }],
  ['prism_spectrometer', 'Prism Spectrometer', 'RESONANCE CAP 3.8x', 'Raises max slingshot resonance chain to 3.8x.', (m) => { m.maxResonance += 0.8; }],
  ['core_stabilizer', 'Helios Core Stabilizer', 'HULL +30 · CORE +50%', 'Reinforces hull and boosts Core harvest.', (m) => { m.maxHullBonus += 30; m.coreBonusMult += 0.5; }],
].map(([id, name, effectTag, summary, apply]) => ({ id, name, effectTag, summary, apply }));

export const ANOMALIES = [
  ['ice_plume', 'Bioluminescent Ice Plume', 'BIO', 250, 0], ['singing_dune', 'Resonant Salt Singing Dunes', 'GEO', 220, 0],
  ['orrery_shard', 'Bronze Ephemeris Signal', 'SIGNAL', 360, 0], ['tidal_coral', 'Subsurface Thermal Coral', 'BIO', 280, 0],
  ['glass_forest', 'Vitrified Lightning Spires', 'GEO', 310, 0], ['derelict_probe', 'Lost Mariner Telemetry Buoy', 'WRECK', 340, 10],
  ['amber_storm', 'Hexagonal Saffron Anticyclone', 'ATMO', 330, 14], ['void_fossil', 'Leviathan Rib-Arc Fossil', 'XENO', 460, 0],
  ['methane_lantern', 'Drifting Methane Lanterns', 'BIO', 390, 0], ['magma_organ', 'Harmonic Basalt Organ Pipes', 'GEO', 440, 0],
  ['chrono_mirror', 'Shattered Meridian Mirror', 'SIGNAL', 520, 0], ['pulsar_wake', 'Polarized Magnetar Filament', 'ASTRO', 490, 16],
  ['spore_cathedral', 'Mycelial Vault Canopy', 'BIO', 380, 0], ['ice_ark', 'Frozen Cartographer Capsule', 'WRECK', 460, 10],
  ['diamond_rain', 'Deep-Mantle Diamond Squall', 'ATMO', 540, 18], ['ember_corona', 'Braided Corona Prominence', 'ASTRO', 620, 20],
  ['vault_obelisk', 'Precursor Star-Clock Obelisk', 'SIGNAL', 680, 0], ['hidden_vault', 'Triangulated Astrolabe Vault', 'VAULT', 820, 18],
  ['drifting_ark', 'Adrift Meridian-II Survey Ark', 'VAULT', 760, 22], ['hawking_choir', 'Helios Heart Hawking Choir', 'CORE', 360, 26],
].map(([id, title, tag, credits, fuel]) => ({ id, title, tag, credits, fuel }));

// [id, name, sector, biome, dist, angle, radius, gravity, rings, anomaly, relic, lore, hidden]
  const S_RAW = [
  ['aethel_station', 'Waystation Aethel', 0, 'waystation', 0, 0, 52, 180, 0, null, null, 'Home dock: refuel, repair, refit, or conclude run.'],
  ['vespera', 'Vespera Crater', 0, 'salt_desert', 460, -0.42, 44, 390, 0, 'singing_dune', 'orrery_lens', 'Rust-red salt mesas humming in solar wind.'],
  ['halcyon', 'Halcyon Atoll', 0, 'terran', 760, 0.58, 52, 470, 0, 'tidal_coral', 'cryo_drill_cap', 'Archipelago ocean with warm mineral vents.'],
  ['cryo_nereid', 'Cryo-Nereid', 0, 'cryo_moon', 1020, -0.56, 46, 380, 0, 'ice_plume', 'periapsis_ramscoop', 'Fractured ice shell venting glowing fuel plumes.'],
  ['mariner_buoy', 'Mariner Relay IX', 0, 'shattered_relic', 980, 2.32, 34, 270, 0, 'derelict_probe', 'gyro_rcs_array', 'Drifting bronze buoy from first survey wave.'],
  ['saffron_v', 'Saffron V', 1, 'saffron_giant', 1380, -0.22, 84, 920, 1, 'amber_storm', null, 'Ringed ochre giant — prime slingshot fuel well.'],
  ['tallow_reach', 'Tallow Reach', 1, 'verdant_canopy', 1580, 1.05, 48, 460, 0, 'spore_cathedral', 'beacon_transponder', 'Jade biosphere veiled in emerald mist.'],
  ['orrery_isle', 'Orrery Shard', 1, 'shattered_relic', 1680, -0.78, 44, 410, 1, 'orrery_shard', 'chrono_astrolabe', 'Split bronze moon broadcasting vault bearings.'],
  ['kiln_mesa', 'Kiln Mesa', 1, 'salt_desert', 1860, 2.75, 46, 430, 0, 'glass_forest', null, 'Lightning-fused silica towers on ochre basins.'],
  ['cinder_spire', 'Cinder Spire', 1, 'obsidian_forge', 1740, 0.12, 50, 520, 0, 'magma_organ', 'ceramic_heatshield', 'Basalt crust laced with magma conduits.'],
  ['pelagia', 'Pelagia Mire', 2, 'biolum_mire', 2340, 0.34, 54, 530, 0, 'methane_lantern', 'ion_baffle', 'Twilight ocean lit by drifting bio-filaments.'],
  ['cerulean_ix', 'Cerulean IX', 2, 'cobalt_giant', 2240, -0.92, 86, 980, 1, 'diamond_rain', null, 'Sapphire ice giant rich in hydrogen fuel.'],
  ['glacier_ark', 'Glacier Ark', 2, 'cryo_moon', 2660, 1.88, 45, 410, 0, 'ice_ark', 'rover_o2_scrubber', 'Ancient capsule locked under ice ridges.'],
  ['leviathan_shoal', 'Leviathan Shoal', 2, 'shattered_relic', 2820, -2.08, 46, 420, 0, 'void_fossil', 'prism_spectrometer', 'Colossal calcified ribs on a broken moon.'],
  ['relay_cobalt', 'Cobalt Outpost', 2, 'waystation', 2740, 2.95, 44, 160, 0, null, null, 'Forward refit & resupply buoy in Sector III.'],
  ['meridian_ark', 'Meridian-II Ark', 2, 'shattered_relic', 2560, -0.32, 42, 350, 1, 'drifting_ark', null, 'Hidden derelict ark triangulated from buoys.', 1],
  ['pyre_twins', 'Pyre Binary', 3, 'binary_ember', 3480, -0.14, 72, 1080, 0, 'ember_corona', null, 'Blazing dwarf star: huge slingshot, high heat.'],
  ['ashen_crown', 'Ashen Crown', 3, 'obsidian_forge', 3420, 0.92, 54, 590, 1, 'magma_organ', 'magneto_sail', 'Ringed volcanic world rich in hull alloy.'],
  ['meridian_glass', 'Meridian Mirror', 3, 'shattered_relic', 3560, -1.45, 48, 470, 1, 'chrono_mirror', 'core_stabilizer', 'Bronze mirror array aimed at Abyssal Core.'],
  ['verdigris', 'Verdigris Deep', 3, 'biolum_mire', 3680, 2.24, 52, 540, 0, 'tidal_coral', null, 'Deep-frontier ocean glowing with violet reefs.'],
  ['magnetar_veil', 'Magnetar Veil', 3, 'cobalt_giant', 3780, -2.74, 82, 1020, 1, 'pulsar_wake', null, 'Electrified giant whipping ion filaments.'],
  ['cinder_vault', 'Astrolabe Vault IV', 3, 'shattered_relic', 3640, 0.34, 44, 420, 1, 'hidden_vault', null, 'Cloaked precursor cache from Orrery Shard.', 1],
  ['vault_alpha', 'Star-Clock Obelisk', 4, 'shattered_relic', 4040, -0.02, 48, 510, 1, 'vault_obelisk', null, 'Precursor clockwork orbiting the singularity.'],
  ['frost_sentinel', 'Frost Sentinel', 4, 'cryo_moon', 4160, 1.52, 46, 460, 0, 'ice_plume', null, 'Last frozen fuel well before core horizon.'],
  ['ember_bastion', 'Ember Bastion', 4, 'obsidian_forge', 4220, -2.28, 54, 620, 0, 'glass_forest', null, 'Tidal-heated obsidian world in Hawking light.'],
  ['sovereign_vault', 'Sovereign Choir Vault', 4, 'shattered_relic', 4260, -0.46, 44, 480, 1, 'hidden_vault', null, 'Deep-core archive from Meridian Mirror.', 1],
  ['helios_heart', 'Helios Heart', 4, 'abyssal_core', 4280, 0.13, 98, 1340, 1, 'hawking_choir', null, 'Abyssal Singularity — scan or probe for crown.'],
];

export const SITE_BLUEPRINTS = S_RAW.map(([id, name, sector, biome, dist, angle, radius, gravity, rings, anomaly, relic, lore, hidden]) => ({
  id, name, sector, biome, dist, angle, radius, gravity, rings: Boolean(rings), anomaly, relic, lore, hidden: Boolean(hidden),
}));

export const MEDALS = [
  ['first_ping', 'First Resonance', 'Complete your first active scan lock.'],
  ['slingshot_ace', 'Kepler Whip', 'Harvest fuel from a periapsis slingshot.'],
  ['chain_master', 'Harmonic Chain', 'Reach 2.5x Resonance Multiplier.'],
  ['boots_on_ground', 'Rover Deployed', 'Extract a core and return to Lander Pad.'],
  ['relic_hunter', 'Relic Seeker', 'Recover 3 ship-altering relics.'],
  ['outer_frontier', 'Beyond the Rift', 'Reach Sector III (Cobalt Nebula).'],
  ['cinder_skimmer', 'Solar Skimmer', 'Reach Sector IV (Cinder Verge).'],
  ['core_witness', 'Abyssal Witness', 'Scan Helios Heart in Sector V.'],
  ['grand_atlas', 'Grand Cartographer', 'Chart 12 or more celestial sites.'],
  ['safe_harbor', 'Safe Return', 'Dock back at Aethel with 1,500+ score.'],
  ['fume_rider', 'On Fumes', 'Harvest a slingshot below 22% fuel.'],
  ['surface_master', 'Core Geometer', 'Complete 3 planetary rover surveys.'],
  ['shipwright', 'Full Refit', 'Install 3 upgrades at a docked waystation.'],
  ['vault_finder', 'Signal Breaker', 'Triangulate & scan a hidden deep vault.'],
  ['probe_scout', 'Remote Telemetry', 'Chart a celestial body using a recon probe.'],
  ['complete_codex', 'Living Orrery', 'Recover 6 or more unique relics.'],
].map(([id, name, desc]) => ({ id, name, desc }));

export function getAnomalyById(id) { return ANOMALIES.find((a) => a.id === id) || null; }
export function getRelicById(id) { return RELICS.find((r) => r.id === id) || null; }
