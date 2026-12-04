# KEPLER DRIFT: The Slingshot Survey

[![make.fun competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/MakeFunWithSuuto/best-space-exploration-game-20261204-1200-202612050003/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/MakeFunWithSuuto/best-space-exploration-game-20261204-1200-202612050003/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original browser space exploration game built for the [make.fun Best Space Exploration Game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## Core Gameplay

- **Periapsis Gravity Slingshots**: Real inverse-square gravity wells and a live curved trajectory predictor reward skimming close past planets and ringed giants to harvest propellant fuel and build a Resonance Multiplier (up to 3.6x).
- **Active Resonance Scanning**: Fire expanding sonar pulses (`Space` / Right-Click) that return live echo waves from uncharted worlds, derelict buoys, and anomalies across 5 concentric sectors (24 named celestial sites, 12 procedural biome archetypes, 18 anomalies).
- **Planetary Surface Rover Expeditions**: Orbit any landable world and press `E` to deploy the six-wheeled **Aegis Survey Rover** onto procedurally contoured planetary terrain — dodge erupting cryo/thermal vents, fire the core-drill laser to extract fuel ice, hull alloy, scientific specimens, and 12 ship-altering relics, then return to the lander pad.
- **Ship Refit Bay, Star Atlas & Codex**: Dock at Waystation Aethel or Cobalt Outpost (`U` / `E`) to refuel, repair, install 6 multi-tier upgrades, plot waypoints on the interactive 5-sector Star Atlas (`Tab`), track 12 relics and 16 medals in the Field Codex (`L`), and choose between Expedition, Deep Core Run, and Free Charting modes.

## Play Locally

```bash
node serve.ts
# Open http://localhost:8080 in desktop Chrome
```

## Build Dossier Output

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
