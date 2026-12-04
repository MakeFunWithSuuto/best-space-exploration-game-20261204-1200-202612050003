// Unified keyboard and mouse input controller with clickable HUD hit-testing
// and world/surface coordinate cursor projection.

import { SCREEN, VIEW } from './config.js';

export function createInputController(canvas, world, onAction) {
  const keys = new Set(), pointer = { x: VIEW.width * 0.5, y: VIEW.height * 0.5, down: false, rightDown: false };
  let buttons = [];

  const toLogical = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { x: ((cx - r.left) / r.width) * VIEW.width, y: ((cy - r.top) / r.height) * VIEW.height } : { x: 0, y: 0 };
  };
  const screenToWorld = (sx, sy) => { const z = world.camera.zoom || 1; return { x: world.camera.x + (sx - VIEW.width * 0.5) / z, y: world.camera.y + (sy - VIEW.height * 0.5) / z }; };
  const screenToSurface = (sx, sy) => (world.surface ? { x: world.surface.camera.x + (sx - VIEW.width * 0.5), y: world.surface.camera.y + (sy - VIEW.height * 0.5) } : { x: sx, y: sy });

  function handleKeyDown(e) {
    const c = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(c)) e.preventDefault();
    keys.add(c);
    if (e.repeat) return;
    if (world.screen === SCREEN.TITLE && (c === 'Enter' || c === 'Space')) { onAction('launch'); return; }
    if (c === 'Space') onAction('scan');
    else if (c === 'KeyQ') onAction('probe');
    else if (c === 'KeyE' || c === 'Enter') onAction('interact');
    else if (c === 'Tab') onAction('toggle_map');
    else if (c === 'KeyU') onAction('toggle_refit');
    else if (c === 'KeyL') onAction('toggle_codex');
    else if (c === 'KeyM') onAction('toggle_mute');
    else if (c === 'KeyR' && world.screen === SCREEN.COMPLETE) onAction('restart');
    else if (c === 'Escape') onAction('close_overlay');
  }
  const handleKeyUp = (e) => keys.delete(e.code);
  const handlePointerMove = (e) => { const pt = toLogical(e.clientX, e.clientY); pointer.x = pt.x; pointer.y = pt.y; };
  function handlePointerDown(e) {
    canvas.focus();
    const pt = toLogical(e.clientX, e.clientY); pointer.x = pt.x; pointer.y = pt.y;
    if (e.button === 2) { pointer.rightDown = true; onAction('scan'); return; }
    for (let i = buttons.length - 1; i >= 0; i -= 1) {
      const b = buttons[i];
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) { onAction(b.action, b.payload); return; }
    }
    if (world.screen === SCREEN.STARMAP) { onAction('map_click', pt); return; }
    pointer.down = true;
  }
  const handlePointerUp = (e) => { if (e.button === 2) pointer.rightDown = false; else pointer.down = false; };
  const handleContextMenu = (e) => e.preventDefault();

  window.addEventListener('keydown', handleKeyDown); window.addEventListener('keyup', handleKeyUp);
  canvas.addEventListener('pointermove', handlePointerMove); canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointerup', handlePointerUp); canvas.addEventListener('contextmenu', handleContextMenu);

  return {
    setButtons(list) { buttons = list; },
    getPointer() { return pointer; },
    sample() {
      return {
        thrust: keys.has('KeyW') || keys.has('ArrowUp'), brake: keys.has('KeyS') || keys.has('ArrowDown'),
        left: keys.has('KeyA') || keys.has('ArrowLeft'), right: keys.has('KeyD') || keys.has('ArrowRight'),
        drill: keys.has('KeyF'), mouseThrust: pointer.down,
        aimWorld: screenToWorld(pointer.x, pointer.y), surfaceMouse: screenToSurface(pointer.x, pointer.y),
      };
    },
    destroy() {
      window.removeEventListener('keydown', handleKeyDown); window.removeEventListener('keyup', handleKeyUp);
      canvas.removeEventListener('pointermove', handlePointerMove); canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp); canvas.removeEventListener('contextmenu', handleContextMenu);
    },
  };
}
