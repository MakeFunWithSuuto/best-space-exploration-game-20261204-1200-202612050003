// Named catalog of 24 celestial sites, 12 biome archetypes, 18 anomalies,
// 12 ship-altering relics, and 16 expedition medals.

export const BIOME_ARCHETYPES = {
  waystation: { label: 'Orbital Waystation', landable: false, dockable: true, baseColor: '#4c5f7a', detailColor: '#e8a849', atmoColor: 'rgba(94, 212, 200, 0.25)', surfaceGround: '#243044', surfaceRidge: '#3f536e', surfaceHazard: 'none' },
  terran: { label: 'Archipelago World', landable: true, dockable: false, baseColor: '#1f5e8a', detailColor: '#4da674', atmoColor: 'rgba(96, 198, 255, 0.34)', surfaceGround: '#2c4c48', surfaceRidge: '#577a66', surfaceHazard: 'geyser' },
  saffron_giant: { label: 'Saffron Gas Giant', landable: false, dockable: false, baseColor: '#c98842', detailColor: '#f2d399', atmoColor: 'rgba(245, 185, 96, 0.36)', surfaceGround: '#7a4f24', surfaceRidge: '#b57b3d', surfaceHazard: 'wind' },
  cryo_moon: { label: 'Cryo-Geyser Moon', landable: true, dockable: false, baseColor: '#88c5db', detailColor: '#e0f4ff', atmoColor: 'rgba(130, 232, 255, 0.34)', surfaceGround: '#22384a', surfaceRidge: '#5587a3', surfaceHazard: 'cryo_vent' },
  salt_desert: { label: 'Salt Canyon World', landable: true, dockable: false, baseColor: '#b56c47', detailColor: '#e0a978', atmoColor: 'rgba(232, 148, 92, 0.28)', surfaceGround: '#523124', surfaceRidge: '#8a553c', surfaceHazard: 'dust_vent' },
  obsidian_forge: { label: 'Obsidian Magma Forge', landable: true, dockable: false, baseColor: '#2d242a', detailColor: '#f25c2a', atmoColor: 'rgba(235, 92, 52, 0.36)', surfaceGround: '#261b1f', surfaceRidge: '#5c2d29', surfaceHazard: 'lava_vent' },
  verdant_canopy: { label: 'Verdant Biosphere', landable: true, dockable: false, baseColor: '#246b5c', detailColor: '#76d496', atmoColor: 'rgba(87, 204, 153, 0.32)', surfaceGround: '#1c3d34', surfaceRidge: '#3f7862', surfaceHazard: 'spore_vent' },
  cobalt_giant: { label: 'Cobalt Ice Giant', landable: false, dockable: false, baseColor: '#29578c', detailColor: '#69d2e7', atmoColor: 'rgba(62, 198, 198, 0.38)', surfaceGround: '#1a324d', surfaceRidge: '#376a91', surfaceHazard: 'storm' },
  shattered_relic: { label: 'Shattered Monolith', landable: true, dockable: false, baseColor: '#4c465e', detailColor: '#e8b954', atmoColor: 'rgba(232, 168, 73, 0.32)', surfaceGround: '#2b2738', surfaceRidge: '#615678', surfaceHazard: 'arc_pylon' },
  biolum_mire: { label: 'Bioluminescent Mire', landable: true, dockable: false, baseColor: '#1f2b4d', detailColor: '#4cf0d2', atmoColor: 'rgba(116, 240, 224, 0.36)', surfaceGround: '#18243d', surfaceRidge: '#345773', surfaceHazard: 'cryo_vent' },
  binary_ember: { label: 'Binary Ember Star', landable: false, dockable: false, baseColor: '#ffd478', detailColor: '#ff6d3b', atmoColor: 'rgba(255, 162, 74, 0.45)', surfaceGround: '#5c2614', surfaceRidge: '#a84724', surfaceHazard: 'flare' },
  abyssal_core: { label: 'Abyssal Singularity', landable: false, dockable: false, baseColor: '#090912', detailColor: '#ffd17a', atmoColor: 'rgba(255, 209, 122, 0.44)', surfaceGround: '#120e21', surfaceRidge: '#4e3c78', surfaceHazard: 'singularity' },
};

