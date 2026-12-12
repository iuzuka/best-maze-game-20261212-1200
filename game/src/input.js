// Lentera Labirin — input.js
// One job: turn keyboard and mouse into movement intents. The game loop
// decides what happens with them; this file only records them.

import { DIRS } from './maze.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export function makeInput(canvas) {
  const held = new Set(); // direction objects currently held down
  let clickCell = null; // {x, y} maze cell the player clicked, or null
  let anyKey = false; // any key pressed since last read (title screens)
  let mapToggle = false; // M pressed: show the big map
  let pauseToggle = false; // P pressed: pause
  let restartToggle = false; // R pressed: restart

  function onKeyDown(e) {
    if (e.repeat) return;
    const dir = KEY_DIRS[e.code];
    if (dir) {
      held.add(dir);
      e.preventDefault();
    }
    if (e.code === 'KeyM') mapToggle = true;
    if (e.code === 'KeyP') pauseToggle = true;
    if (e.code === 'KeyR') restartToggle = true;
    if (e.code === 'Space' || e.code === 'Enter') anyKey = true;
    anyKey = true;
  }
  function onKeyUp(e) {
    const dir = KEY_DIRS[e.code];
    if (dir) held.delete(dir);
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clickCell = {
      px: (e.clientX - rect.left) * scaleX,
      py: (e.clientY - rect.top) * scaleY,
    };
    anyKey = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    // The first held direction, if any. Held keys win over a click path.
    heldDirection() {
      for (const d of held) return d;
      return null;
    },
    takeClick() {
      const c = clickCell;
      clickCell = null;
      return c;
    },
    takeAnyKey() {
      const v = anyKey;
      anyKey = false;
      return v;
    },
    takeMapToggle() {
      const v = mapToggle;
      mapToggle = false;
      return v;
    },
    takePauseToggle() {
      const v = pauseToggle;
      pauseToggle = false;
      return v;
    },
    takeRestartToggle() {
      const v = restartToggle;
      restartToggle = false;
      return v;
    },
    clear() {
      held.clear();
      clickCell = null;
    },
  };
}
