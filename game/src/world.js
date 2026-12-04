// Core expedition state machine: manages ship classes, modes, space/surface transitions,
// recon probes, triangulated leads, discovery log, medals, and expedition rank grading.

import { GAME_MODES, SCREEN, SECTORS, SHIP_SPEC } from './config.js';
import { MEDALS } from './catalog.js';
import { revealAllHiddenVaults } from './contracts.js';
import { buildGalaxy, sectorForDistance } from './galaxy.js';
import { predictTrajectory, stepShipPhysics } from './physics.js';
import { launchReconProbe, updateReconProbes } from './probes.js';
import { resolveOrbitalDiscovery, triggerResonanceScan, updateScanWaves } from './scanner.js';
import { getShipClassById } from './ships.js';
import { createSurfaceSession, stepSurfaceSession, triggerSurfacePing } from './surface.js';
import { computeShipModifiers, purchaseUpgrade, serviceAtWaystation } from './upgrades.js';
import { clamp, hypot } from './random.js';

export function createWorld(seed = 1, modeId = 'expedition', shipClassId = 'meridian') {
  const world = {
    seed,
    mode: GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0],
    shipClass: getShipClassById(shipClassId),
    screen: SCREEN.TITLE,
    time: 0, timeRemaining: SHIP_SPEC.baseTimeLimit, credits: 250, score: 0,
    resonance: 1.0, resonanceTimer: 0, coreScanned: false, outcome: null, hitstop: 0, shake: 0,
    galaxy: null, ship: null, camera: { x: 0, y: 0, zoom: 0.94 }, waypointId: 'saffron_v',
    upgradeLevels: {}, relicIds: new Set(), unlockedMedals: new Set(),
    activeLeads: [], scanLocks: [], probes: [], mods: null, scanWaves: [], particles: [],
    floatingTexts: [], flightPath: [], discoveryLog: [], activeToast: null, surface: null,
    trajectory: { points: [], slingshotSite: null, collisionSite: null }, stats: null, audioQueue: [],

    recomputeModifiers() {
      this.mods = computeShipModifiers(this.shipClass.id, this.upgradeLevels, this.relicIds);
      const s = this.ship;
      s.maxFuel = Math.round((SHIP_SPEC.maxFuel + this.mods.maxFuelBonus) * this.mode.fuelScale);
      s.maxHull = SHIP_SPEC.maxHull + this.mods.maxHullBonus;
      s.maxProbes = Math.max(1, SHIP_SPEC.baseProbes + this.mods.extraProbes);
      s.fuel = Math.min(s.fuel, s.maxFuel); s.hull = Math.min(s.hull, s.maxHull); s.probes = Math.min(s.probes, s.maxProbes);
      if (this.mods.revealHiddenSites && this.galaxy) revealAllHiddenVaults(this);
    },
    pushLog(entry) {
      this.discoveryLog.unshift({ time: formatClock(this.time), ...entry });
      if (this.discoveryLog.length > 36) this.discoveryLog.pop();
    },
    showDiscoveryToast(toast) { this.activeToast = { ...toast, timer: 4.8, maxTimer: 4.8 }; },
    addFloatingText(x, y, text, color = '#f4ecd8') { this.floatingTexts.push({ x, y, text, color, life: 1.8, maxLife: 1.8 }); },

    unlockRelic(relic) {
      if (!relic || this.relicIds.has(relic.id)) return null;
      const pSec = this.mods.bonusSeconds, pHull = this.ship.maxHull, pProbes = this.ship.maxProbes;
      this.relicIds.add(relic.id);
      this.recomputeModifiers();
      if (this.mods.bonusSeconds > pSec) this.timeRemaining += this.mods.bonusSeconds - pSec;
      if (this.ship.maxHull > pHull) this.ship.hull = Math.min(this.ship.maxHull, this.ship.hull + (this.ship.maxHull - pHull));
      if (this.ship.maxProbes > pProbes) this.ship.probes = Math.min(this.ship.maxProbes, this.ship.probes + (this.ship.maxProbes - pProbes));
      this.audioQueue.push('relic');
      return relic;
    },

    reset(nextSeed = this.seed, nextModeId = this.mode.id, nextShipClassId = this.shipClass.id) {
      this.seed = nextSeed;
      this.mode = GAME_MODES.find((m) => m.id === nextModeId) || GAME_MODES[0];
      this.shipClass = getShipClassById(nextShipClassId);
      this.time = 0; this.timeRemaining = Math.round(SHIP_SPEC.baseTimeLimit * this.mode.timeScale);
      this.credits = 250; this.score = 0; this.resonance = 1.0; this.resonanceTimer = 0;
      this.coreScanned = false; this.outcome = null; this.hitstop = 0; this.shake = 0;
      this.galaxy = buildGalaxy(this.seed);
      this.upgradeLevels = {}; this.relicIds = new Set(); this.unlockedMedals = new Set();
      this.activeLeads = []; this.scanLocks = []; this.probes = []; this.scanWaves = [];
      this.particles = []; this.floatingTexts = []; this.discoveryLog = []; this.activeToast = null; this.surface = null;
      this.stats = { sitesCharted: 0, surfacesSurveyed: 0, slingshots: 0, fuelHarvested: 0, scansFired: 0, probesLaunched: 0, upgradesInstalled: 0, maxSectorReached: 0, peakResonance: 1.0 };
      this.ship = {
        x: 92, y: -24, vx: 78, vy: -28, angle: -0.34,
        fuel: SHIP_SPEC.maxFuel, maxFuel: SHIP_SPEC.maxFuel, hull: SHIP_SPEC.maxHull, maxHull: SHIP_SPEC.maxHull,
        probes: SHIP_SPEC.baseProbes, maxProbes: SHIP_SPEC.baseProbes,
        thrusting: false, braking: false, rcsState: 0, scanCooldown: 0, scorchTimer: 0,
        nearbySite: null, dominantSite: null, inStream: null, trail: [], trailTimer: 0,
      };
      this.recomputeModifiers();
      this.ship.fuel = this.ship.maxFuel; this.ship.hull = this.ship.maxHull; this.ship.probes = this.ship.maxProbes;
      this.camera = { x: this.ship.x, y: this.ship.y, zoom: 0.94 };
      this.flightPath = [{ x: 0, y: 0 }, { x: this.ship.x, y: this.ship.y }];
      this.waypointId = 'vespera';
      this.pushLog({ tag: 'LAUNCH', title: `${this.shipClass.name} Departed Aethel`, site: 'Sector I · Aethel Reach', credits: 0, detail: 'Skim rings for fuel · [SPACE] Scan · [Q] Probe', accent: '#e8a849' });
      this.trajectory = predictTrajectory(this.ship, this.galaxy.sites, this.galaxy.streams, false);
    },

    startExpedition(modeId = this.mode.id, shipClassId = this.shipClass.id) {
      if (modeId !== this.mode.id || shipClassId !== this.shipClass.id) this.reset(this.seed, modeId, shipClassId);
      this.screen = SCREEN.SPACE; this.audioQueue.push('launch');
    },
    fireScan() {
      if (this.screen === SCREEN.SURFACE && this.surface) { triggerSurfacePing(this.surface); this.audioQueue.push('scan'); return true; }
      if (this.screen === SCREEN.SPACE) { const ok = triggerResonanceScan(this); if (ok) this.audioQueue.push('scan'); return ok; }
      return false;
    },
    launchProbe() { return this.screen === SCREEN.SPACE ? launchReconProbe(this) : false; },

    interactNearby() {
      if (this.screen === SCREEN.SURFACE && this.surface) {
        if (this.surface.nearLander) { this.leaveSurface(false); return true; }
        this.surface.returnHintTimer = 2.4;
        return false;
      }
      if (this.screen !== SCREEN.SPACE || !this.ship.nearbySite) return false;
      const site = this.ship.nearbySite;
      if (site.dockable) { serviceAtWaystation(this, site); this.audioQueue.push('dock'); this.screen = SCREEN.REFIT; return true; }
      if (site.landable) {
        if (site.extractedNodeIds && site.extractedNodeIds.size >= 5) return false;
        if (!site.scanned) { site.scanned = true; resolveOrbitalDiscovery(this, site, false); }
        this.surface = createSurfaceSession(site, this); this.screen = SCREEN.SURFACE; this.audioQueue.push('land'); return true;
      }
      return false;
    },

    leaveSurface(aborted = false) {
      if (!this.surface) return;
      const s = this.surface, site = s.site, ratio = aborted ? 0.4 : 1;
      const bankedCr = Math.round(s.haul.credits * ratio), bankedFuel = Math.round(s.haul.fuel * ratio), bankedHull = Math.round(s.haul.hull * ratio);
      if (!site.extractedNodeIds) site.extractedNodeIds = new Set();
      for (const nid of s.haul.nodeIds) if (!aborted || nid !== 'node_4' || !s.haul.relic) site.extractedNodeIds.add(nid);
      if (bankedCr > 0) { this.credits += bankedCr; this.score += bankedCr; }
      if (bankedFuel > 0) { this.ship.fuel = Math.min(this.ship.maxFuel, this.ship.fuel + bankedFuel); this.stats.fuelHarvested += bankedFuel; }
      if (bankedHull > 0) this.ship.hull = Math.min(this.ship.maxHull, this.ship.hull + bankedHull);
      if (!aborted && s.haul.relic) this.unlockRelic(s.haul.relic);
      if (s.haul.samples > 0 && !aborted && !site.surveyedSurface) { site.surveyedSurface = true; this.stats.surfacesSurveyed += 1; }
      if (aborted) {
        this.pushLog({ tag: 'ABORT', title: 'Emergency Rover Recall', site: site.name, credits: bankedCr, detail: `O2 spent · 60% unbanked haul lost`, accent: '#e85d38' });
      } else if (s.haul.samples > 0) {
        this.pushLog({ tag: 'BANKED', title: `${site.name} Haul Banked`, site: site.name, credits: bankedCr, detail: `+${bankedCr} CR · +${bankedFuel} Fuel secured`, accent: '#57cc99' });
      }
      const a = Math.atan2(this.ship.y - site.y, this.ship.x - site.x);
      this.ship.x = site.x + Math.cos(a) * (site.radius + 46); this.ship.y = site.y + Math.sin(a) * (site.radius + 46);
      this.ship.vx = -Math.sin(a) * 68; this.ship.vy = Math.cos(a) * 68;
      this.surface = null; this.screen = SCREEN.SPACE; this.audioQueue.push('launch'); this.evaluateMedals();
    },

    buyUpgrade(id) { const r = purchaseUpgrade(this, id); if (r.ok) { this.audioQueue.push('upgrade'); this.evaluateMedals(); } return r; },

    concludeExpedition(reason = 'returned') {
      const modeMult = this.mode.id === 'ironman' ? 1.5 : this.mode.id === 'free' ? 0.85 : 1.0;
      const baseReturn = Math.round(450 + this.timeRemaining * 3.5 + this.ship.hull * 4);
      const returnBonus = reason === 'returned' ? baseReturn : reason === 'outpost' ? Math.round(baseReturn * 0.5) : 0;
      const coreBonus = this.coreScanned ? 1200 : 0, relicBonus = this.relicIds.size * 260;
      this.score = Math.round((this.score + returnBonus + coreBonus + relicBonus) * modeMult);
      this.evaluateMedals(reason);
      this.outcome = { reason, returnBonus, coreBonus, relicBonus, modeMult, grade: gradeExpedition(this.score, this.stats.sitesCharted, this.coreScanned, reason) };
      this.screen = SCREEN.COMPLETE; this.audioQueue.push(reason === 'returned' ? 'victory' : 'over');
    },

    evaluateMedals(endReason = null) {
      const u = (id) => this.unlockedMedals.add(id), st = this.stats;
      if (st.sitesCharted >= 1) u('first_ping'); if (st.slingshots >= 1) u('slingshot_ace');
      if (st.peakResonance >= 2.5) u('chain_master'); if (st.surfacesSurveyed >= 1) u('boots_on_ground');
      if (this.relicIds.size >= 3) u('relic_hunter'); if (st.maxSectorReached >= 2) u('outer_frontier');
      if (st.maxSectorReached >= 3) u('cinder_skimmer'); if (this.coreScanned) u('core_witness');
      if (st.sitesCharted >= 12) u('grand_atlas'); if (endReason === 'returned' && this.score >= 1500) u('safe_harbor');
      if (st.surfacesSurveyed >= 3) u('surface_master'); if (st.upgradesInstalled >= 3) u('shipwright');
      if (this.relicIds.size >= 6) u('complete_codex');
    },

    step(dt, controls) {
      if (this.hitstop > 0) { this.hitstop = Math.max(0, this.hitstop - dt); return; }
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 24);
      if (this.activeToast) { this.activeToast.timer -= dt; if (this.activeToast.timer <= 0) this.activeToast = null; }
      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i]; ft.y -= 24 * dt; ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      if (this.screen === SCREEN.TITLE) {
        this.time += dt; this.camera.x = this.ship.x + 150; this.camera.y = this.ship.y - 30;
        this.trajectory = predictTrajectory(this.ship, this.galaxy.sites, this.galaxy.streams, false);
        return;
      }
      if ([SCREEN.COMPLETE, SCREEN.STARMAP, SCREEN.REFIT, SCREEN.CODEX].includes(this.screen)) return;

      this.time += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);

      if (this.screen === SCREEN.SURFACE && this.surface) {
        for (const ev of stepSurfaceSession(this.surface, this, dt, controls)) {
          if (ev.type === 'extracted') this.audioQueue.push('discovery');
          if (ev.type === 'oxygen_abort') this.leaveSurface(true);
        }
        if (this.timeRemaining <= 0) { this.leaveSurface(true); this.concludeExpedition('time_out'); }
        return;
      }

      if (this.ship.scanCooldown > 0) this.ship.scanCooldown = Math.max(0, this.ship.scanCooldown - dt);
      if (this.ship.scorchTimer > 0) this.ship.scorchTimer = Math.max(0, this.ship.scorchTimer - dt);
      if (this.resonanceTimer > 0) { this.resonanceTimer -= dt; if (this.resonanceTimer <= 0) this.resonance = 1.0; }

      for (const ev of stepShipPhysics(this, dt, controls)) {
        if (ev.type === 'slingshot') {
          this.stats.peakResonance = Math.max(this.stats.peakResonance, ev.resonance);
          if (ev.lowFuelBonus) this.unlockedMedals.add('fume_rider');
          this.hitstop = 0.045; this.shake = Math.max(this.shake, 7); this.audioQueue.push('slingshot');
          this.addFloatingText(this.ship.x, this.ship.y - 30, `SLINGSHOT +${ev.fuelGain} FUEL · ${ev.resonance.toFixed(1)}x`, '#57cc99');
          this.pushLog({ tag: 'SLING', title: `${ev.site.name} Whip`, site: SECTORS[ev.site.sector].name, credits: 0, detail: `+${ev.fuelGain} Fuel · ${ev.resonance.toFixed(1)}x`, accent: '#57cc99' });
          this.spawnBurst(this.ship.x, this.ship.y, '#57cc99', 18);
        } else if (ev.type === 'impact' || ev.type === 'asteroid_hit') {
          this.shake = Math.max(this.shake, 9); this.hitstop = 0.03; this.audioQueue.push('impact');
          this.addFloatingText(this.ship.x, this.ship.y - 24, `HULL -${ev.damage}`, '#e85d38');
          this.spawnBurst(this.ship.x, this.ship.y, '#e85d38', 14);
        }
      }

      const disc = [...updateScanWaves(this, dt), ...updateReconProbes(this, dt)];
      if (disc.length > 0) {
        this.audioQueue.push('discovery');
        for (const d of disc) this.spawnRingBurst(d.site.x, d.site.y, d.site.radius * 0.85, d.site.biome === 'abyssal_core' ? '#ffd584' : '#7af2ea', 24);
      }
      if (this.ship.thrusting) {
        const a = this.ship.angle, bx = this.ship.x - Math.cos(a) * 24, by = this.ship.y - Math.sin(a) * 24;
        this.particles.push({ x: bx + (Math.random() - 0.5) * 5, y: by + (Math.random() - 0.5) * 5, vx: this.ship.vx * 0.2 - Math.cos(a) * (135 + Math.random() * 85), vy: this.ship.vy * 0.2 - Math.sin(a) * (135 + Math.random() * 85), color: Math.random() > 0.35 ? '#7af2ea' : '#ffd584', size: 2.6 + Math.random() * 2.8, life: 0.36, maxLife: 0.36 });
      }
      for (let i = this.particles.length - 1; i >= 0; i -= 1) { const pt = this.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; if ((pt.life -= dt) <= 0) this.particles.splice(i, 1); }

      const sec = sectorForDistance(hypot(this.ship.x, this.ship.y));
      if (sec.id > this.stats.maxSectorReached) {
        this.stats.maxSectorReached = sec.id;
        this.pushLog({ tag: 'SECTOR', title: `Sector ${sec.code}: ${sec.name}`, site: `${sec.rewardMult.toFixed(1)}x`, credits: 0, detail: sec.subtitle, accent: sec.accent });
      }
      const sp = hypot(this.ship.vx, this.ship.vy);
      this.camera.x += (this.ship.x + this.ship.vx * 0.28 - this.camera.x) * Math.min(1, dt * 4.8);
      this.camera.y += (this.ship.y + this.ship.vy * 0.28 - this.camera.y) * Math.min(1, dt * 4.8);
      this.camera.zoom += (clamp(1 - sp * 0.00048, 0.78, 1) - this.camera.zoom) * Math.min(1, dt * 2.5);
      this.trajectory = predictTrajectory(this.ship, this.galaxy.sites, this.galaxy.streams, this.mods.returnStreamBoost || this.coreScanned, this.mods.streamBoostMult);
      this.evaluateMedals();
      if (this.ship.hull <= 0) this.concludeExpedition('hull_lost');
      else if (this.timeRemaining <= 0) this.concludeExpedition('time_out');
    },

    spawnBurst(x, y, color, count) { this.spawnRingBurst(x, y, 0, color, count); },
    spawnRingBurst(x, y, r, color, count) {
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.2, sp = 55 + Math.random() * 125;
        this.particles.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, size: 2.5 + Math.random() * 2.8, life: 0.56 + Math.random() * 0.28, maxLife: 0.84 });
      }
    },
  };

  world.reset(seed, modeId, shipClassId);
  return world;
}

export function gradeExpedition(score, charted, coreScanned, reason) {
  if (reason === 'hull_lost') return { letter: 'D', title: 'Hull Lost in Frontier' };
  if (score >= 5200 && coreScanned) return { letter: 'S', title: 'Grand Astrolabe Cartographer' };
  if (score >= 3400 || charted >= 10) return { letter: 'A', title: 'Master Frontier Surveyor' };
  if (score >= 1900 || charted >= SHIP_SPEC.chartGoalSites) return { letter: 'B', title: 'Chartered Deep Navigator' };
  return { letter: 'C', title: 'Outer Reach Scout' };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function getMedalsSummary(world) {
  return MEDALS.map((m) => ({ ...m, unlocked: world.unlockedMedals.has(m.id) }));
}
