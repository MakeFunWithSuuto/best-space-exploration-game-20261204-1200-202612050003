# KEPLER DRIFT: The Slingshot Survey

[![make.fun competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/MakeFunWithSuuto/best-space-exploration-game-20261204-1200-202612050003/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/MakeFunWithSuuto/best-space-exploration-game-20261204-1200-202612050003/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original browser space exploration game built for the [make.fun Best Space Exploration Game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## Core Gameplay

- **3 Playable Survey Vessels & 3 Charter Modes**: Pilot `ISV Meridian-IV` (balanced astrolabe cartographer), `RSV Halcyon-Dart` (high-velocity slingshot skimmer), or `HSV Borealis-Ark` (heavy deep-core survey lab) across Expedition, Deep Core Run, and Free Charting modes.
- **Gravity Slingshots & Ion Slipstream Currents**: Real inverse-square gravity wells, a live curved trajectory predictor, and directional zero-fuel cosmic slipstreams reward skimming close past ringed giants and binary stars to harvest propellant and stack Resonance Multipliers up to 3.8x.
- **Answering Resonance Scans, Triangulated Vaults & Recon Probes (`Space` / `Q`)**: Fire radial sonar sweeps with live planet echo rings and telemetry lock beams across 5 sectors (27 named sites, 12 biomes, 20 anomalies). Scanning key worlds triangulates 3 hidden deep-space vaults, and autonomous recon probes remotely chart scorching stars and the Helios Heart singularity.
- **Full-Bleed Planetary Surface Rover Expeditions (`E`)**: Deploy the six-wheeled **Aegis Survey Rover** onto high-resolution normal-shaded planetary plateaus with recessed craters, topographic contours, iconic landmarks, and erupting cryo/thermal vents. Core-drill fuel ice, hull alloy, scientific cores, and 12 ship-altering relics, then drive back to the Lander Pad to bank your haul before rover O2 expires.
- **Dock-Gated Refit Bay, Star Atlas & Codex (`U` / `Tab` / `L`)**: Dock at Waystation Aethel (Sector I) or Cobalt Outpost (Sector III) to refuel, repair, restock recon probes, and install 6 multi-tier upgrades (18 tiers), plot waypoints on the interactive Star Atlas, and track 12 relics and 16 medals in the Field Codex.

## Play Locally

```bash
node serve.ts
# Open http://localhost:8080 in desktop Chrome
```

## Build Dossier Output

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
