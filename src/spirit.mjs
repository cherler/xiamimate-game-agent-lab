export const encounters = [
  {name:'潮痕石湾',spirit:'苔团',stamp:'青苔岩印',hue:'#91ebca',spells:['gravity','ember'],first:'gravity',next:'前往藤巢',
    note:'苔团翻过石头，露出一粒还温热的种子。'},
  {name:'余烬藤巢',spirit:'灯穗',stamp:'琥珀芽印',hue:'#ffc77c',spells:['gravity','ember'],first:'ember',next:'前往浅滩',vines:true,
    note:'灯穗把种子种在岸边，涨潮时，水下有羽毛一闪。'},
  {name:'回潮浅滩',spirit:'汐翎',stamp:'霜羽潮印',hue:'#a8eaff',spells:['gravity','frost'],first:'frost',next:'前往灯礁',tide:true,
    note:'汐翎掠过浪尖，两盏熄灭的礁灯露出水面。'},
  {name:'双灯雷礁',spirit:'弦铃',stamp:'双灯雷印',hue:'#debdff',spells:['gravity','frost','arc'],first:'arc',next:'循声入雾',tide:true,beacons:true,
    note:'双灯亮起。弦铃听见雾里有幼鲸在叫，又有一口钟轻轻应了它。'},
  {name:'雾钟码头',spirit:'铃壳',stamp:'回声铜印',hue:'#efc37d',spells:['gravity'],first:'gravity',next:'去找灯火',kind:'bells',shore:.10,
    arrival:'幼鲸在雾里叫了一声。三只铜壳里，有一只应了两响。',
    note:'铃壳把钟声送进雾里。幼鲸应了一声，正朝码头游来。'},
  {name:'余温花房',spirit:'芯尾',stamp:'灯芯花印',hue:'#ffb177',spells:['gravity','ember'],first:'ember',next:'寻访镜潮',kind:'wicks',shore:.37,
    arrival:'钟声到了花房。两盏花灯都冷了，守灯的小家伙还蜷着。',
    note:'芯尾从花灯里借出一簇火，塔窗终于有了暖意。'},
  {name:'镜潮池',spirit:'镜翼',stamp:'银鳐星印',hue:'#afe3e5',spells:['gravity','frost'],first:'frost',next:'前往灯塔',kind:'mirror',shore:.64,tide:true,
    arrival:'海面映出一对鳐影。幼鲸要找的星图，只在真身背上。',
    note:'镜翼翻了个身，背上的三颗星恰好描出入港的弯道。'},
  {name:'归航灯塔',spirit:'泊星鲸',stamp:'归航鲸印',hue:'#f3d38d',spells:['gravity','arc'],first:'arc',next:'翻开航记',kind:'home',shore:.89,
    arrival:'钟声、灯火、星图都到了。还有一段暗水，幼鲸不敢游过去。',
    note:'灯一盏盏亮起。大鲸从塔后浮上来，用尾鳍碰了碰小鲸。'}
];
export const journeys=[{name:'潮痕初遇',start:0},{name:'雾海归航',start:4}];
export const spellNames={gravity:'引星',ember:'流火',frost:'凝霜',arc:'引雷'};
export const nest={x:.5,y:.565};
export const freezeSeconds=4.5;
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

