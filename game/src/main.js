// Application entry point: initializes canvas scaling, fixed-timestep loop,
// input routing, WebAudio synthesizer, accessibility status, and ?shot= staging.

import { GALAXY_RADIUS, SCREEN, STEP, VIEW } from './config.js';
import { createAudioEngine } from './audio.js';
import { renderHud } from './hud.js';
import { createInputController } from './input.js';
import { renderViewport } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';
import { hypot } from './random.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '1', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 1;

const world = createWorld(seed, 'expedition');
const audio = createAudioEngine();

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW.width * dpr);
  canvas.height = Math.round(VIEW.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function handleAction(action, payload) {
  if (action === 'select_mode') {
    world.reset(world.seed, payload);
  } else if (action === 'launch') {
    world.startExpedition(world.mode.id);
  } else if (action === 'scan') {
    world.fireScan();
  } else if (action === 'interact') {
    world.interactNearby();
  } else if (action === 'toggle_map') {
    if (world.screen === SCREEN.SPACE) world.screen = SCREEN.STARMAP;
    else if (world.screen === SCREEN.STARMAP) world.screen = SCREEN.SPACE;
  } else if (action === 'toggle_refit') {
    if (world.screen === SCREEN.SPACE) world.screen = SCREEN.REFIT;
    else if (world.screen === SCREEN.REFIT) world.screen = SCREEN.SPACE;
  } else if (action === 'toggle_codex') {
    if (world.screen === SCREEN.SPACE) world.screen = SCREEN.CODEX;
    else if (world.screen === SCREEN.CODEX) world.screen = SCREEN.SPACE;
  } else if (action === 'close_overlay') {
    if (world.screen === SCREEN.STARMAP || world.screen === SCREEN.REFIT || world.screen === SCREEN.CODEX) {
      world.screen = SCREEN.SPACE;
    }
  } else if (action === 'buy_upgrade') {
    world.buyUpgrade(payload);
  } else if (action === 'finish_expedition') {
    const atHome = world.ship.nearbySite && world.ship.nearbySite.id === 'aethel_station';
    world.concludeExpedition(atHome ? 'returned' : 'returned');
  } else if (action === 'restart') {
    world.reset((world.seed % 997) + 1, world.mode.id);
    world.startExpedition(world.mode.id);
  } else if (action === 'start_free') {
    world.reset((world.seed % 997) + 1, 'free');
    world.startExpedition('free');
  } else if (action === 'toggle_mute') {
    audio.toggleMute();
  } else if (action === 'map_click' && payload) {
    const cx = 460;
    const cy = 382;
    const scale = 278 / GALAXY_RADIUS;
    let best = null;
    let bestDist = 34;
    for (const s of world.galaxy.sites) {
      const sx = cx + s.x * scale;
      const sy = cy + s.y * scale;
      const d = hypot(payload.x - sx, payload.y - sy);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best) world.waypointId = best.id;
  }
}

const input = createInputController(canvas, world, handleAction);

function drawFrame() {
  renderViewport(ctx, world);
  const buttons = renderHud(ctx, world, audio.isMuted());
  input.setButtons(buttons);
}

if (shotName) {
  stageShot(shotName, world);
  drawFrame();
  if (statusEl) statusEl.textContent = `Kepler Drift screenshot staged: ${shotName}`;
} else {
  let lastTime = performance.now();
  let accumulator = 0;
  let statusTick = 0;

  function tick(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += dt;

    const controls = input.sample();
    while (accumulator >= STEP) {
      world.step(STEP, controls);
      accumulator -= STEP;
    }

    while (world.audioQueue.length > 0) {
      audio.playEvent(world.audioQueue.shift());
    }
    audio.setThrust(world.screen === SCREEN.SPACE && world.ship.thrusting);

    drawFrame();

    statusTick += dt;
    if (statusTick > 1.5 && statusEl) {
      statusTick = 0;
      statusEl.textContent = `Kepler Drift: ${world.screen}, Fuel ${Math.round(world.ship.fuel)}, Hull ${Math.round(world.ship.hull)}, Credits ${world.credits}, Sites ${world.stats.sitesCharted}`;
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}
