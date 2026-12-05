export const encounters = [
  {name:'潮痕石湾', spirit:'苔团', stamp:'青苔岩印', hue:'#91ebca'},
  {name:'余烬藤巢', spirit:'灯穗', stamp:'琥珀芽印', hue:'#ffc77c'}
];
export const nest = {x:.5,y:.565};
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function readJournal(raw) {
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? encounters.map((_, i) => i).filter(i => list.includes(i)) : [];
  } catch { return []; }
}
export function createEncounter(index = 0) {
  return {
    index, time:0, phase:'roaming', covered:index === 1, charredAt:null,
    aim:{...nest}, spell:index === 1 ? 'ember' : 'gravity', cast:null, flight:null,
    lastFx:null, capture:null, fleeUntil:0, dazedUntil:0, hasInteracted:false, width:1, height:1
  };
}
export function setArenaSize(g, w, h) { g.width=Math.max(w,1); g.height=Math.max(h,1); }
function distance(g,a,b) {
  return Math.hypot((a.x-b.x)*g.width,(a.y-b.y)*g.height)/Math.min(g.width,g.height);
}
export function spiritPosition(g) {
  if (g.capture) return g.capture.at;
  if (g.covered) return {...nest};
  const t=g.time, fleeing=clamp((g.fleeUntil-t)/.68,0,1);
  const sway=g.dazedUntil>t ? .18 : 1;
  const unit=Math.min(g.width,g.height);
  return {x:nest.x+(Math.sin(t*.85)*.09*sway+Math.sin(fleeing*Math.PI)*.145)*unit/g.width,
    y:nest.y+(Math.cos(t*1.5)*.026*sway-Math.sin(fleeing*Math.PI)*.044)*unit/g.height};
}
export function aimAt(g, p) {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
  g.aim={x:clamp(p.x,0,1),y:clamp(p.y,0,1)};
}
export function startCast(g,spell,p) {
  if (g.phase!=='roaming' || g.cast || g.flight || !['gravity','ember'].includes(spell)) return false;
  aimAt(g,p); g.spell=spell; g.cast={spell,start:g.time}; g.hasInteracted=true; return true;
}
export function cancelCast(g) { g.cast=null; }
export function charge(g) {
  return g.cast ? clamp((g.time-g.cast.start)/(g.cast.spell==='ember' ? .43:.55),0,1) : 0;
}
export function aimedAtTarget(g) {
  return distance(g,g.aim,spiritPosition(g)) <= (g.covered ? .165:.126);
}
function fx(g,type,at) {
  g.lastFx={type,at:{...at},start:g.time};
  return type;
}
export function releaseCast(g) {
  if (!g.cast) return null;
  const {spell}=g.cast, power=charge(g); g.cast=null;
  if(power<.68) return fx(g,'fizzle',g.aim);
  if(spell==='ember') {
    g.flight={to:{...g.aim},start:g.time,duration:.38};
    return fx(g,'launch',g.aim);
  }
  if(g.covered && aimedAtTarget(g)) return fx(g,'blocked',g.aim);
  if(!aimedAtTarget(g) || g.covered) {
    if(!g.covered) g.fleeUntil=g.time+.68;
    return fx(g,'miss',g.aim);
  }
  const at=spiritPosition(g);
  g.capture={at,start:g.time};g.phase='revealing';return fx(g,'capture',at);
}
export function advance(g,seconds) {
  g.time+=Math.max(0,seconds);
  if(g.flight && g.time>=g.flight.start+g.flight.duration) {
    const {to}=g.flight; g.flight=null;
    if(g.covered && distance(g,to,nest)<=.165) {
      g.covered=false;g.charredAt=g.time;g.dazedUntil=g.time+2.2;g.spell='gravity';
      return fx(g,'bloom',to);
    }
    if(!g.covered && distance(g,to,spiritPosition(g))<=.15) g.dazedUntil=g.time+2.2;
    return fx(g,'flare',to);
  }
  if(g.phase==='revealing' && g.time-g.capture.start>=1.48) {
    g.phase='caught';return 'stamp';
  }
  return null;
}
