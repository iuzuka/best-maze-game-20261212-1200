// Lentera Labirin — hud.js
// One job: everything drawn on top of the maze — HUD bar, minimap, and the
// full-screen overlays (title, pause, map view, level clear, win).

import { COLORS, OIL_MAX } from './config.js';

function fmtTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function makeHud(ctx) {
  function bar(x, y, w, h, label, value, max, fill, warnAt) {
    ctx.fillStyle = COLORS.hudBg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = value <= warnAt ? '#e5484d' : fill;
    ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * (value / max)), h - 4);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  }

  function drawTop(state) {
    const W = ctx.canvas.width;
    ctx.fillStyle = COLORS.hudBg;
    ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const keys = `🔑 ${state.keysHeld.size}/${state.maze.doorCells.length}`;
    ctx.fillText(`Level ${state.level + 1}/3   ⏱ ${fmtTime(state.elapsedMs)}   👣 ${state.steps}   ${keys}`, 14, 18);
    ctx.textAlign = 'right';
    const best = state.bestMs ? `Terbaik ${fmtTime(state.bestMs)}` : 'Belum ada rekor';
    ctx.fillText(best, W - 14, 18);
    // Lantern oil meter, bottom-left.
    const low = state.oil <= 25;
    bar(14, ctx.canvas.height - 30, 210, 18, `🕯 Minyak ${Math.ceil(state.oil)}`, state.oil, OIL_MAX, '#ffb84d', 25);
    if (low) {
      ctx.fillStyle = '#ff6b6b';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Minyak hampir habis!', 232, ctx.canvas.height - 21);
    }
    if (state.compassLeft > 0) {
      ctx.fillStyle = '#ff9ecf';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🧭 Kompas: ${Math.ceil(state.compassLeft)} dtk`, 14, ctx.canvas.height - 44);
    }
  }

  function drawMinimap(maze, playerCell, big) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const size = big ? Math.min(W, H) - 120 : 168;
    const x0 = big ? (W - size) / 2 : W - size - 14;
    const y0 = big ? 54 : 48;
    const cell = size / Math.max(maze.cols, maze.rows);
    ctx.fillStyle = COLORS.minimapBg;
    ctx.fillRect(x0 - 6, y0 - 6, size + 12, size + 12);
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const c = maze.cells[y][x];
        if (!c.explored) continue;
        ctx.fillStyle = COLORS.minimapFloor;
        ctx.fillRect(x0 + x * cell, y0 + y * cell, cell + 0.5, cell + 0.5);
      }
    }
    // Walls of explored cells, so the map reads as a maze, not a blob.
    ctx.strokeStyle = COLORS.minimapWall;
    ctx.lineWidth = Math.max(1, cell * 0.12);
    ctx.beginPath();
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const c = maze.cells[y][x];
        if (!c.explored) continue;
        const px = x0 + x * cell;
        const py = y0 + y * cell;
        if (c.walls.N) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
        if (c.walls.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
        if (y === maze.rows - 1 && c.walls.S) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
        if (x === maze.cols - 1 && c.walls.E) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      }
    }
    ctx.stroke();
    // Explored walls read as a frame of dots: draw the exit and the player.
    const ex = maze.exit;
    ctx.fillStyle = COLORS.minimapExit;
    ctx.beginPath();
    ctx.arc(x0 + (ex.x + 0.5) * cell, y0 + (ex.y + 0.5) * cell, Math.max(3, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.minimapPlayer;
    ctx.beginPath();
    ctx.arc(x0 + (playerCell.x + 0.5) * cell, y0 + (playerCell.y + 0.5) * cell, Math.max(3, cell * 0.4), 0, Math.PI * 2);
    ctx.fill();
    if (big) {
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PETA — tekan M untuk kembali  (kuning: pintu keluar)', W / 2, 34);
    } else {
      ctx.fillStyle = COLORS.dim;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('M: peta', W - 14, y0 + size + 20);
    }
  }

  function panel(title, lines, hint) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.fillStyle = 'rgba(3, 5, 10, 0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(title, W / 2, H / 2 - 90);
    ctx.font = '17px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 30 + i * 26));
    if (hint) {
      ctx.fillStyle = COLORS.dim;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(hint, W / 2, H / 2 + 60 + lines.length * 8);
    }
  }

  return {
    fmtTime,
    drawTop,
    drawMinimap,
    panel,
    title(state) {
      panel('🕯️ LENTERA LABIRIN', [
        'Tiga labirin gelap. Satu lentera. Temukan portal emas di tiap ujungnya.',
        'Panah / WASD bergerak · klik sel untuk jalan ke sana · M peta · P jeda · R ulang',
        'Kunci membuka pintu terkunci · minyak menambah cahaya · kompas menunjuk jalan keluar',
        'Jebakan duri +5 detik · jalan buntu menguras minyak lebih cepat',
      ], 'Tekan tombol apa saja / klik untuk mulai');
    },
    paused() {
      panel('⏸ JEDA', ['Istirahat dulu, lenteranya tetap menyala.'], 'P untuk lanjut · R untuk ulang level');
    },
    levelClear(state) {
      panel(`LEVEL ${state.level + 1} SELESAI`, [
        `Waktu level: ${fmtTime(state.levelMs)} · Langkah: ${state.steps}`,
        `Kunci: ${state.keysHeld.size} · Minyak tersisa: ${Math.ceil(state.oil)}`,
      ], 'Tekan tombol apa saja untuk level berikutnya');
    },
    win(state) {
      const best = state.bestMs && state.elapsedMs <= state.bestMs;
      panel('🏆 LABIRIN DITAKLUKKAN', [
        `Total waktu: ${fmtTime(state.elapsedMs)} · Langkah: ${state.steps}`,
        best ? '🎉 Rekor baru! Waktu terbaikmu tersimpan.' : `Rekor terbaik: ${fmtTime(state.bestMs)}`,
      ], 'Tekan R untuk main lagi');
    },
  };
}
