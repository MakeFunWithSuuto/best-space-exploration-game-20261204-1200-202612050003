// Unified keyboard and mouse input controller with clickable HUD hit-testing
// and world-coordinate cursor projection for both orbital flight and rover surveys.

import { ROVER_SPEC, SCREEN, VIEW } from './config.js';

export function createInputController(canvas, world, onAction) {
  const keys = new Set();
  const pointer = { x: VIEW.width * 0.5, y: VIEW.height * 0.5, down: false, rightDown: false };
  let buttons = [];

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW.width,
      y: ((clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  function screenToWorld(sx, sy) {
    const z = world.camera.zoom || 1;
    return {
      x: world.camera.x + (sx - VIEW.width * 0.5) / z,
      y: world.camera.y + (sy - VIEW.height * 0.5) / z,
    };
  }

  function screenToSurface(sx, sy) {
    const ox = (VIEW.width - ROVER_SPEC.arenaWidth) * 0.5;
    const oy = (VIEW.height - ROVER_SPEC.arenaHeight) * 0.5 + 10;
    return { x: sx - ox, y: sy - oy };
  }

  function handleKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);

    if (e.repeat) return;

    if (world.screen === SCREEN.TITLE && (code === 'Enter' || code === 'Space')) {
      onAction('launch');
      return;
    }
    if (code === 'Space') onAction('scan');
    else if (code === 'KeyE' || code === 'Enter') onAction('interact');
    else if (code === 'Tab') onAction('toggle_map');
    else if (code === 'KeyU') onAction('toggle_refit');
    else if (code === 'KeyL') onAction('toggle_codex');
    else if (code === 'KeyM') onAction('toggle_mute');
    else if (code === 'KeyR' && world.screen === SCREEN.COMPLETE) onAction('restart');
    else if (code === 'Escape') onAction('close_overlay');
  }

  function handleKeyUp(e) {
    keys.delete(e.code);
  }

  function handlePointerMove(e) {
    const pt = toLogical(e.clientX, e.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
  }

  function handlePointerDown(e) {
    canvas.focus();
    const pt = toLogical(e.clientX, e.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;

    if (e.button === 2) {
      pointer.rightDown = true;
      onAction('scan');
      return;
    }

    // Check clickable HUD buttons first.
    for (let i = buttons.length - 1; i >= 0; i -= 1) {
      const b = buttons[i];
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
        onAction(b.action, b.payload);
        return;
      }
    }

    if (world.screen === SCREEN.STARMAP) {
      onAction('map_click', pt);
      return;
    }

    pointer.down = true;
  }

  function handlePointerUp(e) {
    if (e.button === 2) pointer.rightDown = false;
    else pointer.down = false;
  }

  function handleContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('contextmenu', handleContextMenu);

  return {
    setButtons(list) {
      buttons = list;
    },
    getPointer() {
      return pointer;
    },
    sample() {
      return {
        thrust: keys.has('KeyW') || keys.has('ArrowUp'),
        brake: keys.has('KeyS') || keys.has('ArrowDown'),
        left: keys.has('KeyA') || keys.has('ArrowLeft'),
        right: keys.has('KeyD') || keys.has('ArrowRight'),
        drill: keys.has('KeyF'),
        mouseThrust: pointer.down,
        aimWorld: screenToWorld(pointer.x, pointer.y),
        surfaceMouse: screenToSurface(pointer.x, pointer.y),
      };
    },
    destroy() {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('contextmenu', handleContextMenu);
    },
  };
}