export const RELICS = [
  { id: 'orrery_lens', name: 'Orrery Harmonic Lens', effectTag: 'SCAN +35%', summary: 'Widens active resonance scan pulses and reveals hidden outer relays.', apply: (m) => { m.scanRangeMult += 0.35; } },
  { id: 'periapsis_ramscoop', name: 'Periapsis Ramscoop', effectTag: 'SLING FUEL +45%', summary: 'Extracts dense upper-atmosphere hydrogen during close slingshot passes.', apply: (m) => { m.slingshotFuelMult += 0.45; } },
  { id: 'ceramic_heatshield', name: 'Ceramic Heatshield', effectTag: 'SCORCH -50%', summary: 'Halves thermal hull scorch when skimming giants and ember stars.', apply: (m) => { m.hazardDamageMult *= 0.5; } },
  { id: 'gyro_rcs_array', name: 'Gyroscopic RCS Array', effectTag: 'THRUST +22%', summary: 'Boosts main ion acceleration and sharpens rotational drift control.', apply: (m) => { m.thrustMult += 0.22; m.turnMult += 0.25; } },
  { id: 'cryo_drill_cap', name: 'Cryo-Drill Capacitor', effectTag: 'ROVER DRILL +60%', summary: 'Speeds up planetary surface extraction and yields +35% fuel ice.', apply: (m) => { m.drillSpeedMult += 0.6; m.surfaceYieldMult += 0.35; } },
  { id: 'beacon_transponder', name: 'Aethel Return Transponder', effectTag: 'RECALL + O2 +45s', summary: 'Extends oxygen reserves and highlights the shortest return corridor.', apply: (m) => { m.bonusSeconds += 45; m.fuelEfficiencyMult *= 0.88; } },
  { id: 'ion_baffle', name: 'Cobalt Ion Baffle', effectTag: 'FUEL BURN -20%', summary: 'Trims propellant burn rate across long inter-sector cruises.', apply: (m) => { m.fuelEfficiencyMult *= 0.8; } },
  { id: 'chrono_astrolabe', name: 'Chrono-Astrolabe', effectTag: 'DATA VALUE +35%', summary: 'Cross-indexes celestial spectra for a permanent cartographic payout boost.', apply: (m) => { m.dataValueMult += 0.35; } },
  { id: 'magneto_sail', name: 'Magneto-Drift Sail', effectTag: 'SLING BOOST +25%', summary: 'Amplifies gravitational whip speed when exiting a gravity well.', apply: (m) => { m.slingshotBoostMult += 0.25; } },
  { id: 'rover_o2_scrubber', name: 'Closed-Loop O2 Scrubber', effectTag: 'ROVER O2 +40%', summary: 'Slows surface rover oxygen loss on extreme worlds.', apply: (m) => { m.roverOxygenMult *= 0.6; } },
  { id: 'prism_spectrometer', name: 'Prism Spectrometer', effectTag: 'RESONANCE CAP 3.6x', summary: 'Raises maximum slingshot resonance chain multiplier to 3.6x.', apply: (m) => { m.maxResonance += 0.6; } },
  { id: 'core_stabilizer', name: 'Helios Core Stabilizer', effectTag: 'HULL +30 / CORE KEY', summary: 'Reinforces hull plating and unlocks maximum data harvest at Helios Heart.', apply: (m) => { m.maxHullBonus += 30; m.coreBonusMult += 0.5; } },
];

