import { clamp, noise } from './common.mjs';

export const BUBBLE_WIDTH = 9;
export const BUBBLE_HEIGHT = 14;
export const LAUNCH = Object.freeze({ x: 4.5, y: 12.8 });
export const MAX_ANGLE = Math.PI * .36;
const ROW_STEP = Math.sqrt(3) / 2;
const LAST_ROW = 13;

// Rows use staggered sockets; every other row has one fewer socket.
export const BUBBLE_LEVELS = [
  { name: '珊瑚铃', rows: ['...11....','..2.....','.233.....'], balls: '112', limit: 4 },
  { name: '双生贝', rows: ['.11...22.','.3....3.','.33..33..'], balls: '1212', limit: 6 },
  { name: '拱桥', rows: ['.11...33.','..2222..','...44....'], balls: '4213', limit: 9 },
  { name: '燕尾帆', rows: ['11..33.22','.4..3.4.','..44..44.','..2...1.'], balls: '41324', limit: 11 },
  { name: '风铃巷', rows: ['.11.22.33','.4..4.4.','.44.4.44.','....2...'], balls: '43214', limit: 12 },
  { name: '月牙湾', rows: ['11.....22','.13..32.','..33.33..','...44...','....4....'], balls: '43123', limit: 11 },
  { name: '潮汐结', rows: ['11..22.33','.4.1.4.3','..441144.','...32...','...332...'], balls: '3214321', limit: 15 },
  { name: '四盏灯', rows: ['11.22.331','14.2.3.1','.44.33.11','..12.24.','..112244.'], balls: '21431243', limit: 16 },
  { name: '礁石门', rows: ['122.33.44','11.223.4','.13.32.44','.311.24.','..33.22..'], balls: '23143214', limit: 17 },
  { name: '灯塔之顶', rows: ['112233441','14.2.3.1','.44.31.11','..12214.','..11.344.','...33...'], balls: '31423124', limit: 18 }
];

export const cellPoint = (row, col) => ({ x: .5 + col + (row % 2) / 2, y: .5 + row * ROW_STEP });
const rowSize = row => BUBBLE_WIDTH - row % 2;
const valid = (row, col) => row >= 0 && row <= LAST_ROW && col >= 0 && col < rowSize(row);
const keyOf = (row, col) => row * BUBBLE_WIDTH + col;
function neighbors(row, col) {
  const offset = row % 2;
  return [[row,col-1],[row,col+1],[row-1,col-1+offset],[row-1,col+offset],[row+1,col-1+offset],[row+1,col+offset]]
    .filter(([r,c]) => valid(r,c));
}

export function createBubble(level = 1, seed = 0) {
  const config = BUBBLE_LEVELS[level - 1];
  if (!config || !Number.isInteger(level) || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('无效泡泡关卡');
  const mirror = seed !== 0 && noise(seed, 0) > .5;
  const rotation = seed ? Math.floor(noise(seed, 1) * 4) : 0;
  const color = c => c === '.' ? 0 : 1 + (Number(c) - 1 + rotation) % 4;
  const grid = Array.from({length: LAST_ROW + 1}, (_, row) => {
    const cells = Array.from(config.rows[row] || '.'.repeat(rowSize(row)), color);
    return mirror ? cells.reverse() : cells;
  });
  return { level, seed, grid, balls: Array.from(config.balls, color), limit: config.limit, shots: 0, phase: 'play' };
}
export const nextBubble = (game, ahead = 0) => game.balls[(game.shots + ahead) % game.balls.length];
export function bubblesOnBoard(game) {
  const cells = [];
  game.grid.forEach((line, row) => line.forEach((color, col) => {
    if (color) cells.push({ row, col, color, ...cellPoint(row,col) });
  }));
  return cells;
}

// Cast against the circles and both walls. The dotted guide and the fired ball
// follow this same polyline, including their socket on the final impact.
export function traceBubble(game, angle) {
  angle = clamp(Number.isFinite(angle) ? angle : 0, -MAX_ANGLE, MAX_ANGLE);
  let vx = Math.sin(angle);
  const vy = -Math.cos(angle), cells = bubblesOnBoard(game), path = [{ ...LAUNCH }];
  while (true) {
    const from = path.at(-1);
    const wall = Math.abs(vx) < .00001 ? Infinity : ((vx > 0 ? BUBBLE_WIDTH - .5 : .5) - from.x) / vx;
    let hit = null, distance = (.5 - from.y) / vy;
    for (const cell of cells) {
      const dx = cell.x - from.x, dy = cell.y - from.y;
      const dot = dx * vx + dy * vy, cross = dx * vy - dy * vx;
      if (dot <= 0 || Math.abs(cross) >= .975) continue;
      const contact = dot - Math.sqrt(.975 ** 2 - cross ** 2);
      if (contact >= 0 && contact < distance) { distance = contact; hit = cell; }
    }
    const bounce = wall < distance - .00001;
    if (bounce) distance = wall;
    const end = { x: from.x + vx * distance, y: from.y + vy * distance };
    path.push(end);
    if (bounce) { vx = -vx; continue; }
    const candidates = hit ? neighbors(hit.row,hit.col) : Array.from({length:BUBBLE_WIDTH}, (_,col)=>[0,col]);
    let target = null, closest = Infinity;
    for (const [row,col] of candidates) {
      if (game.grid[row][col]) continue;
      const p = cellPoint(row,col), d = Math.hypot(end.x - p.x, end.y - p.y);
      if (d < closest) { closest = d; target = { row, col, ...p }; }
    }
    return { path, target };
  }
}

function connected(game, starts, allowed) {
  const seen = new Set(), visit = [...starts];
  while (visit.length) {
    const [row,col] = visit.pop(), key = keyOf(row,col);
    if (seen.has(key) || !allowed(game.grid[row][col])) continue;
    seen.add(key);
    visit.push(...neighbors(row,col));
  }
  return seen;
}

export function shootBubble(game, angle) {
  if (game.phase !== 'play') return null;
  const color = nextBubble(game), { path, target } = traceBubble(game,angle);
  const popped = [], dropped = [];
  game.shots++;
  if (target) {
    game.grid[target.row][target.col] = color;
    const matches = connected(game, [[target.row,target.col]], c => c === color);
    if (matches.size >= 3) {
      for (const cell of bubblesOnBoard(game)) if (matches.has(keyOf(cell.row,cell.col))) {
        popped.push(cell); game.grid[cell.row][cell.col] = 0;
      }
      const roots = game.grid[0].map((_,col)=>[0,col]), held = connected(game,roots,Boolean);
      for (const cell of bubblesOnBoard(game)) if (!held.has(keyOf(cell.row,cell.col))) {
        dropped.push(cell); game.grid[cell.row][cell.col] = 0;
      }
    }
  }
  if (!bubblesOnBoard(game).length) game.phase = 'won';
  else if (!target || game.shots >= game.limit || game.grid[LAST_ROW].some(Boolean)) game.phase = 'lost';
  return { color, path, target, popped, dropped };
}

export function parseBubbleChallenge(params) {
  if (!params || !/^\d{1,2}$/.test(params.get('level') || '') || !/^\d{1,10}$/.test(params.get('seed') || '')) return null;
  const level = Number(params.get('level')), seed = Number(params.get('seed'));
  if (!BUBBLE_LEVELS[level - 1] || seed > 0xffffffff) return null;
  const claimed = params.get('shots'), shots = /^\d{1,2}$/.test(claimed || '') ? Number(claimed) : null;
  return { level, seed, shots: shots >= 1 && shots <= BUBBLE_LEVELS[level-1].limit ? shots : null };
}
