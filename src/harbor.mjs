import {FIRST_HARBOR,hasRouteTools} from './harbor-levels.mjs';

export const COLS = 7, ROWS = 5;
export const POST = FIRST_HARBOR.post, PIER = FIRST_HARBOR.pier;
// These IDs are part of the saved blueprint format. Append new pieces at the end.
export const PARTS = {
  road:'直道', bend:'弯道', bridge:'拱桥', plaza:'广场', booth:'小铺', tree:'榕树',
  ramp:'石阶', gate:'潮门', ferry:'风帆渡船', dial:'钟表转台', viaduct:'双层拱廊'
};
const types = Object.keys(PARTS);
export const directions = [[1,0],[0,1],[-1,0],[0,-1]];
const ports = {road:[0,2], bend:[0,1], bridge:[0,2], plaza:[0,1,2,3], ramp:[0,2], gate:[0], ferry:[1,2,3], landing:[1,2,3], dial:[0,1], viaduct:[0,1,2,3], stop:[0,1,2,3]};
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
export function openings({type,r},stamps=0) {
  const turn=type==='dial'?stamps:0;
  return (ports[type] || []).map(p => (p+r+turn)%4);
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
    if (part.type==='gate'&&terrain!=='o'&&terrain!=='O') return '潮门要放在贝壳底座';
    if (terrain==='o'&&part.type!=='gate') return '这里留给潮门';
    if ((terrain === 'f') !== (part.type === 'ferry')) return part.type === 'ferry' ? '帆船停在系船桩' : '这里是渡口';
    if (part.type==='dial'&&terrain!=='t'&&terrain!=='T') return '转台对准齿轮座';
    if (terrain==='t'&&part.type!=='dial') return '这里是转台底座';
    if (part.type==='viaduct'&&terrain!=='x'&&terrain!=='X') return '拱廊放在四角柱基上';
    if (terrain==='x'&&part.type!=='viaduct') return '这里是拱廊柱基';
    if ((terrain === '~') !== (part.type === 'bridge')) return part.type === 'bridge' ? '桥墩要落在水中' : '请放在陆地';
    if (part.type === 'ramp' && elevation(level,x,y)) return '石阶从低处搭起';
    const index = partAt(plan,x,y);
    if (index >= 0 && index !== replacing) return '这里已有组件';
  }
  return '';
}

export function encodePlan(plan) {
  return '1' + plan.map(p => types.indexOf(p.type).toString(36) + p.x + p.y + p.r).join('');
}
export function decodePlan(code,level=FIRST_HARBOR) {
  if (typeof code !== 'string' || code.length > 1 + 4 * COLS * ROWS || !/^1(?:[0-9a-z][0-6][0-4][0-3])*$/.test(code)) return null;
  const plan = [];
  for (let i=1;i<code.length;i+=4) {
    const part = {type:types[parseInt(code[i],36)],x:+code[i+1],y:+code[i+2],r:+code[i+3]};
    if (placementError(plan,part,-1,level)) return null;
    plan.push(part);
  }
  return plan;
}

export function ferryLanding(level,boat){
  const [dx,dy]=directions[boat.r];
  let x=boat.x+dx,y=boat.y+dy;
  if(!water(x,y,level))return null;
  do{x+=dx;y+=dy;}while(water(x,y,level));
  return terrainAt(level,x,y)==='f'?{x,y}:null;
}
function routeGrid(level,plan) {
  const cells = new Map();
  for (const part of plan) for (const tile of footprint(part)) cells.set(cellKey(tile.x,tile.y),part);
  for (const stop of [level.post,...level.stamps,level.pier]) cells.set(cellKey(stop.x,stop.y),{type:'stop',r:0});
  const gates = plan.filter(p=>p.type==='gate'), crossings=new Map();
  for(const boat of plan.filter(p=>p.type==='ferry')){
    const far=ferryLanding(level,boat);
    if(!far||cells.has(cellKey(far.x,far.y)))continue;
    cells.set(cellKey(far.x,far.y),{type:'landing',r:(boat.r+2)%4});
    crossings.set(cellKey(boat.x,boat.y),far);crossings.set(cellKey(far.x,far.y),boat);
  }
  return {cells,gates,crossings};
}
export function exitHeight(level,tile,part,dir) {
  if(part.type==='viaduct')return Number(part.r%2===dir%2);
  return elevation(level,tile.x,tile.y) + Number(part.type === 'ramp' && part.r === dir);
}

// Tide changes happen at the instant a numbered stamp is collected. There is no real-time deadline.
export function harborServices(level,stamps){
  const schedule=level.timetable;
  return {
    ferries:stamps>=(schedule?.ferryFrom??0)&&stamps<(schedule?.ferryUntil??Infinity),
    gatesOpen:stamps>=(schedule?.gateFrom??0)
  };
}

