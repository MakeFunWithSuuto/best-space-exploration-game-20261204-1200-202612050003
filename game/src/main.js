// Application entry point: canvas DPR scaling, fixed-timestep loop, input routing,
// WebAudio synthesizer, and clean dispatch between orbital space and planetary surface views.

import { GALAXY_RADIUS, SCREEN, STEP, VIEW } from './config.js';
import { createAudioEngine } from './audio.js';
import { renderHud } from './hud.js';
import { createInputController } from './input.js';
import { renderSpaceView } from './render-space.js';
import { renderSurfaceView } from './render-surface.js';
import { isAtHomeWaystation, isDockedAtWaystation } from './upgrades.js';
import { createWorld } from './world.js';
import { hypot } from './random.js';

const canvas = document.getElementById('game'), statusEl = document.getElementById('status'), ctx = canvas.getContext('2d');
const seedParam = Number.parseInt(new URLSearchParams(window.location.search).get('seed') || '1', 10);
const world = createWorld(Number.isFinite(seedParam) ? seedParam : 1, 'expedition', 'meridian');
const audio = createAudioEngine();

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW.width * dpr); canvas.height = Math.round(VIEW.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function handleAction(action, payload) {
  if (action === 'select_mode') world.reset(world.seed, payload, world.shipClass.id);
  else if (action === 'select_ship') world.reset(world.seed, world.mode.id, payload);
  else if (action === 'launch') world.startExpedition(world.mode.id, world.shipClass.id);
  else if (action === 'scan') world.fireScan();
  else if (action === 'probe') world.launchProbe();
  else if (action === 'interact') world.interactNearby();
  else if (action === 'toggle_map' || action === 'toggle_refit' || action === 'toggle_codex') {
    const t = action === 'toggle_map' ? SCREEN.STARMAP : action === 'toggle_refit' ? SCREEN.REFIT : SCREEN.CODEX;
    world.screen = world.screen === t ? SCREEN.SPACE : world.screen === SCREEN.SPACE ? t : world.screen;
  } else if (action === 'close_overlay' && [SCREEN.STARMAP, SCREEN.REFIT, SCREEN.CODEX].includes(world.screen)) world.screen = SCREEN.SPACE;
  else if (action === 'buy_upgrade') world.buyUpgrade(payload);
  else if (action === 'finish_expedition') world.concludeExpedition(isAtHomeWaystation(world) ? 'returned' : isDockedAtWaystation(world) ? 'outpost' : 'aborted');
  else if (action === 'restart') { world.reset((world.seed % 997) + 1, world.mode.id, world.shipClass.id); world.startExpedition(world.mode.id, world.shipClass.id); }
  else if (action === 'start_free') { world.reset((world.seed % 997) + 1, 'free', world.shipClass.id); world.startExpedition('free', world.shipClass.id); }
  else if (action === 'toggle_mute') audio.toggleMute();
  else if (action === 'map_click' && payload) {
    const scale = 272 / GALAXY_RADIUS;
    let best = null, bestD = 34;
    for (const s of world.galaxy.sites) {
      if (s.hidden) continue;
      const d = hypot(payload.x - (440 + s.x * scale), payload.y - (382 + s.y * scale));
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) world.waypointId = best.id;
  }
}

const input = createInputController(canvas, world, handleAction);

function drawFrame() {
  ctx.save();
  if (world.shake > 0.2) ctx.translate((Math.random() - 0.5) * world.shake * 1.4, (Math.random() - 0.5) * world.shake * 1.4);
  if (world.screen === SCREEN.SURFACE && world.surface) renderSurfaceView(ctx, world);
  else renderSpaceView(ctx, world);
  ctx.restore();
  input.setButtons(renderHud(ctx, world, audio.isMuted()));
}

let pausedLoop = false, lastTime = performance.now(), accumulator = 0, statusTick = 0;
window.__KEPLER_API__ = { world, drawFrame, pause: (v) => { pausedLoop = Boolean(v); } };

function tick(now) {
  if (!pausedLoop) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now; accumulator += dt;
    const controls = input.sample();
    while (accumulator >= STEP) { world.step(STEP, controls); accumulator -= STEP; }
    while (world.audioQueue.length > 0) audio.playEvent(world.audioQueue.shift());
    audio.setThrust(world.screen === SCREEN.SPACE && world.ship.thrusting);
    drawFrame();
    if ((statusTick += dt) > 1.5 && statusEl) {
      statusTick = 0;
      statusEl.textContent = `Kepler Drift: ${world.screen}, Fuel ${Math.round(world.ship.fuel)}, Hull ${Math.round(world.ship.hull)}, Credits ${world.credits}, Sites ${world.stats.sitesCharted}`;
    }
  } else lastTime = now;
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