export function readJournal(raw){
  try {
    const list=JSON.parse(raw);
    return Array.isArray(list)?encounters.map((_,i)=>i).filter(i=>list.includes(i)):[];
  }catch{return [];}
}
export function nextUndiscovered(stamps){
  const index=encounters.findIndex((_,i)=>!stamps.includes(i));return index<0?0:index;
}
export function createEncounter(index=0,roll=Math.random()){
  const chapter=encounters[index];
  return {
    index,kind:chapter.kind,time:0,phase:'roaming',covered:!!chapter.vines,charredAt:null,sealed:!!chapter.beacons||chapter.kind==='home',
    tideTime:0,frozenUntil:0,variant:clamp(Math.floor(roll*3),0,2),wicks:0,legs:0,
    aim:{...nest},spell:chapter.first,cast:null,flight:null,lastFx:null,capture:null,fleeUntil:0,dazedUntil:0,
    hasInteracted:false,width:1,height:1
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
export function bellShells(g){return [offset(g,-.26,.015),offset(g,0,-.061),offset(g,.26,.015)];}
export function flowerWicks(g){return [offset(g,-.225,.016),offset(g,.225,-.045)];}
export function harborLights(g){return [offset(g,-.27,.092),offset(g,-.012,-.12),offset(g,.27,-.026)];}
export function beacons(g){
  if(g.kind==='home'){
    const start=Math.min(g.legs,1);
    return harborLights(g).slice(start,start+2);
  }
  return [offset(g,-.247,.057),offset(g,.247,-.061)];
}
export function sealable(g){
  return !g.covered&&!g.sealed&&(g.kind!=='wicks'||g.wicks===3)&&(!encounters[g.index].tide||g.time<g.frozenUntil);
}
export function spiritPosition(g){
  if(g.capture)return g.capture.at;
  if(g.kind==='bells')return bellShells(g)[g.variant];
  if(g.covered||g.sealed||g.kind==='wicks'&&g.wicks!==3)return {...nest};
  if(g.kind==='mirror'){
    const t=g.tideTime,side=g.variant===1?-1:1;
    return offset(g,side*(.215+.049*Math.sin(t*1.08)),.052*Math.sin(t*1.64));
  }
  if(encounters[g.index].tide){
    const t=g.tideTime,speed=encounters[g.index].beacons?1.75:1.22;
    return offset(g,.235*Math.sin(t*speed),.073*Math.sin(t*speed*2-.3));
  }
  const t=g.time,fleeing=clamp((g.fleeUntil-t)/.68,0,1),sway=g.dazedUntil>t ? .18 : 1;
  return offset(g,Math.sin(t*.85)*.09*sway+Math.sin(fleeing*Math.PI)*.145,Math.cos(t*1.5)*.026*sway-Math.sin(fleeing*Math.PI)*.044);
}
export function reflection(g){
  const p=spiritPosition(g);return {x:2*nest.x-p.x,y:2*nest.y-p.y};
}
export function aimAt(g,p){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
  g.aim={x:clamp(p.x,0,1),y:clamp(p.y,0,1)};
  if(g.cast?.spell!=='arc')return;
  const [start,middle]=beacons(g);
  if(distance(g,g.aim,start)<=.115)g.cast.connected=true;
  if(g.kind==='home'&&!g.legs&&g.cast.connected&&distance(g,g.aim,middle)<=.115)g.cast.via=true;
}
export function startCast(g,spell,p){
  if(g.phase!=='roaming'||g.cast||g.flight||!encounters[g.index].spells.includes(spell))return false;
  g.spell=spell;g.cast={spell,start:g.time,connected:false,via:false};aimAt(g,p);g.hasInteracted=true;return true;
}
export function cancelCast(g){g.cast=null;}
export function charge(g){
  return g.cast?clamp((g.time-g.cast.start)/(g.cast.spell==='ember' ? .43 : .55),0,1):0;
}
export function atReceiver(g){
  return distance(g,g.aim,beacons(g)[1])<=.115||!!g.cast?.via&&distance(g,g.aim,harborLights(g)[2])<=.115;
}
export function aimedAtTarget(g){return distance(g,g.aim,spiritPosition(g))<=(g.covered ? .165 : .126);}
function fx(g,type,at){g.lastFx={type,at:{...at},start:g.time};return type;}
function lightningCast(g,cast){
  if(g.kind==='home'&&!g.sealed){g.spell='gravity';return fx(g,'alreadyLit',g.aim);}
  if(!cast.connected)return fx(g,'unlinked',g.aim);
  if(g.kind==='home'){
    const lights=harborLights(g);
    const finish=(g.legs===1||cast.via)&&distance(g,g.aim,lights[2])<=.115;
    if(!finish){
      if(g.legs!==0||!cast.via||distance(g,g.aim,lights[1])>.115)return fx(g,'unlinked',g.aim);
      g.legs=1;return fx(g,'waypoint',lights[1]);
    }
    g.legs=2;g.sealed=false;g.spell='gravity';return fx(g,'homeLit',lights[2]);
  }
  if(!atReceiver(g))return fx(g,'unlinked',g.aim);
  g.sealed=false;g.spell='frost';return fx(g,'linked',g.aim);
}
export function releaseCast(g){
  if(!g.cast)return null;
  const cast=g.cast,spell=cast.spell,power=charge(g);g.cast=null;
  if(power<.68)return fx(g,'fizzle',g.aim);
  if(spell==='arc')return lightningCast(g,cast);
  if(spell==='ember'){
    g.flight={to:{...g.aim},start:g.time,duration:.38};return fx(g,'launch',g.aim);
  }
  if(g.sealed)return fx(g,g.kind==='home'?'darkHarbor':'sealed',g.aim);
  if(g.kind==='wicks'&&g.wicks!==3)return fx(g,'coldWicks',g.aim);
  if(spell==='frost'){
    if(g.kind==='mirror'&&distance(g,g.aim,reflection(g))<=.15)return fx(g,'mirage',g.aim);
    if(distance(g,g.aim,spiritPosition(g))>.181)return fx(g,'iceMiss',g.aim);
    g.frozenUntil=g.time+freezeSeconds;g.spell='gravity';return fx(g,'frozen',spiritPosition(g));
  }
  if(g.covered&&aimedAtTarget(g))return fx(g,'blocked',g.aim);
  if(!aimedAtTarget(g)||g.covered){
    if(g.kind==='bells'&&bellShells(g).some(p=>distance(g,g.aim,p)<=.14))return fx(g,'hollow',g.aim);
    if(!g.covered)g.fleeUntil=g.time+.68;
    return fx(g,'miss',g.aim);
  }
  if(!sealable(g))return fx(g,'slipped',g.aim);
  const at=spiritPosition(g);g.capture={at,start:g.time};g.phase='revealing';return fx(g,'capture',at);
}
function emberLanding(g,to){
  if(g.kind==='wicks'){
    const flowers=flowerWicks(g),i=flowers.findIndex(p=>distance(g,to,p)<=.14);
    if(i<0)return fx(g,'flare',to);
    const bit=1<<i;
    if(g.wicks&bit)return fx(g,'warmWick',flowers[i]);
    g.wicks|=bit;
    if(g.wicks===3){g.spell='gravity';return fx(g,'awaken',flowers[i]);}
    return fx(g,'kindle',flowers[i]);
  }
  if(g.covered&&distance(g,to,nest)<=.165){
    g.covered=false;g.charredAt=g.time;g.dazedUntil=g.time+2.2;g.spell='gravity';return fx(g,'bloom',to);
  }
  if(!g.covered&&distance(g,to,spiritPosition(g))<=.15)g.dazedUntil=g.time+2.2;
  return fx(g,'flare',to);
}
export function advance(g,seconds){
  const before=g.time;g.time+=Math.max(0,seconds);
  if(encounters[g.index].tide&&!g.sealed&&g.phase==='roaming')g.tideTime+=Math.max(0,g.time-Math.max(before,g.frozenUntil));
  if(g.flight&&g.time>=g.flight.start+g.flight.duration){
    const {to}=g.flight;g.flight=null;return emberLanding(g,to);
  }
  if(g.phase==='revealing'&&g.time-g.capture.start>=(g.kind==='home'?2.7:1.48)){g.phase='caught';return 'stamp';}
  if(g.phase==='roaming'&&before<g.frozenUntil&&g.time>=g.frozenUntil){
    if(!g.cast)g.spell='frost';return fx(g,'thaw',spiritPosition(g));
  }
  return null;
}
