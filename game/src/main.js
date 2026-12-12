// Lentera Labirin — main.js
// One job: own the game state and the loop — levels, movement, pickups,
// oil, traps, timing, and the deterministic ?shot= poses for screenshots.

import { COLORS, LEVELS, TILE, VIEW_W, VIEW_H, OIL_MAX, OIL_DRAIN_PER_SEC, OIL_DEAD_END_MULT, OIL_PICKUP, OIL_OUT_PENALTY_SEC, SPIKE_PENALTY_SEC, COMPASS_SECONDS, PLAYER_SPEED_CELLS_PER_SEC, STORAGE_BEST } from './config.js';
import { makeRng } from './random.js';
import { generateMaze, isDeadEnd, canWalk, findPath, DIRS } from './maze.js';
import { makeRenderer } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeHud } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const renderer = makeRenderer(canvas);
const input = makeInput(canvas);
const audio = makeAudio();
const hud = makeHud(ctx);
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || null;
const SEED = Number(params.get('seed') || '1') || 1;
let titlePreview = null; // cached preview maze behind the title screen

const state = {
  mode: 'title', // title | playing | paused | levelclear | win | map
  prevMode: 'playing',
  level: 0,
  maze: null,
  rng: null,
  player: { cx: 0, cy: 0, px: 0, py: 0, from: null, to: null, t: 1 }, // cx/cy cell, px/py pixel
  path: [], // click-to-move queue of cells
  keysHeld: new Set(),
  keysTotal: 0,
  oil: OIL_MAX,
  elapsedMs: 0,
  levelMs: 0,
  steps: 0,
  compassLeft: 0,
  penaltyMs: 0,
  bestMs: loadBest(),
  deadEndWarned: false,
  shot: SHOT,
};

function loadBest() {
  try {
    const v = Number(localStorage.getItem(STORAGE_BEST));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}
function saveBest(ms) {
  try { localStorage.setItem(STORAGE_BEST, String(ms)); } catch { /* private mode */ }
}

function mazeOrigin(maze) {
  const scale = Math.min((VIEW_W - 40) / (maze.cols * TILE), (VIEW_H - 90) / (maze.rows * TILE));
  const w = maze.cols * TILE * scale;
  const h = maze.rows * TILE * scale;
  return { x: (VIEW_W - w) / 2, y: 44 + (VIEW_H - 90 - h) / 2, scale };
}

function startLevel(levelIdx) {
  const level = LEVELS[levelIdx];
  state.rng = makeRng(SEED * 1000 + levelIdx * 77 + 13);
  state.maze = generateMaze(level.cols, level.rows, level, state.rng);
  state.level = levelIdx;
  state.keysHeld = new Set();
  state.keysTotal = state.maze.doorCells.length;
  state.oil = OIL_MAX;
  state.levelMs = 0;
  state.compassLeft = 0;
  state.path = [];
  state.deadEndWarned = false;
  const s = state.maze.start;
  const origin = mazeOrigin(state.maze);
  state.player = {
    cx: s.x, cy: s.y,
    px: origin.x + (s.x + 0.5) * TILE * origin.scale,
    py: origin.y + (s.y + 0.5) * TILE * origin.scale,
    from: null, to: null, t: 1,
  };
  markExplored();
  input.clear();
}

function markExplored() {
  // The player's cell and its neighbours join the explored map.
  const m = state.maze;
  const { cx, cy } = state.player;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && x < m.cols && y >= 0 && y < m.rows) m.cells[y][x].explored = true;
    }
  }
}

function currentCell() {
  return state.maze.cells[state.player.cy][state.player.cx];
}

function tryStep(dir) {
  const p = state.player;
  if (p.t < 1) return false; // still gliding between cells
  const from = currentCell();
  if (!canWalk(state.maze, from, dir, state.keysHeld)) {
    audio.bump();
    return false;
  }
  const nx = p.cx + dir.dx;
  const ny = p.cy + dir.dy;
  p.from = { cx: p.cx, cy: p.cy };
  p.to = { cx: nx, cy: ny };
  p.t = 0;
  return true;
}