export const ANOMALIES = [
  { id: 'ice_plume', title: 'Bioluminescent Ice Plume', tag: 'BIO', credits: 240, fuel: 10 },
  { id: 'singing_dune', title: 'Resonant Salt Singing Dunes', tag: 'GEO', credits: 210, fuel: 6 },
  { id: 'orrery_shard', title: 'Bronze Orrery Relay Shard', tag: 'RELIC', credits: 360, fuel: 8 },
  { id: 'tidal_coral', title: 'Subsurface Thermal Coral', tag: 'BIO', credits: 280, fuel: 12 },
  { id: 'glass_forest', title: 'Vitrified Lightning Spires', tag: 'GEO', credits: 310, fuel: 6 },
  { id: 'derelict_probe', title: 'Lost Mariner Telemetry Buoy', tag: 'WRECK', credits: 340, fuel: 18 },
  { id: 'amber_storm', title: 'Hexagonal Saffron Anticyclone', tag: 'ATMO', credits: 320, fuel: 22 },
  { id: 'void_fossil', title: 'Leviathan Rib-Arc Fossil', tag: 'XENO', credits: 460, fuel: 10 },
  { id: 'methane_lantern', title: 'Drifting Methane Lanterns', tag: 'BIO', credits: 390, fuel: 16 },
  { id: 'magma_organ', title: 'Harmonic Basalt Organ Pipes', tag: 'GEO', credits: 440, fuel: 8 },
  { id: 'chrono_mirror', title: 'Shattered Meridian Mirror', tag: 'RELIC', credits: 520, fuel: 14 },
  { id: 'pulsar_wake', title: 'Polarized Magnetar Filament', tag: 'ASTRO', credits: 490, fuel: 24 },
  { id: 'spore_cathedral', title: 'Mycelial Vault Canopy', tag: 'BIO', credits: 380, fuel: 12 },
  { id: 'ice_ark', title: 'Frozen Cartographer Capsule', tag: 'WRECK', credits: 450, fuel: 20 },
  { id: 'diamond_rain', title: 'Deep-Mantle Diamond Squall', tag: 'ATMO', credits: 540, fuel: 26 },
  { id: 'ember_corona', title: 'Braided Corona Prominence', tag: 'ASTRO', credits: 610, fuel: 28 },
  { id: 'vault_obelisk', title: 'Precursor Star-Clock Obelisk', tag: 'RELIC', credits: 680, fuel: 15 },
  { id: 'hawking_choir', title: 'Helios Heart Hawking Choir', tag: 'CORE', credits: 1250, fuel: 35 },
];