// A delivery is a sequence of shortest walks. Resetting the visited set at a
// stamp lets the courier walk back down a branch to the same junction.
function walkTo(level,grid,start,target,stamps,{ferries,gatesOpen},requiredRide) {
  const {cells,gates,crossings} = grid;
  // The upper and lower passages in an arcade share a footprint, never a junction.
  const visitKey=(tile,dir,ticket)=>cellKey(tile.x,tile.y)*6+(cells.get(cellKey(tile.x,tile.y))?.type==='viaduct'?1+dir%2:0)+(ticket?3:0);
  const queue = [{path:[start],ticket:false}], visited = new Set([visitKey(start,0,false)]);
  let best = {path:[start],gap:null,reason:'gap'}, bestScore = Infinity, missingGate, missingFerry, unsigned;
  for (let i=0;i<queue.length;i++) {
    const {path,ticket}=queue[i],end=path.at(-1);
    if (sameCell(end,target)){
      if(!requiredRide||ticket)return {path,gap:null,reason:null};
      unsigned??={path,gap:target,reason:requiredRide==='ferry'?'needFerryLeg':'needGateLeg'};
    }
    const here = cells.get(cellKey(end.x,end.y));
    function visit(tile,dir=0,ride=null) {
      const signed=ticket||!!requiredRide&&ride===requiredRide;
      const key = visitKey(tile,dir,signed);
      if (!visited.has(key)) {visited.add(key);queue.push({path:[...path,{x:tile.x,y:tile.y}],ticket:signed});}
    }
    const shore=crossings.get(cellKey(end.x,end.y));
    if(ferries&&shore)visit(shore,0,'ferry');
    else if(ferries&&here.type==='ferry')missingFerry={path,gap:end,reason:'ferry'};
    if (gatesOpen && here.type === 'gate') {
      const twin = gates.find(p=>p!==here);
      if (twin) visit(twin,0,'gate');
      else {
        for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) {
          const ground=terrainAt(level,x,y);
          if ((ground==='o'||ground==='O') && (x!==end.x || y!==end.y)) missingGate={path,gap:{x,y},reason:'pair'};
        }
      }
    }
    const from=path.at(-2);
    for (const dir of openings(here,stamps)) {
      if(here.type==='viaduct'&&from&&dir%2!==(from.x===end.x?1:0))continue;
      const [dx,dy]=directions[dir], tile={x:end.x+dx,y:end.y+dy};
      if (!inside(tile.x,tile.y) || terrainAt(level,tile.x,tile.y)==='#') continue;
      const key=cellKey(tile.x,tile.y), other=cells.get(key), back=(dir+2)%4;
      if (visited.has(visitKey(tile,dir,ticket))) continue;
      const aligned = other && openings(other,stamps).includes(back);
      const mismatch = aligned && exitHeight(level,end,here,dir)!==exitHeight(level,tile,other,back);
      if (aligned && !mismatch) visit(tile,dir);
      else {
        const reason=mismatch?'height':other?.type==='gate'?'mouth':here.type==='dial'||other?.type==='dial'?'dial':'gap';
        let score=distance(tile,target);
        if(hasRouteTools(level)){
          // On a partly working street show an actual broken joint before suggesting empty ground.
          const brokenJoint=other&&(mismatch||other.type==='dial'||other.type==='gate'||other.type==='viaduct');
          const streetEnd=here.type!=='stop'&&path.length>1;
          score=score*2-Math.min(10,path.length)-(brokenJoint?100:streetEnd?40:0);
        }
        if(score>=bestScore)continue;
        bestScore=score;
        best={path,gap:tile,reason};
      }
    }
  }
  return unsigned || missingGate || missingFerry || best;
}
function scheduledWalk(level,grid,start,target,stamps,available,requiredRide){
  if(!level.timetable)return walkTo(level,grid,start,target,stamps,available,requiredRide);
  const tide=harborServices(level,stamps);
  const open={ferries:tide.ferries&&available.ferries,gatesOpen:tide.gatesOpen&&available.gatesOpen};
  const leg=walkTo(level,grid,start,target,stamps,open,requiredRide);
  if(!leg.reason||(open.ferries===available.ferries&&open.gatesOpen===available.gatesOpen))return leg;
  // A closed service is the cause only when the built road could otherwise reach this stop.
  const unrestricted=walkTo(level,grid,start,target,stamps,available,requiredRide);
  if(unrestricted.reason)return leg;
  for(let i=0;i<unrestricted.path.length-1;i++){
    const a=unrestricted.path[i],b=unrestricted.path[i+1];
    if(distance(a,b)<=1)continue;
    const isFerry=grid.crossings.has(cellKey(a.x,a.y));
    if(isFerry?open.ferries:open.gatesOpen)continue;
    const waiting=stamps<(level.timetable.ferryFrom??0);
    const reason=isFerry?(waiting?'ferryWaiting':'ferryEnded'):'gateWaiting';
    return {path:unrestricted.path.slice(0,i+1),gap:a,reason};
  }
  return leg;
}
export function delivery(plan,level=FIRST_HARBOR,{start=level.post,destination=level.pier,stamps=level.stamps,initialStamps=0,ferries=true,gatesOpen=true}={}) {
  const grid=routeGrid(level,plan), path=[start], stampSteps=[], warps=[], sails=[];
  let gap=null,reason=null;
  for (const stop of [...stamps,destination]) {
    const from=path.at(-1),marks=initialStamps+stampSteps.length,available={ferries,gatesOpen};
    let leg=scheduledWalk(level,grid,from,stop,marks,available,level.via?.[marks]);
    if(hasRouteTools(level)&&leg.reason==='gap'&&stop!==destination){
      // If the built street actually leads straight to the lighthouse, let it refuse an unstamped letter.
      const direct=scheduledWalk(level,grid,from,destination,marks,available);
      if(!direct.reason&&leg.path.every((t,i)=>direct.path[i]&&sameCell(t,direct.path[i]))){
        leg={path:direct.path,reason:'missingStamp',gap:stop};
      }
    }
    for (const tile of leg.path.slice(1)) {
      const prev=path.at(-1);
      if (distance(prev,tile)>1) (grid.crossings.has(cellKey(prev.x,prev.y))?sails:warps).push(path.length-1);
      path.push(tile);
    }
    gap=leg.gap;reason=leg.reason;
    if (reason) break;
    if (stop!==destination) stampSteps.push(path.length-1);
  }
  return {arrived:reason===null,path,gap,reason,stampSteps,warps,sails};
}
