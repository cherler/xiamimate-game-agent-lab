import {FIRST_HARBOR} from './harbor-levels.mjs';

export const COLS = 7, ROWS = 5;
export const POST = FIRST_HARBOR.post, PIER = FIRST_HARBOR.pier;
// These IDs are part of the saved blueprint format. Append new pieces at the end.
export const PARTS = {
  road:'直道', bend:'弯道', bridge:'拱桥', plaza:'广场', booth:'小铺', tree:'榕树',
  ramp:'石阶', gate:'潮门'
};
const types = Object.keys(PARTS);
export const directions = [[1,0],[0,1],[-1,0],[0,-1]];
const ports = {road:[0,2], bend:[0,1], bridge:[0,2], plaza:[0,1,2,3], ramp:[0,2], gate:[0], stop:[0,1,2,3]};
export const cellKey = (x,y) => y * COLS + x;
export const inside = (x,y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < COLS && y >= 0 && y < ROWS;
export const terrainAt = (level,x,y) => level.map[y]?.[x];
export const water = (x,y=0,level=FIRST_HARBOR) => terrainAt(level,x,y) === '~';
export const elevation = (level,x,y) => Number(terrainAt(level,x,y) === '^');
export const sameCell = (a,b) => a.x === b.x && a.y === b.y;
const distance = (a,b) => Math.abs(a.x-b.x) + Math.abs(a.y-b.y);
export const fixed = (x,y,level=FIRST_HARBOR) => [level.post,level.pier,...level.stamps].some(p=>p.x===x && p.y===y);
export const kitTypes = level => level.kit ? Object.keys(level.kit) : types.slice(0,6);
export function supply(level,plan,type) {
  if (!level.kit) return kitTypes(level).includes(type) ? Infinity : 0;
  return (level.kit[type] || 0) - plan.filter(p=>p.type===type).length;
}
export function starter(level=FIRST_HARBOR) {
  return level.start.map(p=>({...p}));
}
export function footprint({type,x,y,r}) {
  if (type !== 'bridge') return [{x,y}];
  const [dx,dy] = directions[r];
  return [{x,y},{x:x+dx,y:y+dy}];
}
export function openings({type,r}) {
  return (ports[type] || []).map(p => (p+r)%4);
}
export function partAt(plan,x,y) {
  return plan.findIndex(part => footprint(part).some(tile => tile.x === x && tile.y === y));
}
export function placementError(plan, part, replacing = -1, level = FIRST_HARBOR) {
  if (!part || !Object.hasOwn(PARTS,part.type) || !Number.isInteger(part.r) || part.r < 0 || part.r > 3) return '无效组件';
  if (plan[replacing]?.type !== part.type && supply(level,plan,part.type) <= 0) return PARTS[part.type]+'已用完';
  for (const {x,y} of footprint(part)) {
    if (!inside(x,y)) return '超出岛屿';
    if (fixed(x,y,level)) return '这里是邮路站点';
    const terrain = terrainAt(level,x,y);
    if (terrain === '#') return '礁石上无法搭建';
    if ((terrain === 'o') !== (part.type === 'gate')) return part.type === 'gate' ? '潮门要放在贝壳底座' : '这里留给潮门';
    if ((terrain === '~') !== (part.type === 'bridge')) return part.type === 'bridge' ? '桥墩要落在水中' : '请放在陆地';
    if (part.type === 'ramp' && elevation(level,x,y)) return '石阶从低处搭起';
    const index = partAt(plan,x,y);
    if (index >= 0 && index !== replacing) return '这里已有组件';
  }
  return '';
}

export function encodePlan(plan) {
  return '1' + plan.map(p => '' + types.indexOf(p.type) + p.x + p.y + p.r).join('');
}
export function decodePlan(code,level=FIRST_HARBOR) {
  if (typeof code !== 'string' || code.length > 1 + 4 * COLS * ROWS || !/^1(?:[0-9]{4})*$/.test(code)) return null;
  const plan = [];
  for (let i=1;i<code.length;i+=4) {
    const part = {type:types[Number(code[i])],x:+code[i+1],y:+code[i+2],r:+code[i+3]};
    if (placementError(plan,part,-1,level)) return null;
    plan.push(part);
  }
  return plan;
}

function routeGrid(level,plan) {
  const cells = new Map();
  for (const part of plan) for (const tile of footprint(part)) cells.set(cellKey(tile.x,tile.y),part);
  for (const stop of [level.post,...level.stamps,level.pier]) cells.set(cellKey(stop.x,stop.y),{type:'stop',r:0});
  const gates = plan.filter(p=>p.type==='gate');
  return {cells,gates};
}
export function exitHeight(level,tile,part,dir) {
  return elevation(level,tile.x,tile.y) + Number(part.type === 'ramp' && part.r === dir);
}

// A delivery is a sequence of shortest walks. Resetting the visited set at a
// stamp lets the courier walk back down a branch to the same junction.
function walkTo(level,grid,start,target) {
  const {cells,gates} = grid;
  const queue = [[start]], visited = new Set([cellKey(start.x,start.y)]);
  let best = {path:[start],gap:null,reason:'gap'}, bestDistance = Infinity, missingGate;
  for (let i=0;i<queue.length;i++) {
    const path = queue[i], end = path.at(-1);
    if (sameCell(end,target)) return {path,gap:null,reason:null};
    const here = cells.get(cellKey(end.x,end.y));
    function visit(tile) {
      const key = cellKey(tile.x,tile.y);
      if (!visited.has(key)) {visited.add(key);queue.push([...path,{x:tile.x,y:tile.y}]);}
    }
    if (here.type === 'gate') {
      const twin = gates.find(p=>p!==here);
      if (twin) visit(twin);
      else {
        for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) {
          if (terrainAt(level,x,y)==='o' && (x!==end.x || y!==end.y)) missingGate={path,gap:{x,y},reason:'pair'};
        }
      }
    }
    for (const dir of openings(here)) {
      const [dx,dy]=directions[dir], tile={x:end.x+dx,y:end.y+dy};
      if (!inside(tile.x,tile.y) || terrainAt(level,tile.x,tile.y)==='#') continue;
      const key=cellKey(tile.x,tile.y), other=cells.get(key), back=(dir+2)%4;
      if (visited.has(key)) continue;
      const aligned = other && openings(other).includes(back);
      const mismatch = aligned && exitHeight(level,end,here,dir)!==exitHeight(level,tile,other,back);
      if (aligned && !mismatch) visit(tile);
      else if (distance(tile,target)<bestDistance) {
        bestDistance=distance(tile,target);
        const reason=mismatch?'height':other?.type==='gate'?'mouth':'gap';
        best={path,gap:tile,reason};
      }
    }
  }
  return missingGate || best;
}
export function delivery(plan,level=FIRST_HARBOR) {
  const grid=routeGrid(level,plan), path=[level.post], stampSteps=[], warps=[];
  let gap=null,reason=null;
  for (const stop of [...level.stamps,level.pier]) {
    const leg=walkTo(level,grid,path.at(-1),stop);
    for (const tile of leg.path.slice(1)) {
      if (distance(path.at(-1),tile)>1) warps.push(path.length-1);
      path.push(tile);
    }
    gap=leg.gap;reason=leg.reason;
    if (reason) break;
    if (stop!==level.pier) stampSteps.push(path.length-1);
  }
  return {arrived:reason===null,path,gap,reason,stampSteps,warps};
}