export const SITE_BLUEPRINTS = [
  // Sector I: Aethel Reach (0 - 1150)
  { id: 'aethel_station', name: 'Waystation Aethel', sector: 0, biome: 'waystation', dist: 0, angle: 0, radius: 52, gravity: 180, rings: false, anomaly: null, relic: null, lore: 'Home orbital dock. Refuel, repair hull, refit ship, or conclude expedition.' },
  { id: 'vespera', name: 'Vespera Crater', sector: 0, biome: 'salt_desert', dist: 460, angle: -0.42, radius: 44, gravity: 390, rings: false, anomaly: 'singing_dune', relic: 'orrery_lens', lore: 'Rust-red salt mesas humming in the solar wind.' },
  { id: 'halcyon', name: 'Halcyon Atoll', sector: 0, biome: 'terran', dist: 760, angle: 0.56, radius: 52, gravity: 470, rings: false, anomaly: 'tidal_coral', relic: 'cryo_drill_cap', lore: 'Archipelago ocean dotted with warm mineral vents.' },
  { id: 'cryo_nereid', name: 'Cryo-Nereid', sector: 0, biome: 'cryo_moon', dist: 1020, angle: -0.58, radius: 44, gravity: 370, rings: false, anomaly: 'ice_plume', relic: 'periapsis_ramscoop', lore: 'Fractured cerulean ice shell venting glowing fuel plumes.' },
  { id: 'mariner_buoy', name: 'Mariner Relay IX', sector: 0, biome: 'shattered_relic', dist: 980, angle: 2.32, radius: 34, gravity: 270, rings: false, anomaly: 'derelict_probe', relic: 'gyro_rcs_array', lore: 'Drifting bronze telemetry buoy from the first survey wave.' },
  // Sector II: Amber Rift (1150 - 2100)
  { id: 'saffron_v', name: 'Saffron V', sector: 1, biome: 'saffron_giant', dist: 1380, angle: -0.22, radius: 84, gravity: 920, rings: true, anomaly: 'amber_storm', relic: null, lore: 'Ringed ochre giant — prime periapsis slingshot fuel well.' },
  { id: 'tallow_reach', name: 'Tallow Reach', sector: 1, biome: 'verdant_canopy', dist: 1580, angle: 1.05, radius: 48, gravity: 460, rings: false, anomaly: 'spore_cathedral', relic: 'beacon_transponder', lore: 'Dense jade biosphere veiled in emerald mist.' },
  { id: 'orrery_isle', name: 'Orrery Shard', sector: 1, biome: 'shattered_relic', dist: 1680, angle: -0.78, radius: 44, gravity: 410, rings: true, anomaly: 'orrery_shard', relic: 'chrono_astrolabe', lore: 'Split bronze planetoid still broadcasting harmonic ephemerides.' },
  { id: 'kiln_mesa', name: 'Kiln Mesa', sector: 1, biome: 'salt_desert', dist: 1860, angle: 2.75, radius: 46, gravity: 430, rings: false, anomaly: 'glass_forest', relic: null, lore: 'Lightning-fused silica towers rising from ochre basins.' },
  { id: 'cinder_spire', name: 'Cinder Spire', sector: 1, biome: 'obsidian_forge', dist: 1760, angle: 0.14, radius: 50, gravity: 520, rings: false, anomaly: 'magma_organ', relic: 'ceramic_heatshield', lore: 'Basalt crust laced with incandescent magma conduits.' },
  // Sector III: Cobalt Nebula (2100 - 3050)
  { id: 'pelagia', name: 'Pelagia Mire', sector: 2, biome: 'biolum_mire', dist: 2340, angle: 0.34, radius: 54, gravity: 530, rings: false, anomaly: 'methane_lantern', relic: 'ion_baffle', lore: 'Twilight ocean lit by drifting bioluminescent filaments.' },
  { id: 'cerulean_ix', name: 'Cerulean IX', sector: 2, biome: 'cobalt_giant', dist: 2240, angle: -0.92, radius: 86, gravity: 980, rings: true, anomaly: 'diamond_rain', relic: null, lore: 'Turbulent sapphire ice giant with vertical ringlets and rich hydrogen.' },
  { id: 'glacier_ark', name: 'Glacier Ark', sector: 2, biome: 'cryo_moon', dist: 2660, angle: 1.88, radius: 45, gravity: 410, rings: false, anomaly: 'ice_ark', relic: 'rover_o2_scrubber', lore: 'Ancient expedition capsule locked beneath translucent ice ridges.' },
  { id: 'leviathan_shoal', name: 'Leviathan Shoal', sector: 2, biome: 'shattered_relic', dist: 2820, angle: -2.08, radius: 46, gravity: 420, rings: false, anomaly: 'void_fossil', relic: 'prism_spectrometer', lore: 'Colossal calcified ribs arched across a broken moon.' },
  { id: 'relay_cobalt', name: 'Cobalt Outpost', sector: 2, biome: 'waystation', dist: 2740, angle: 2.95, radius: 44, gravity: 160, rings: false, anomaly: null, relic: null, lore: 'Forward automated supply buoy — emergency fuel and hull patches.' },
  // Sector IV: Cinder Verge (3050 - 3900)
  { id: 'pyre_twins', name: 'Pyre Binary', sector: 3, biome: 'binary_ember', dist: 3280, angle: -0.35, radius: 74, gravity: 1080, rings: false, anomaly: 'ember_corona', relic: null, lore: 'Blazing dwarf star offering massive slingshot velocity at high thermal risk.' },
  { id: 'ashen_crown', name: 'Ashen Crown', sector: 3, biome: 'obsidian_forge', dist: 3420, angle: 0.92, radius: 54, gravity: 590, rings: true, anomaly: 'magma_organ', relic: 'magneto_sail', lore: 'Ringed volcanic fortress rich in dense hull-grade alloy.' },
  { id: 'meridian_glass', name: 'Meridian Mirror', sector: 3, biome: 'shattered_relic', dist: 3560, angle: -1.45, radius: 48, gravity: 470, rings: true, anomaly: 'chrono_mirror', relic: 'core_stabilizer', lore: 'Faceted bronze mirror array aligned toward the Abyssal Core.' },
  { id: 'verdigris', name: 'Verdigris Deep', sector: 3, biome: 'biolum_mire', dist: 3680, angle: 2.24, radius: 52, gravity: 540, rings: false, anomaly: 'tidal_coral', relic: null, lore: 'Deep-frontier ocean glowing with violet chemical reefs.' },
  { id: 'magnetar_veil', name: 'Magnetar Veil', sector: 3, biome: 'cobalt_giant', dist: 3780, angle: -2.74, radius: 82, gravity: 1020, rings: true, anomaly: 'pulsar_wake', relic: null, lore: 'Electrified giant whipping ion filaments into deep space.' },
  // Sector V: Abyssal Core (3900 - 4600)
  { id: 'vault_alpha', name: 'Star-Clock Obelisk', sector: 4, biome: 'shattered_relic', dist: 4080, angle: -0.78, radius: 48, gravity: 510, rings: true, anomaly: 'vault_obelisk', relic: null, lore: 'Monumental precursor clockwork orbiting the singularity edge.' },
  { id: 'frost_sentinel', name: 'Frost Sentinel', sector: 4, biome: 'cryo_moon', dist: 4160, angle: 1.52, radius: 46, gravity: 460, rings: false, anomaly: 'ice_plume', relic: null, lore: 'Last frozen fuel reservoir before the core horizon.' },
  { id: 'ember_bastion', name: 'Ember Bastion', sector: 4, biome: 'obsidian_forge', dist: 4220, angle: -2.28, radius: 54, gravity: 620, rings: false, anomaly: 'glass_forest', relic: null, lore: 'Tidal-heated obsidian world gleaming in Hawking light.' },
  { id: 'helios_heart', name: 'Helios Heart', sector: 4, biome: 'abyssal_core', dist: 4320, angle: 0.14, radius: 96, gravity: 1320, rings: true, anomaly: 'hawking_choir', relic: null, lore: 'The Abyssal Singularity — scan its golden horizon for the ultimate survey crown.' },
];