function arriveCell() {
  const p = state.player;
  p.cx = p.to.cx;
  p.cy = p.to.cy;
  p.from = null;
  p.to = null;
  p.t = 1;
  state.steps++;
  audio.step();
  markExplored();
  const cell = currentCell();
  if (cell.type === 'key') {
    // Keys are universal: any key opens any one locked door.
    state.keysHeld.add(`key-${state.keysHeld.size}-${state.steps}`);
    cell.type = 'floor';
    audio.key();
    announce('Kunci didapat! Pintu terkunci bisa dibuka.');
  }
  if (cell.type === 'door') {
    // Opening a door spends one key.
    const [spent] = state.keysHeld;
    state.keysHeld.delete(spent);
    cell.type = 'floor';
    audio.door();
  }
  if (cell.type === 'oil') {
    state.oil = Math.min(OIL_MAX, state.oil + OIL_PICKUP);
    cell.type = 'floor';
    audio.oil();
  }
  if (cell.type === 'compass') {
    state.compassLeft = COMPASS_SECONDS;
    cell.type = 'floor';
    audio.compass();
    announce('Kompas aktif: cahaya menunjukkan jalan keluar selama 10 detik.');
  }
  if (cell.type === 'spike') {
    state.penaltyMs += SPIKE_PENALTY_SEC * 1000;
    cell.type = 'floor';
    audio.spike();
    announce('Jebakan duri! Penalti +5 detik.');
  }
  if (isDeadEnd(state.maze, cell) && !state.deadEndWarned) {
    state.deadEndWarned = true;
    audio.deadEnd();
    announce('Jalan buntu — minyak terkuras lebih cepat di sini.');
  } else if (!isDeadEnd(state.maze, cell)) {
    state.deadEndWarned = false;
  }
  if (cell.type === 'exit') {
    if (state.level < LEVELS.length - 1) {
      state.mode = 'levelclear';
      audio.levelClear();
    } else {
      state.mode = 'win';
      audio.win();
      if (!state.bestMs || state.elapsedMs < state.bestMs) {
        state.bestMs = state.elapsedMs;
        saveBest(state.elapsedMs);
      }
    }
  }
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function update(dtMs) {
  const dt = dtMs / 1000;
  if (state.mode !== 'playing') return;

  state.elapsedMs += dtMs;
  state.levelMs += dtMs;
  if (state.compassLeft > 0) state.compassLeft = Math.max(0, state.compassLeft - dt);

  // Oil drains as you walk; faster in dead ends.
  const cell = currentCell();
  const drain = OIL_DRAIN_PER_SEC * (isDeadEnd(state.maze, cell) ? OIL_DEAD_END_MULT : 1);
  state.oil -= drain * dt;
  if (state.oil <= 0) {
    state.oil = 30;
    state.penaltyMs += OIL_OUT_PENALTY_SEC * 1000;
    audio.lanternOut();
    announce('Lentera padam! Penalti +8 detik, minyak terisi 30.');
  }

  // Keyboard wins over a click path.
  const dir = input.heldDirection();
  if (dir) {
    state.path = [];
    tryStep(dir);
  } else if (state.path.length > 0 && state.player.t >= 1) {
    const next = state.path[0];
    const dx = next.x - state.player.cx;
    const dy = next.y - state.player.cy;
    const step = DIRS.find((d) => d.dx === dx && d.dy === dy);
    if (step && tryStep(step)) state.path.shift();
    else state.path = [];
  }

  // Glide between cells.
  const p = state.player;
  if (p.t < 1) {
    p.t = Math.min(1, p.t + dt * PLAYER_SPEED_CELLS_PER_SEC);
    const origin = mazeOrigin(state.maze);
    const t = TILE * origin.scale;
    const fx = origin.x + (p.from.cx + 0.5) * t;
    const fy = origin.y + (p.from.cy + 0.5) * t;
    const tx = origin.x + (p.to.cx + 0.5) * t;
    const ty = origin.y + (p.to.cy + 0.5) * t;
    p.px = fx + (tx - fx) * p.t;
    p.py = fy + (ty - fy) * p.t;
    if (p.t >= 1) arriveCell();
  }

  // Click-to-move: translate the click into a maze cell and pathfind.
  const click = input.takeClick();
  if (click) {
    const origin = mazeOrigin(state.maze);
    const t = TILE * origin.scale;
    const gx = Math.floor((click.px - origin.x) / t);
    const gy = Math.floor((click.py - origin.y) / t);
    if (gx >= 0 && gx < state.maze.cols && gy >= 0 && gy < state.maze.rows) {
      const target = state.maze.cells[gy][gx];
      const path = findPath(
        state.maze.cells, state.maze.cols, state.maze.rows,
        currentCell(), target,
        (c) => c.type !== 'door' || state.keysHeld.size > 0,
      );
      state.path = path.slice(1);
    }
  }

  if (input.takeMapToggle()) {
    state.prevMode = 'playing';
    state.mode = 'map';
  }
  if (input.takePauseToggle()) state.mode = 'paused';
  if (input.takeRestartToggle()) startLevel(state.level);
}

function draw() {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (state.mode === 'title') {
    // Title screen: a preview maze glows behind the panel (cached: same seed).
    if (!titlePreview) {
      titlePreview = generateMaze(15, 15, LEVELS[0], makeRng(SEED * 1000 + 13));
    }
    const preview = titlePreview;
    const origin = mazeOrigin(preview);
    renderer.drawExitBeacon(preview, origin, origin.scale);
    renderer.drawMaze(preview, origin, origin.scale, false);
    hud.title(state);
    return;
  }

  const m = state.maze;
  const origin = mazeOrigin(m);
  const flicker = 0.5 + 0.5 * Math.sin(Date.now() / 170);
  const lightRadius = (TILE * origin.scale * 3.2) * (0.55 + (state.oil / OIL_MAX) * 0.45);

  renderer.drawExitBeacon(m, origin, origin.scale);
  renderer.drawMaze(m, origin, origin.scale, false);
  renderer.drawPlayer(state.player.px, state.player.py, lightRadius, flicker);
  renderer.applyDarkness(
    state.player.px, state.player.py, lightRadius,
    state.compassLeft > 0, m, origin, origin.scale,
  );
  hud.drawTop({ ...state, maze: m });
  hud.drawMinimap(m, state.player, false);

  if (state.mode === 'map') {
    ctx.fillStyle = 'rgba(3, 5, 10, 0.86)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    hud.drawMinimap(m, state.player, true);
  }
  if (state.mode === 'paused') hud.paused();
  if (state.mode === 'levelclear') hud.levelClear(state);
  if (state.mode === 'win') hud.win(state);
}

let last = performance.now();
let framesDrawn = 0;
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;

  if (state.mode === 'title' && input.takeAnyKey()) {
    audio.unlock();
    state.mode = 'playing';
  } else if (state.mode === 'levelclear' && input.takeAnyKey()) {
    startLevel(state.level + 1);
    state.mode = 'playing';
  } else if (state.mode === 'win' && input.takeRestartToggle()) {
    state.elapsedMs = 0;
    state.steps = 0;
    state.penaltyMs = 0;
    startLevel(0);
    state.mode = 'playing';
  } else if (state.mode === 'map' && (input.takeMapToggle() || input.takeAnyKey())) {
    state.mode = 'playing';
  } else if (state.mode === 'paused' && input.takePauseToggle()) {
    state.mode = 'playing';
  }

  update(dt);
  draw();
  framesDrawn++;
  // Screenshot helper signal: the canvas holds a finished frame.
  if (framesDrawn === 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// ---- Deterministic screenshot poses (?shot=...&seed=1) ----
function applyShot() {
  if (!state.shot) return;
  if (state.shot === 'start') {
    state.mode = 'title';
    return;
  }
  startLevel(0);
  state.mode = 'playing';
  if (state.shot === 'play') {
    // Mid-run: walk the solution path a few cells in and mark a trail explored.
    const path = findPath(
      state.maze.cells, state.maze.cols, state.maze.rows,
      state.maze.start, state.maze.exit, () => true,
    );
    const mid = path[Math.min(9, path.length - 1)];
    state.player.cx = mid.x;
    state.player.cy = mid.y;
    const origin = mazeOrigin(state.maze);
    state.player.px = origin.x + (mid.x + 0.5) * TILE * origin.scale;
    state.player.py = origin.y + (mid.y + 0.5) * TILE * origin.scale;
    for (const c of path.slice(0, 10)) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = c.x + dx, y = c.y + dy;
          if (x >= 0 && x < state.maze.cols && y >= 0 && y < state.maze.rows) {
            state.maze.cells[y][x].explored = true;
          }
        }
      }
    }
    state.elapsedMs = 48200;
    state.levelMs = 48200;
    state.steps = 24;
    state.oil = 71;
  }
  if (state.shot === 'map') {
    // Most of the map explored, player near the exit.
    for (let y = 0; y < state.maze.rows; y++) {
      for (let x = 0; x < state.maze.cols; x++) {
        if (state.rng.next() < 0.72) state.maze.cells[y][x].explored = true;
      }
    }
    const path = findPath(
      state.maze.cells, state.maze.cols, state.maze.rows,
      state.maze.start, state.maze.exit, () => true,
    );
    const near = path[path.length - 2];
    state.player.cx = near.x;
    state.player.cy = near.y;
    const origin = mazeOrigin(state.maze);
    state.player.px = origin.x + (near.x + 0.5) * TILE * origin.scale;
    state.player.py = origin.y + (near.y + 0.5) * TILE * origin.scale;
    state.elapsedMs = 134000;
    state.levelMs = 134000;
    state.steps = 61;
    state.oil = 58;
    state.mode = 'map';
  }
  if (state.shot === 'end') {
    state.mode = 'win';
    state.elapsedMs = 187400;
    state.levelMs = 187400;
    state.steps = 96;
    state.oil = 44;
    state.bestMs = 187400;
  }
}

applyShot();
if (!state.shot) {
  // Interactive play starts on the title screen with a fresh level behind it.
  startLevel(0);
  state.mode = 'title';
}
requestAnimationFrame(frame);
