export const encounters = [
  {name:'潮痕石湾',spirit:'苔团',stamp:'青苔岩印',hue:'#91ebca',spells:['gravity','ember'],first:'gravity',next:'前往藤巢'},
  {name:'余烬藤巢',spirit:'灯穗',stamp:'琥珀芽印',hue:'#ffc77c',spells:['gravity','ember'],first:'ember',next:'前往浅滩',vines:true},
  {name:'回潮浅滩',spirit:'汐翎',stamp:'霜羽潮印',hue:'#a8eaff',spells:['gravity','frost'],first:'frost',next:'前往灯礁',tide:true},
  {name:'双灯雷礁',spirit:'弦铃',stamp:'双灯雷印',hue:'#debdff',spells:['gravity','frost','arc'],first:'arc',next:'重访石湾',tide:true,beacons:true}
];
export const spellNames={gravity:'引星',ember:'流火',frost:'凝霜',arc:'引雷'};
export const nest = {x:.5,y:.565};
export const freezeSeconds=4.5;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function readJournal(raw) {
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? encounters.map((_, i) => i).filter(i => list.includes(i)) : [];
  } catch { return []; }
}
export function nextUndiscovered(stamps){
  const index=encounters.findIndex((_,i)=>!stamps.includes(i));return index<0?0:index;
}
export function createEncounter(index = 0) {
  const encounter=encounters[index];
  return {
    index,time:0,phase:'roaming',covered:!!encounter.vines,charredAt:null,sealed:!!encounter.beacons,
    tideTime:0,frozenUntil:0,aim:{...nest},spell:encounter.first,cast:null,flight:null,
    lastFx:null,capture:null,fleeUntil:0,dazedUntil:0,hasInteracted:false,width:1,height:1
  };
}
export function setArenaSize(g,w,h){g.width=Math.max(w,1);g.height=Math.max(h,1);}
function distance(g,a,b){
  return Math.hypot((a.x-b.x)*g.width,(a.y-b.y)*g.height)/Math.min(g.width,g.height);
}
function offset(g,dx,dy){
  const u=Math.min(g.width,g.height);
  return {x:nest.x+dx*u/g.width,y:nest.y+dy*u/g.height};
}
export function beacons(g){return [offset(g,-.247,.057),offset(g,.247,-.061)];}
export function sealable(g){return !g.covered&&!g.sealed&&(!encounters[g.index].tide||g.time<g.frozenUntil);}
export function spiritPosition(g){
  if(g.capture)return g.capture.at;
  if(g.covered||g.sealed)return {...nest};
  if(encounters[g.index].tide){
    const t=g.tideTime,speed=encounters[g.index].beacons?1.75:1.22;
    return offset(g,.235*Math.sin(t*speed),.073*Math.sin(t*speed*2-.3));
  }
  const t=g.time,fleeing=clamp((g.fleeUntil-t)/.68,0,1),sway=g.dazedUntil>t ? .18 : 1;
  return offset(g,Math.sin(t*.85)*.09*sway+Math.sin(fleeing*Math.PI)*.145,Math.cos(t*1.5)*.026*sway-Math.sin(fleeing*Math.PI)*.044);
}
export function aimAt(g,p){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
  g.aim={x:clamp(p.x,0,1),y:clamp(p.y,0,1)};
  if(g.cast?.spell==='arc'&&distance(g,g.aim,beacons(g)[0])<=.115)g.cast.connected=true;
}
export function startCast(g,spell,p){
  if(g.phase!=='roaming'||g.cast||g.flight||!encounters[g.index].spells.includes(spell))return false;
  g.spell=spell;g.cast={spell,start:g.time,connected:false};aimAt(g,p);g.hasInteracted=true;return true;
}
export function cancelCast(g){g.cast=null;}
export function charge(g){
  return g.cast?clamp((g.time-g.cast.start)/(g.cast.spell==='ember' ? .43 : .55),0,1):0;
}
export function atReceiver(g){return distance(g,g.aim,beacons(g)[1])<=.115;}
export function aimedAtTarget(g){return distance(g,g.aim,spiritPosition(g))<=(g.covered ? .165 : .126);}
function fx(g,type,at){g.lastFx={type,at:{...at},start:g.time};return type;}
export function releaseCast(g){
  if(!g.cast)return null;
  const {spell,connected}=g.cast,power=charge(g);g.cast=null;
  if(power<.68)return fx(g,'fizzle',g.aim);
  if(spell==='arc'){
    if(!connected||!atReceiver(g))return fx(g,'unlinked',g.aim);
    g.sealed=false;g.spell='frost';return fx(g,'linked',g.aim);
  }
  if(spell==='ember'){
    g.flight={to:{...g.aim},start:g.time,duration:.38};return fx(g,'launch',g.aim);
  }
  if(g.sealed)return fx(g,'sealed',g.aim);
  if(spell==='frost'){
    if(distance(g,g.aim,spiritPosition(g))>.181)return fx(g,'iceMiss',g.aim);
    g.frozenUntil=g.time+freezeSeconds;g.spell='gravity';return fx(g,'frozen',spiritPosition(g));
  }
  if(g.covered&&aimedAtTarget(g))return fx(g,'blocked',g.aim);
  if(!aimedAtTarget(g)||g.covered){
    if(!g.covered)g.fleeUntil=g.time+.68;
    return fx(g,'miss',g.aim);
  }
  if(!sealable(g))return fx(g,'slipped',g.aim);
  const at=spiritPosition(g);g.capture={at,start:g.time};g.phase='revealing';return fx(g,'capture',at);
}
export function advance(g,seconds){
  const before=g.time;g.time+=Math.max(0,seconds);
  if(encounters[g.index].tide&&!g.sealed&&g.phase==='roaming')g.tideTime+=Math.max(0,g.time-Math.max(before,g.frozenUntil));
  if(g.flight&&g.time>=g.flight.start+g.flight.duration){
    const {to}=g.flight;g.flight=null;
    if(g.covered&&distance(g,to,nest)<=.165){
      g.covered=false;g.charredAt=g.time;g.dazedUntil=g.time+2.2;g.spell='gravity';return fx(g,'bloom',to);
    }
    if(!g.covered&&distance(g,to,spiritPosition(g))<=.15)g.dazedUntil=g.time+2.2;
    return fx(g,'flare',to);
  }
  if(g.phase==='revealing'&&g.time-g.capture.start>=1.48){g.phase='caught';return 'stamp';}
  if(g.phase==='roaming'&&before<g.frozenUntil&&g.time>=g.frozenUntil){
    if(!g.cast)g.spell='frost';
    return fx(g,'thaw',spiritPosition(g));
  }
  return null;
}
