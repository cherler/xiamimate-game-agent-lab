export const COLS = 7, ROWS = 5;
export const POST = {x:0, y:2}, PIER = {x:6, y:2};
export const PARTS = {
  road:'直道', bend:'弯道', bridge:'拱桥', plaza:'广场', booth:'小铺', tree:'榕树'
};
const types = Object.keys(PARTS);
const vectors = [[1,0],[0,1],[-1,0],[0,-1]];
const ports = {road:[0,2], bend:[0,1], bridge:[0,2], plaza:[0,1,2,3]};
export const cellKey = (x,y) => y * COLS + x;
export const inside = (x,y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < COLS && y >= 0 && y < ROWS;
export const water = x => x === 3 || x === 4;
export const fixed = (x,y) => y === 2 && (x === POST.x || x === PIER.x);
export function starter() {
  return [
    {type:'road',x:1,y:2,r:0}, {type:'road',x:2,y:2,r:0}, {type:'road',x:5,y:2,r:0},
    {type:'booth',x:1,y:0,r:0}, {type:'tree',x:0,y:1,r:0}, {type:'tree',x:6,y:4,r:1}
  ];
}
export function footprint({type,x,y,r}) {
  if (type !== 'bridge') return [{x,y}];
  const [dx,dy] = vectors[r];
  return [{x,y},{x:x+dx,y:y+dy}];
}
export function openings({type,r}) {
  return (ports[type] || []).map(p => (p+r)%4);
}
export function partAt(plan,x,y) {
  return plan.findIndex(part => footprint(part).some(tile => tile.x === x && tile.y === y));
}
export function placementError(plan, part, replacing = -1) {
  if (!part || !Object.hasOwn(PARTS, part.type) || !Number.isInteger(part.r) || part.r < 0 || part.r > 3) return '无效组件';
  for (const {x,y} of footprint(part)) {
    if (!inside(x,y)) return '超出岛屿';
    if (fixed(x,y)) return '这里是码头';
    if (water(x) !== (part.type === 'bridge')) return part.type === 'bridge' ? '桥墩要落在水中' : '请放在陆地';
    const index = partAt(plan,x,y);
    if (index >= 0 && index !== replacing) return '这里已有组件';
  }
  return '';
}

export function encodePlan(plan) {
  // A version followed by four digits per piece keeps friends' links small.
  return '1' + plan.map(p => '' + types.indexOf(p.type) + p.x + p.y + p.r).join('');
}
export function decodePlan(code) {
  if (typeof code !== 'string' || code.length > 1 + 4 * COLS * ROWS || !/^1(?:[0-9]{4})*$/.test(code)) return null;
  const plan = [];
  for (let i = 1; i < code.length; i += 4) {
    const part = {type:types[Number(code[i])],x:+code[i+1],y:+code[i+2],r:+code[i+3]};
    if (placementError(plan,part)) return null;
    plan.push(part);
  }
  return plan;
}

export function delivery(plan) {
  const roads = new Map();
  for (const part of plan) for (const tile of footprint(part)) roads.set(cellKey(tile.x,tile.y),openings(part));
  for (const end of [POST,PIER]) roads.set(cellKey(end.x,end.y),[0,1,2,3]);
  const queue = [[POST]], visited = new Set([cellKey(POST.x,POST.y)]);
  let nearest = queue[0], gap = null;
  const distance = p => Math.abs(p.x-PIER.x) + Math.abs(p.y-PIER.y);
  let gapDistance = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i], end = path.at(-1);
    if (distance(end) === 0) return {arrived:true,path,gap:null};
    for (const dir of roads.get(cellKey(end.x,end.y))) {
      const [dx,dy] = vectors[dir], x = end.x+dx, y = end.y+dy;
      if (!inside(x,y)) continue;
      const key = cellKey(x,y);
      if (visited.has(key)) continue;
      const next = {x,y};
      if (roads.get(key)?.includes((dir+2)%4)) {
        visited.add(key);
        queue.push([...path,next]);
      } else if (distance(next) < gapDistance) {
        gapDistance = distance(next);
        nearest = path;
        gap = next;
      }
    }
  }
  return {arrived:false,path:nearest,gap};
}
