// Core expedition state machine: manages modes, space/surface transitions,
// discovery log, medals, mission completion, and cartographic rank grading.

import { GAME_MODES, SCREEN, SECTORS, SHIP_SPEC } from './config.js';
import { MEDALS } from './catalog.js';
import { buildGalaxy, sectorForDistance } from './galaxy.js';
import { predictTrajectory, stepShipPhysics } from './physics.js';
import { triggerResonanceScan, updateScanWaves } from './scanner.js';
import { createSurfaceSession, stepSurfaceSession, triggerSurfacePing } from './surface.js';
import { computeShipModifiers, purchaseUpgrade, serviceAtWaystation } from './upgrades.js';
import { clamp, hypot } from './random.js';

export function createWorld(seed = 1, modeId = 'expedition') {
  const world = {
    seed,
    mode: GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0],
    screen: SCREEN.TITLE,
    time: 0,
    timeRemaining: SHIP_SPEC.baseTimeLimit,
    credits: 250,
    score: 0,
    resonance: 1.0,
    resonanceTimer: 0,
    coreScanned: false,
    outcome: null,
    hitstop: 0,
    shake: 0,
    galaxy: null,
    ship: null,
    camera: { x: 0, y: 0, zoom: 1.0 },
    waypointId: 'saffron_v',
    upgradeLevels: {},
    relicIds: new Set(),
    unlockedMedals: new Set(),
    mods: null,
    scanWaves: [],
    particles: [],
    floatingTexts: [],
    flightPath: [],
    discoveryLog: [],
    activeToast: null,
    surface: null,
    trajectory: { points: [], slingshotSite: null, collisionSite: null },
    stats: {
      sitesCharted: 0,
      surfacesSurveyed: 0,
      slingshots: 0,
      fuelHarvested: 0,
      scansFired: 0,
      upgradesInstalled: 0,
      maxSectorReached: 0,
      peakResonance: 1.0,
    },
    audioQueue: [],
    recomputeModifiers() {
      this.mods = computeShipModifiers(this.upgradeLevels, this.relicIds);
      this.ship.maxFuel = Math.round((SHIP_SPEC.maxFuel + this.mods.maxFuelBonus) * this.mode.fuelScale);
      this.ship.maxHull = SHIP_SPEC.maxHull + this.mods.maxHullBonus;
      this.ship.fuel = Math.min(this.ship.fuel, this.ship.maxFuel);
      this.ship.hull = Math.min(this.ship.hull, this.ship.maxHull);
    },
    pushLog(entry) {
      this.discoveryLog.unshift({
        time: formatClock(this.time),
        ...entry,
      });
      if (this.discoveryLog.length > 36) this.discoveryLog.pop();
    },
    showDiscoveryToast(toast) {
      this.activeToast = { ...toast, timer: 4.8, maxTimer: 4.8 };
    },
    addFloatingText(x, y, text, color = '#f2ead8') {
      this.floatingTexts.push({ x, y, text, color, life: 1.8, maxLife: 1.8 });
    },
    unlockRelic(relic, siteName) {
      if (!relic || this.relicIds.has(relic.id)) return null;
      const prevBonusSec = this.mods.bonusSeconds;
      const prevMaxHull = this.ship.maxHull;
      this.relicIds.add(relic.id);
      this.recomputeModifiers();
      const addedSec = this.mods.bonusSeconds - prevBonusSec;
      if (addedSec > 0) this.timeRemaining += addedSec;
      const addedHull = this.ship.maxHull - prevMaxHull;
      if (addedHull > 0) this.ship.hull = Math.min(this.ship.maxHull, this.ship.hull + addedHull);
      this.audioQueue.push('relic');
      return relic;
    },
    reset(nextSeed = this.seed, nextModeId = this.mode.id) {
      this.seed = nextSeed;
      this.mode = GAME_MODES.find((m) => m.id === nextModeId) || GAME_MODES[0];
      this.time = 0;
      this.timeRemaining = Math.round(SHIP_SPEC.baseTimeLimit * this.mode.timeScale);
      this.credits = 250;
      this.score = 0;
      this.resonance = 1.0;
      this.resonanceTimer = 0;
      this.coreScanned = false;
      this.outcome = null;
      this.hitstop = 0;
      this.shake = 0;
      this.galaxy = buildGalaxy(this.seed);
      this.upgradeLevels = {};
      this.relicIds = new Set();
      this.unlockedMedals = new Set();
      this.scanWaves = [];
      this.particles = [];
      this.floatingTexts = [];
      this.discoveryLog = [];
      this.activeToast = null;
      this.surface = null;
      this.stats = {
        sitesCharted: 0,
        surfacesSurveyed: 0,
        slingshots: 0,
        fuelHarvested: 0,
        scansFired: 0,
        upgradesInstalled: 0,
        maxSectorReached: 0,
        peakResonance: 1.0,
      };
      this.ship = {
        x: 92,
        y: -24,
        vx: 78,
        vy: -28,
        angle: -0.34,
        fuel: Math.round(SHIP_SPEC.maxFuel * this.mode.fuelScale),
        maxFuel: Math.round(SHIP_SPEC.maxFuel * this.mode.fuelScale),
        hull: SHIP_SPEC.maxHull,
        maxHull: SHIP_SPEC.maxHull,
        thrusting: false,
        braking: false,
        rcsState: 0,
        scanCooldown: 0,
        scorchTimer: 0,
        nearbySite: null,
        dominantSite: null,
        trail: [],
        trailTimer: 0,
      };
      this.recomputeModifiers();
      this.camera = { x: this.ship.x, y: this.ship.y, zoom: 0.92 };
      this.flightPath = [{ x: 0, y: 0 }, { x: this.ship.x, y: this.ship.y }];
      this.waypointId = 'vespera';
      this.pushLog({
        tag: 'LAUNCH',
        title: 'Departed Waystation Aethel',
        site: 'Sector I · Aethel Reach',
        credits: 0,
        detail: 'Skim planet rings for fuel · Scan with [SPACE]',
        accent: '#e8a849',
      });
      this.trajectory = predictTrajectory(this.ship, this.galaxy.sites);
    },
    startExpedition(modeId = this.mode.id) {
      if (modeId !== this.mode.id) this.reset(this.seed, modeId);
      this.screen = SCREEN.SPACE;
      this.audioQueue.push('launch');
    },
    fireScan() {
      if (this.screen === SCREEN.SURFACE && this.surface) {
        triggerSurfacePing(this.surface);
        this.audioQueue.push('scan');
        return true;
      }
      if (this.screen === SCREEN.SPACE) {
        const fired = triggerResonanceScan(this);
        if (fired) this.audioQueue.push('scan');
        return fired;
      }
      return false;
    },
    interactNearby() {
      if (this.screen === SCREEN.SURFACE && this.surface) {
        this.leaveSurface(false);
        return true;
      }
      if (this.screen !== SCREEN.SPACE) return false;
      const site = this.ship.nearbySite;
      if (!site) return false;

      if (site.dockable) {
        serviceAtWaystation(this, site);
        this.audioQueue.push('dock');
        if (site.id === 'aethel_station' && (this.stats.sitesCharted >= 4 || this.coreScanned)) {
          this.screen = SCREEN.REFIT;
        } else {
          this.screen = SCREEN.REFIT;
        }
        return true;
      }

      if (site.landable) {
        if (!site.scanned) {
          site.scanned = true;
          this.stats.sitesCharted += 1;
        }
        this.surface = createSurfaceSession(site, this);
        this.screen = SCREEN.SURFACE;
        this.audioQueue.push('land');
        return true;
      }

      return false;
    },
    leaveSurface(aborted = false) {
      if (!this.surface) return;
      const site = this.surface.site;
      const extracted = this.surface.extractedCount;
      if (extracted > 0 && !site.surveyedSurface) {
        site.surveyedSurface = true;
        this.stats.surfacesSurveyed += 1;
      }
      if (aborted) {
        this.pushLog({
          tag: 'ABORT',
          title: 'Emergency Rover Recall',
          site: site.name,
          credits: 0,
          detail: 'Rover O2 depleted — extracted back to orbit',
          accent: '#e55934',
        });
      }
      // Place ship safely in low orbit just outside the planet.
      const angle = Math.atan2(this.ship.y - site.y, this.ship.x - site.x);
      this.ship.x = site.x + Math.cos(angle) * (site.radius + 44);
      this.ship.y = site.y + Math.sin(angle) * (site.radius + 44);
      this.ship.vx = -Math.sin(angle) * 68;
      this.ship.vy = Math.cos(angle) * 68;
      this.surface = null;
      this.screen = SCREEN.SPACE;
      this.audioQueue.push('launch');
      this.evaluateMedals();
    },
    buyUpgrade(upgradeId) {
      const res = purchaseUpgrade(this, upgradeId);
      if (res.ok) {
        this.audioQueue.push('upgrade');
        this.evaluateMedals();
      }
      return res;
    },
    concludeExpedition(reason = 'returned') {
      const modeMult = this.mode.id === 'ironman' ? 1.5 : this.mode.id === 'free' ? 0.85 : 1.0;
      const returnBonus = reason === 'returned' ? Math.round(450 + this.timeRemaining * 3.5 + this.ship.hull * 4) : 0;
      const coreBonus = this.coreScanned ? 1200 : 0;
      const relicBonus = this.relicIds.size * 260;
      this.score = Math.round((this.score + returnBonus + coreBonus + relicBonus) * modeMult);
      this.evaluateMedals(reason);
      this.outcome = {
        reason,
        returnBonus,
        coreBonus,
        relicBonus,
        modeMult,
        grade: gradeExpedition(this.score, this.stats.sitesCharted, this.coreScanned, reason),
      };
      this.screen = SCREEN.COMPLETE;
      this.audioQueue.push(reason === 'returned' ? 'victory' : 'over');
    },
    evaluateMedals(endReason = null) {
      const unlock = (id) => { this.unlockedMedals.add(id); };
      if (this.stats.sitesCharted >= 1) unlock('first_ping');
      if (this.stats.slingshots >= 1) unlock('slingshot_ace');
      if (this.stats.peakResonance >= 2.5) unlock('chain_master');
      if (this.stats.surfacesSurveyed >= 1) unlock('boots_on_ground');
      if (this.relicIds.size >= 3) unlock('relic_hunter');
      if (this.stats.maxSectorReached >= 2) unlock('outer_frontier');
      if (this.stats.maxSectorReached >= 3) unlock('cinder_skimmer');
      if (this.coreScanned) unlock('core_witness');
      if (this.stats.sitesCharted >= 12) unlock('grand_atlas');
      if (endReason === 'returned' && this.score >= 1500) unlock('safe_harbor');
      if (this.stats.surfacesSurveyed >= 3) unlock('surface_master');
      if (this.stats.upgradesInstalled >= 3) unlock('shipwright');
      if (this.score >= 4500) unlock('deep_wealth');
      if (endReason === 'returned' && this.ship.hull >= this.ship.maxHull * 0.8) unlock('iron_hull');
      if (this.relicIds.size >= 6) unlock('complete_codex');
    },
    step(dt, controls) {
      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        return;
      }
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 24);
      if (this.activeToast) {
        this.activeToast.timer -= dt;
        if (this.activeToast.timer <= 0) this.activeToast = null;
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.y -= 24 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      // Gently animate planets and ambient stars on Title / Overlays too.
      if (this.screen === SCREEN.TITLE) {
        this.time += dt;
        this.camera.x = this.ship.x + 150;
        this.camera.y = this.ship.y - 30;
        this.trajectory = predictTrajectory(this.ship, this.galaxy.sites);
        return;
      }

      if (this.screen === SCREEN.COMPLETE || this.screen === SCREEN.STARMAP || this.screen === SCREEN.REFIT || this.screen === SCREEN.CODEX) {
        return;
      }

      this.time += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);

      if (this.screen === SCREEN.SURFACE && this.surface) {
        const surfEvents = stepSurfaceSession(this.surface, this, dt, controls);
        for (const ev of surfEvents) {
          if (ev.type === 'extracted') this.audioQueue.push('discovery');
          if (ev.type === 'oxygen_abort') this.leaveSurface(true);
        }
        if (this.timeRemaining <= 0) {
          this.leaveSurface(true);
          this.concludeExpedition('time_out');
        }
        return;
      }

      // Spaceflight simulation step.
      if (this.ship.scanCooldown > 0) this.ship.scanCooldown = Math.max(0, this.ship.scanCooldown - dt);
      if (this.ship.scorchTimer > 0) this.ship.scorchTimer = Math.max(0, this.ship.scorchTimer - dt);

      if (this.resonanceTimer > 0) {
        this.resonanceTimer -= dt;
        if (this.resonanceTimer <= 0) this.resonance = 1.0;
      }

      const physEvents = stepShipPhysics(this, dt, controls);
      for (const ev of physEvents) {
        if (ev.type === 'slingshot') {
          this.stats.peakResonance = Math.max(this.stats.peakResonance, ev.resonance);
          if (ev.lowFuelBonus) this.unlockedMedals.add('fume_rider');
          this.hitstop = 0.045;
          this.shake = Math.max(this.shake, 7);
          this.audioQueue.push('slingshot');
          this.addFloatingText(this.ship.x, this.ship.y - 26, `SLINGSHOT +${ev.fuelGain} FUEL · ${ev.resonance.toFixed(1)}x`, '#57cc99');
          this.pushLog({
            tag: 'SLING',
            title: `${ev.site.name} Periapsis Whip`,
            site: SECTORS[ev.site.sector].name,
            credits: 0,
            detail: `+${ev.fuelGain} Fuel · Resonance ${ev.resonance.toFixed(1)}x`,
            accent: '#57cc99',
          });
          this.spawnBurst(this.ship.x, this.ship.y, '#57cc99', 18);
        } else if (ev.type === 'impact' || ev.type === 'asteroid_hit') {
          this.shake = Math.max(this.shake, 9);
          this.hitstop = 0.03;
          this.audioQueue.push('impact');
          this.addFloatingText(this.ship.x, this.ship.y - 20, `HULL -${ev.damage}`, '#e55934');
          this.spawnBurst(this.ship.x, this.ship.y, '#e55934', 14);
        }
      }

      const discoveries = updateScanWaves(this, dt);
      if (discoveries.length > 0) {
        this.audioQueue.push('discovery');
        for (const d of discoveries) {
          this.spawnBurst(d.site.x, d.site.y, d.site.biome === 'abyssal_core' ? '#ffd17a' : '#3ec6c6', 22);
        }
      }

      // Thrust plume particles.
      if (this.ship.thrusting) {
        const backX = this.ship.x - Math.cos(this.ship.angle) * 18;
        const backY = this.ship.y - Math.sin(this.ship.angle) * 18;
        this.particles.push({
          x: backX + (Math.random() - 0.5) * 4,
          y: backY + (Math.random() - 0.5) * 4,
          vx: this.ship.vx * 0.2 - Math.cos(this.ship.angle) * (110 + Math.random() * 80),
          vy: this.ship.vy * 0.2 - Math.sin(this.ship.angle) * (110 + Math.random() * 80),
          color: Math.random() > 0.35 ? '#7af0e8' : '#ffd17a',
          size: 2.2 + Math.random() * 2.6,
          life: 0.34,
          maxLife: 0.34,
        });
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // Update sector progress & camera tracking (lead slightly toward velocity vector).
      const dist = hypot(this.ship.x, this.ship.y);
      const sec = sectorForDistance(dist);
      if (sec.id > this.stats.maxSectorReached) {
        this.stats.maxSectorReached = sec.id;
        this.pushLog({
          tag: 'SECTOR',
          title: `Entered Sector ${sec.code}: ${sec.name}`,
          site: `${sec.rewardMult.toFixed(1)}x Survey Multiplier`,
          credits: 0,
          detail: sec.subtitle,
          accent: sec.accent,
        });
      }

      const speed = hypot(this.ship.vx, this.ship.vy);
      const targetZoom = clamp(0.95 - speed * 0.00055, 0.72, 0.96);
      const leadX = this.ship.x + this.ship.vx * 0.28;
      const leadY = this.ship.y + this.ship.vy * 0.28;
      this.camera.x += (leadX - this.camera.x) * Math.min(1, dt * 4.8);
      this.camera.y += (leadY - this.camera.y) * Math.min(1, dt * 4.8);
      this.camera.zoom += (targetZoom - this.camera.zoom) * Math.min(1, dt * 2.5);

      this.trajectory = predictTrajectory(this.ship, this.galaxy.sites);
      this.evaluateMedals();

      // End conditions: hull breach or oxygen expiry.
      if (this.ship.hull <= 0) {
        this.concludeExpedition('hull_lost');
      } else if (this.timeRemaining <= 0) {
        this.concludeExpedition('time_out');
      }
    },
    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const sp = 45 + Math.random() * 145;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          size: 2.2 + Math.random() * 3,
          life: 0.55 + Math.random() * 0.3,
          maxLife: 0.85,
        });
      }
    },
  };

  world.reset(seed, modeId);
  return world;
}

export function gradeExpedition(score, charted, coreScanned, reason) {
  if (reason === 'hull_lost') return { letter: 'D', title: 'Hull Lost in Frontier' };
  if (score >= 5200 && coreScanned) return { letter: 'S', title: 'Grand Astrolabe Cartographer' };
  if (score >= 3400 || charted >= 10) return { letter: 'A', title: 'Master Frontier Surveyor' };
  if (score >= 1900 || charted >= 6) return { letter: 'B', title: 'Chartered Deep Navigator' };
  if (score >= 900) return { letter: 'C', title: 'Outer Reach Scout' };
  return { letter: 'C', title: 'Apprentice Mariner' };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function getMedalsSummary(world) {
  return MEDALS.map((m) => ({ ...m, unlocked: world.unlockedMedals.has(m.id) }));
}
