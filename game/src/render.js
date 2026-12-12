// Lentera Labirin — render.js
// One job: paint the maze, its items, the player and the lantern light.

import { COLORS, TILE } from './config.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = canvas.width;
  dark.height = canvas.height;
  const dctx = dark.getContext('2d');

  function cellCenter(cx, cy, origin) {
    return { x: origin.x + cx * TILE + TILE / 2, y: origin.y + cy * TILE + TILE / 2 };
  }

  function drawMaze(maze, origin, scale, exploredOnly) {
    const t = TILE * scale;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const c = maze.cells[y][x];
        if (exploredOnly && !c.explored) continue;
        const px = origin.x + x * t;
        const py = origin.y + y * t;
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floor : COLORS.floorAlt;
        ctx.fillRect(px, py, t, t);
        // Items sit on the floor, readable at a glance.
        if (c.type === 'key') drawKey(px + t / 2, py + t / 2, t * 0.28);
        if (c.type === 'oil') drawOil(px + t / 2, py + t / 2, t * 0.26);
        if (c.type === 'compass') drawCompass(px + t / 2, py + t / 2, t * 0.28);
        if (c.type === 'spike') drawSpikes(px, py, t);
        if (c.type === 'door') {
          ctx.fillStyle = COLORS.door;
          ctx.fillRect(px + t * 0.12, py + t * 0.08, t * 0.76, t * 0.84);
          ctx.fillStyle = COLORS.doorFrame;
          ctx.fillRect(px + t * 0.44, py + t * 0.38, t * 0.12, t * 0.24);
        }
        if (c.type === 'exit') {
          const pulse = 0.75 + 0.25 * Math.sin(Date.now() / 280);
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.fillStyle = COLORS.exit;
          ctx.beginPath();
          ctx.arc(px + t / 2, py + t / 2, t * 0.30, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = COLORS.exitGlow;
          ctx.beginPath();
          ctx.arc(px + t / 2, py + t / 2, t * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (c.type === 'start') {
          ctx.strokeStyle = COLORS.playerRing;
          ctx.lineWidth = Math.max(1, t * 0.05);
          ctx.strokeRect(px + t * 0.18, py + t * 0.18, t * 0.64, t * 0.64);
        }
      }
    }
    // Walls as thick lines so corridors read instantly.
    ctx.strokeStyle = COLORS.wallEdge;
    ctx.lineWidth = Math.max(2, t * 0.10);
    ctx.lineCap = 'square';
    ctx.beginPath();
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const c = maze.cells[y][x];
        if (exploredOnly && !c.explored) continue;
        const px = origin.x + x * t;
        const py = origin.y + y * t;
        if (c.walls.N) { ctx.moveTo(px, py); ctx.lineTo(px + t, py); }
        if (c.walls.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + t); }
        if (y === maze.rows - 1 && c.walls.S) { ctx.moveTo(px, py + t); ctx.lineTo(px + t, py + t); }
        if (x === maze.cols - 1 && c.walls.E) { ctx.moveTo(px + t, py); ctx.lineTo(px + t, py + t); }
      }
    }
    ctx.stroke();
  }

  function drawKey(x, y, r) {
    ctx.strokeStyle = COLORS.key;
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + r * 0.25, y);
    ctx.lineTo(x + r * 1.1, y);
    ctx.moveTo(x + r * 0.8, y);
    ctx.lineTo(x + r * 0.8, y + r * 0.5);
    ctx.stroke();
  }

  function drawOil(x, y, r) {
    ctx.fillStyle = COLORS.oil;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.9, y + r * 0.2, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.9, y + r * 0.2, x, y - r);
    ctx.fill();
  }

  function drawCompass(x, y, r) {
    ctx.strokeStyle = COLORS.compass;
    ctx.lineWidth = Math.max(2, r * 0.2);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.compass;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.6);
    ctx.lineTo(x + r * 0.25, y + r * 0.3);
    ctx.lineTo(x - r * 0.25, y + r * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  function drawSpikes(px, py, t) {
    ctx.fillStyle = COLORS.spikeBase;
    ctx.fillRect(px + t * 0.08, py + t * 0.08, t * 0.84, t * 0.84);
    ctx.fillStyle = COLORS.spike;
    for (let i = 0; i < 3; i++) {
      const sx = px + t * (0.22 + i * 0.28);
      ctx.beginPath();
      ctx.moveTo(sx - t * 0.09, py + t * 0.78);
      ctx.lineTo(sx, py + t * 0.3);
      ctx.lineTo(sx + t * 0.09, py + t * 0.78);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPlayer(px, py, radius, flicker) {
    // Warm lantern glow around the player, then the player itself.
    const glow = ctx.createRadialGradient(px, py, radius * 0.1, px, py, radius);
    glow.addColorStop(0, `rgba(255, 205, 110, ${0.20 + flicker * 0.05})`);
    glow.addColorStop(1, 'rgba(255, 205, 110, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(px, py, TILE * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.playerRing;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, TILE * 0.26, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawExitBeacon(maze, origin, scale) {
    // A column of light marks the exit so it stays findable across the dark.
    const t = TILE * scale;
    const ex = origin.x + maze.exit.x * t + t / 2;
    const ey = origin.y + maze.exit.y * t + t / 2;
    const grad = ctx.createLinearGradient(ex, origin.y, ex, ey + t);
    grad.addColorStop(0, 'rgba(255, 215, 0, 0)');
    grad.addColorStop(1, 'rgba(255, 215, 0, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(ex - t * 0.18, origin.y, t * 0.36, ey - origin.y + t / 2);
  }

  function applyDarkness(playerPx, playerPy, lightRadius, compassActive, maze, origin, scale) {
    // Darkness lives on its own canvas: fill it dark, punch lantern holes
    // in it, then paint it over the maze. The maze under a hole stays lit.
    dctx.clearRect(0, 0, dark.width, dark.height);
    dctx.fillStyle = 'rgba(3, 5, 10, 0.88)';
    dctx.fillRect(0, 0, dark.width, dark.height);
    dctx.globalCompositeOperation = 'destination-out';
    const hole = dctx.createRadialGradient(playerPx, playerPy, lightRadius * 0.25, playerPx, playerPy, lightRadius);
    hole.addColorStop(0, 'rgba(0,0,0,1)');
    hole.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    hole.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = hole;
    dctx.beginPath();
    dctx.arc(playerPx, playerPy, lightRadius, 0, Math.PI * 2);
    dctx.fill();
    if (compassActive) {
      const t = TILE * scale;
      const ex = origin.x + maze.exit.x * t + t / 2;
      const ey = origin.y + maze.exit.y * t + t / 2;
      const ch = dctx.createRadialGradient(ex, ey, 0, ex, ey, lightRadius * 1.4);
      ch.addColorStop(0, 'rgba(0,0,0,0.9)');
      ch.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = ch;
      dctx.beginPath();
      dctx.arc(ex, ey, lightRadius * 1.4, 0, Math.PI * 2);
      dctx.fill();
    }
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
  }

  return { ctx, cellCenter, drawMaze, drawPlayer, drawExitBeacon, applyDarkness };
}