export const MEDALS = [
  { id: 'first_ping', name: 'First Resonance', desc: 'Complete your first active scan lock.' },
  { id: 'slingshot_ace', name: 'Kepler Whip', desc: 'Harvest fuel from a periapsis gravity slingshot.' },
  { id: 'chain_master', name: 'Harmonic Chain', desc: 'Reach 2.5x Resonance Multiplier.' },
  { id: 'boots_on_ground', name: 'Rover Deployed', desc: 'Extract a specimen on a planetary surface.' },
  { id: 'relic_hunter', name: 'Relic Seeker', desc: 'Recover 3 ship-altering relics.' },
  { id: 'outer_frontier', name: 'Beyond the Rift', desc: 'Reach Sector III (Cobalt Nebula).' },
  { id: 'cinder_skimmer', name: 'Solar Skimmer', desc: 'Reach Sector IV (Cinder Verge).' },
  { id: 'core_witness', name: 'Abyssal Witness', desc: 'Scan Helios Heart in Sector V.' },
  { id: 'grand_atlas', name: 'Grand Cartographer', desc: 'Chart 12 or more celestial sites.' },
  { id: 'safe_harbor', name: 'Safe Return', desc: 'Dock back at Waystation Aethel with 1,500+ Credits.' },
  { id: 'fume_rider', name: 'On Fumes', desc: 'Harvest a slingshot while below 20% fuel.' },
  { id: 'surface_master', name: 'Core Geometer', desc: 'Complete 3 planetary rover surveys.' },
  { id: 'shipwright', name: 'Full Refit', desc: 'Install 3 upgrades at a waystation.' },
  { id: 'deep_wealth', name: 'Royal Charter', desc: 'Earn 4,500+ total expedition score.' },
  { id: 'iron_hull', name: 'Scratchless', desc: 'Complete an expedition with 80%+ hull intact.' },
  { id: 'complete_codex', name: 'Living Orrery', desc: 'Recover 6 or more unique relics.' },
];

export function getAnomalyById(id) { return ANOMALIES.find((a) => a.id === id) || null; }
export function getRelicById(id) { return RELICS.find((r) => r.id === id) || null; }
