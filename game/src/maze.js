// Lentera Labirin — maze.js
// One job: build a maze (recursive backtracker + braid loops) and answer
// questions about it: which cells are dead ends, where things sit, and the
// shortest path between two cells (for click-to-move).

const DIRS = [
  { dx: 0, dy: -1, wall: 'N', opp: 'S' },
  { dx: 1, dy: 0, wall: 'E', opp: 'W' },
  { dx: 0, dy: 1, wall: 'S', opp: 'N' },
  { dx: -1, dy: 0, wall: 'W', opp: 'E' },
];

export function generateMaze(cols, rows, level, rng) {
  // Every cell starts sealed; carve passages with a recursive backtracker.
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      row.push({
        x, y,
        walls: { N: true, E: true, S: true, W: true },
        type: 'floor', // floor | door | spike | key | oil | compass | exit | start
        doorId: -1,
        explored: false,
        visited: false,
      });
    }
    cells.push(row);
  }
  const at = (x, y) => (x >= 0 && x < cols && y >= 0 && y < rows ? cells[y][x] : null);

  const stack = [{ x: 0, y: 0 }];
  cells[0][0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = rng.shuffle(DIRS.filter((d) => {
      const n = at(cur.x + d.dx, cur.y + d.dy);
      return n && !n.visited;
    }));
    if (options.length === 0) { stack.pop(); continue; }
    const d = options[0];
    const next = at(cur.x + d.dx, cur.y + d.dy);
    cells[cur.y][cur.x].walls[d.wall] = false;
    next.walls[d.opp] = false;
    next.visited = true;
    stack.push({ x: next.x, y: next.y });
  }

  // Braid: knock out a share of dead-end walls so the maze has loops and
  // a wrong turn is a detour, not a trap you must retrace.
  const deadEnds = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const c = cells[y][x];
      const open = DIRS.filter((d) => !c.walls[d.wall]).length;
      if (open === 1) deadEnds.push(c);
    }
  }
  for (const c of deadEnds) {
    if (rng.next() < level.braid) {
      const closed = rng.shuffle(DIRS.filter((d) => c.walls[d.wall] && at(c.x + d.dx, c.y + d.dy)));
      if (closed.length > 0) {
        const d = closed[0];
        const n = at(c.x + d.dx, c.y + d.dy);
        c.walls[d.wall] = false;
        n.walls[d.opp] = false;
      }
    }
  }

  // Start bottom-left, exit top-right: the longest natural walk.
  const start = cells[rows - 1][0];
  const exit = cells[0][cols - 1];
  start.type = 'start';
  exit.type = 'exit';

  // Locked doors sit on the solution path so a key is always needed.
  const solution = findPath(cells, cols, rows, start, exit, () => true);
  const doorSpots = solution.filter((c, i) => i > 2 && i < solution.length - 2);
  const doorCells = [];
  for (let i = 0; i < level.doors && doorSpots.length > 0; i++) {
    const spot = doorSpots.splice(rng.int(0, doorSpots.length), 1)[0];
    spot.type = 'door';
    spot.doorId = i;
    doorCells.push(spot);
  }

  const freeCells = () => {
    const out = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = cells[y][x];
        if (c.type === 'floor') out.push(c);
      }
    }
    return out;
  };

  // Keys land off the main path so the player must explore to find them.
  const placeOffPath = (count, type) => {
    const pool = freeCells().filter((c) => !solution.includes(c));
    const placed = [];
    for (let i = 0; i < count && pool.length > 0; i++) {
      const c = pool.splice(rng.int(0, pool.length), 1)[0];
      c.type = type;
      placed.push(c);
    }
    return placed;
  };
  const keyCells = [];
  for (let i = 0; i < level.keys; i++) {
    const placed = placeOffPath(1, 'key');
    if (placed.length > 0) keyCells.push(placed[0]);
  }
  // If a door got no key (tiny maze), drop the door instead of stranding the player.
  while (keyCells.length < doorCells.length) {
    const d = doorCells.pop();
    d.type = 'floor';
    d.doorId = -1;
  }

  const placeAnywhere = (count, type) => {
    const pool = freeCells();
    for (let i = 0; i < count && pool.length > 0; i++) {
      const c = pool.splice(rng.int(0, pool.length), 1)[0];
      c.type = type;
    }
  };
  placeAnywhere(level.oils, 'oil');
  placeAnywhere(level.compasses, 'compass');

  // Spike traps sit on dead ends: a wrong turn costs time.
  const ends = deadEnds.filter((c) => c.type === 'floor');
  for (let i = 0; i < level.spikes && ends.length > 0; i++) {
    const c = ends.splice(rng.int(0, ends.length), 1)[0];
    c.type = 'spike';
  }

  return { cols, rows, cells, start, exit, doorCells, keyCells };
}

export function isDeadEnd(maze, cell) {
  const open = DIRS.filter((d) => !cell.walls[d.wall]).length;
  return open === 1 && cell.type !== 'exit' && cell.type !== 'start';
}

export function canWalk(maze, from, dir, keysHeld) {
  if (from.walls[dir.wall]) return false;
  const nx = from.x + dir.dx;
  const ny = from.y + dir.dy;
  if (nx < 0 || nx >= maze.cols || ny < 0 || ny >= maze.rows) return false;
  const next = maze.cells[ny][nx];
  // Keys are universal: any key in hand opens any one locked door.
  if (next.type === 'door' && keysHeld.size === 0) return false;
  return true;
}

// Breadth-first shortest path. `pass` decides which cells count as walkable
// (doors need a key; the generator passes () => true to ignore doors).
export function findPath(cells, cols, rows, from, to, pass) {
  const key = (c) => `${c.x},${c.y}`;
  const prev = new Map();
  const seen = new Set([key(from)]);
  const queue = [from];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const d of DIRS) {
      if (cur.walls[d.wall]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const n = cells[ny][nx];
      if (!pass(n)) continue;
      if (seen.has(key(n))) continue;
      seen.add(key(n));
      prev.set(key(n), cur);
      queue.push(n);
    }
  }
  if (!prev.has(key(to)) && from !== to) return [from];
  const path = [to];
  let cur = to;
  while (cur !== from) {
    cur = prev.get(key(cur));
    if (!cur) return [from];
    path.unshift(cur);
  }
  return path;
}

export { DIRS };
