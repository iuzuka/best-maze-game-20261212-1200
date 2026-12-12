// Lentera Labirin — config.js
// One job: every tunable number and colour in one place.

export const TILE = 34; // px per maze cell on the main canvas
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const COLORS = {
  bg: '#070a12',
  wall: '#101827',
  wallEdge: '#1e2c44',
  floor: '#141a26',
  floorAlt: '#111722',
  exploredFloor: '#1a2233',
  player: '#ffd27a',
  playerRing: '#fff3c4',
  exit: '#ffd700',
  exitGlow: '#ffea8a',
  door: '#c98a2e',
  doorFrame: '#8a5a13',
  key: '#ffe066',
  oil: '#7fd4ff',
  compass: '#ff9ecf',
  spike: '#e5484d',
  spikeBase: '#3a1518',
  text: '#e8e2d0',
  dim: '#8b93a7',
  hudBg: 'rgba(7, 10, 18, 0.72)',
  minimapBg: 'rgba(7, 10, 18, 0.78)',
  minimapWall: '#5b6b8c',
  minimapFloor: '#2c3a55',
  minimapPlayer: '#ffd27a',
  minimapExit: '#ffd700',
};

// Levels: size grows, more locks and traps each time.
export const LEVELS = [
  { cols: 15, rows: 15, doors: 1, keys: 1, oils: 3, compasses: 1, spikes: 4, braid: 0.10 },
  { cols: 21, rows: 21, doors: 2, keys: 2, oils: 4, compasses: 1, spikes: 8, braid: 0.14 },
  { cols: 27, rows: 27, doors: 3, keys: 3, oils: 5, compasses: 1, spikes: 12, braid: 0.18 },
];

export const OIL_MAX = 100;
export const OIL_DRAIN_PER_SEC = 1.6; // walking drains the lantern
export const OIL_DEAD_END_MULT = 2.2; // dead ends drink oil faster
export const OIL_PICKUP = 34;
export const OIL_OUT_PENALTY_SEC = 8; // lantern dies: +8 s and oil refills to 30
export const SPIKE_PENALTY_SEC = 5;
export const COMPASS_SECONDS = 10;
export const PLAYER_SPEED_CELLS_PER_SEC = 7.5;

export const STORAGE_BEST = 'lentera-labirin-best-ms';
