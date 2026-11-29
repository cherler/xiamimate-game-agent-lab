import {openPeerRoom} from './peer-room.mjs';
import {createFriendAction,friendActionView,acceptFriendInput,readyFriendAction,pauseFriendAction,stepFriendAction} from '../src/friend-action.mjs';
import {draw,geometry} from './board.mjs';
import {createInkMatchFeedback} from './ink-match-feedback.mjs';
import {createInkRenderer,inkWorldPoint,inkScreenVector} from './ink-board.mjs';
import {pongTarget,pongAxis,PONG_VIEWS,PONG_SKILL_KEYS,foodEvents,arcadeSounds} from './arcade-view.mjs';
import {screenFraction,screenDelta,rotatedScreen} from './screen-coordinates.mjs';
import {sessionGameStorage as storage} from './storage.mjs';

let session=null;
const names={snake:'双蛇争食',pong:'乒乓球',ink:'微光喷射'};
const status=text=>window.dispatchEvent(new CustomEvent('glimmer-friend-status',{detail:text}));
const save=(key,value)=>{try{storage.setItem(key,JSON.stringify(value));}catch{}};
const read=key=>{try{return JSON.parse(storage.getItem(key));}catch{return null;}};
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
const emit=name=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:name}));

export async function startActionFriend(game,code) {
 closeActionFriend();
 const key='peer-action-'+game+'-'+code;
 const prior=read(key);
 const identity=prior?.token||token();
 const options={map:document.getElementById('ink-map')?.value,pace:Number(document.getElementById('snake-pace')?.value)};
 const controller=new AbortController();
 let host=prior?.actor===0&&prior.host?prior.host:createFriendAction(game,options);
 if(host.state?.game!==game)host=createFriendAction(game,options);
 if(host.phase!=='finished')pauseFriendAction(host);
 const current={game,code,key,identity,controller,host,guestToken:prior?.guestToken||null,peer:null,view:null,previous:null,received:0,connected:false,seq:0,keys:new Set(),direction:null,target:300,skill:null,move:{x:0,y:0},aim:null,aimPoint:null,dive:false,touchAim:false,frame:0,timer:null,last:performance.now(),acc:0,sent:0,persisted:0};
 current.foodBursts=[];current.headTrace=[];
 session=current;
 function persist(){
  if(!current.peer)return;
  save(key,{token:identity,actor:current.peer.actor,guestToken:current.guestToken,host:current.peer.actor===0?host:undefined});
 }
 function show(next){
  if(session!==current)return;
  const sameMatch=current.view?.epoch===next.epoch;
  const before=sameMatch?current.view?.state:null;
  const now=performance.now(), after=next.state, actor=current.peer?.actor??0;
  if(!sameMatch){current.foodBursts=[];current.headTrace=[];}
  if(before && after.tick>before.tick && game!=='ink'){
   for(const cue of arcadeSounds(before,after))emit(cue);
   if(game==='snake'){
    current.foodBursts.push(...foodEvents(before,after,now));
    if(!current.headTrace.length)current.headTrace.push(before.bodies[actor][0]);
    const head=after.bodies[actor][0];
    if(current.headTrace.at(-1)!==head)current.headTrace.push(head);
    current.headTrace=current.headTrace.slice(-7);
   }
  }
  current.previous=before;current.view=next;current.received=now;
  current.seq=Math.max(current.seq,next.inputSeq?.[current.peer?.actor]||0);
 }
 function publish(){
  const value=friendActionView(host);show(structuredClone(value));current.peer?.send('state',value,{replaceable:true});
 }
 function pause(){
  if(session!==current||!current.peer)return;
  current.keys.clear();current.move={x:0,y:0};current.dive=false;current.skill=null;current.acc=0;
  if(current.peer.actor===0){pauseFriendAction(host);publish();persist();}
  else current.peer.request('pause').then(show).catch(()=>{});
 }
 current.pause=pause;
 async function synchronize(){
  if(!current.peer||session!==current)return;
  try{show(await current.peer.request('join'));persist();}catch(e){status(e.message);}
 }
 try {
  current.peer=await openPeerRoom({
   game,code,token:identity,actor:prior?.actor,guestToken:prior?.guestToken||null,signal:controller.signal,
   onGuestToken:value=>{current.guestToken=value;persist();},
   handleRequest:({actor,method,body})=>{
    if(method==='join'){if(actor===1&&host.phase==='waiting')host.phase='paused';return friendActionView(host);}
    if(method==='ready'){readyFriendAction(host,actor);publish();persist();return friendActionView(host);}
    if(method==='pause'){pauseFriendAction(host);publish();persist();return friendActionView(host);}
    if(method==='again'){
     if(host.phase!=='finished')throw Error('本局尚未结束');
     host=createFriendAction(game,{map:host.state.map,pace:host.pace});current.host=host;
     host.phase='paused';publish();persist();return friendActionView(host);
    }
    if(method==='view')return friendActionView(host);
    throw Error('无效房间操作');
   },
   onMessage:({actor,type,body})=>{
    if(session!==current)return;
    if(type==='input'&&actor===1)acceptFriendInput(host,actor,body);
    if(type==='state'&&actor===0&&body?.game===game&&body.state?.game===game)show(body);
   },
   onStatus:(value,detail)=>{
    if(session!==current)return;
    current.connected=value==='connected';
    if(value==='connected'){status('');synchronize();}
    else if(value==='waiting')status('房间 '+code+' · 等待朋友');
    else if(value==='connecting')status('正在连接房间…');
    else{
     pause();
     status(detail||'连接中断，等待朋友回来');
    }
   }
  });
  if(session!==current){current.peer.close();return;}
  persist();await synchronize();mount(current);
  current.last=performance.now();
  current.timer=setInterval(()=>networkTick(current,publish,persist),16);
  current.frame=requestAnimationFrame(()=>paint(current));
 }catch(e){if(session===current)closeActionFriend();throw e;}
}

function networkTick(c,publish,persist) {
 if(session!==c)return;
 const now=performance.now(),elapsed=Math.min(100,now-c.last);c.last=now;
 const actor=c.peer.actor;
 if(c.connected&&c.view?.phase==='playing'&&now-c.sent>=40){
  const packet={epoch:c.view.epoch,seq:++c.seq,input:input(c)};
  if(actor===0)acceptFriendInput(c.host,0,packet);else c.peer.send('input',packet);
  c.sent=now;
 }
 if(actor!==0)return;
 if(c.connected){
  if(c.host.phase==='countdown'){
   c.host.countdown=Math.max(0,c.host.countdown-elapsed/1000);
   if(!c.host.countdown){c.host.phase='playing';c.acc=0;}
  }
  if(c.host.phase==='playing'){
   const dt=c.game==='snake'?c.host.pace:c.game==='pong'?1000/60:1000/30;
   c.acc+=elapsed;
   while(c.acc>=dt&&c.host.phase==='playing'){stepFriendAction(c.host);c.acc-=dt;}
  }
 }
 if(now-(c.published||0)>=50){publish();c.published=now;}
 if(now-c.persisted>=1200){persist();c.persisted=now;}
}

function input(c){
 const s=c.view.state,actor=c.peer.actor;
 if(c.game==='snake'){const next=c.direction;c.direction=null;return next;}
 if(c.game==='pong'){
  const view=c.pongView;
  for(const key of c.keys){const axis=pongAxis(view,key);if(axis)c.target=s.paddles[actor]+axis*90;}
  const value={target:c.target};if(c.skill)value.skill=c.skill;c.skill=null;return value;
 }
 let {x,y}=c.move;
 if(c.keys.has('left'))x--;if(c.keys.has('right'))x++;if(c.keys.has('up'))y--;if(c.keys.has('down'))y++;
 const world=inkScreenVector(c.renderer.view,x,y),p=s.players[actor*4];
 if(c.aimPoint)c.aim=Math.atan2(c.aimPoint.y-p.y,c.aimPoint.x-p.x);
 else if(!c.touchAim&&(world.x||world.y))c.aim=Math.atan2(world.y,world.x);
 const dive=c.dive||c.keys.has('dive');
 return {...world,angle:c.aim??p.angle,fire:!dive,dive};
}

function mount(c) {
 let root=document.getElementById('friend-action');
 if(!root){root=document.createElement('section');root.id='friend-action';document.body.append(root);}
 root.hidden=false;document.body.classList.add('friend-action-mode');
 root.innerHTML=`<header class="friend-action-head"><strong>${names[c.game]}</strong><small>房间 ${c.code}</small><button id="friend-action-pause">暂停</button><button id="friend-action-exit">退出</button></header><div class="friend-action-field"><canvas id="friend-action-canvas" tabindex="0" aria-label="${names[c.game]}好友战场"></canvas><div class="friend-action-scores"><b id="friend-score-me"></b><span id="friend-action-clock"></span><b id="friend-score-them"></b></div>${c.game==='ink'?'<div class="friend-ink-pad" id="friend-move"><i></i><span>移动</span></div><div class="friend-ink-pad" id="friend-aim"><i></i><span>瞄准</span></div><button id="friend-dive">潜行</button>':''}<div class="friend-action-panel" id="friend-action-panel"><strong id="friend-action-title"></strong><span id="friend-action-subtitle"></span><button id="friend-action-ready" class="primary">准备</button></div></div><div class="friend-action-controls">${c.game==='ink'?'':c.game==='pong'?'<button data-friend-direction="left">◀</button><button data-friend-direction="up">▲</button><button data-friend-direction="down">▼</button><button data-friend-direction="right">▶</button><button data-friend-skill="dash">冲刺</button><button data-friend-skill="power">快球</button><button data-friend-skill="spin">旋球</button>':['left','up','down','right'].map((d,i)=>'<button data-friend-direction="'+d+'">'+['◀','▲','▼','▶'][i]+'</button>').join('')}</div>`;
 const $=id=>root.querySelector('#'+id);
 c.canvas=$('friend-action-canvas');
 c.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(c.game==='pong'){
  const chosen=document.getElementById('pong-view')?.value||'bottom';
  c.pongView=c.peer.actor===0?chosen:({left:'right',right:'left',top:'bottom',bottom:'top'})[chosen];
  const rotate=document.createElement('button');rotate.id='friend-pong-rotate';rotate.textContent='方位';
  $('friend-action-pause').before(rotate);
  const arrange=()=>root.querySelectorAll('[data-friend-direction]').forEach(b=>b.hidden=!pongAxis(c.pongView,b.dataset.friendDirection));
  rotate.onclick=()=>{c.pongView=PONG_VIEWS[(PONG_VIEWS.indexOf(c.pongView)+1)%4];c.keys.clear();arrange();};
  arrange();
 }
 if(c.game==='ink'){
  c.renderer=createInkRenderer(c.canvas,c.peer.actor*4);
  c.feedback=createInkMatchFeedback(c.peer.actor);
  c.leadBadge=document.createElement('span');
  c.leadBadge.className='friend-ink-lead';c.leadBadge.hidden=true;
  c.leadBadge.setAttribute('role','status');
  c.canvas.parentElement.append(c.leadBadge);
 }
 $('friend-action-exit').onclick=()=>{closeActionFriend(true);window.dispatchEvent(new Event('glimmer-friend-leave'));};
 $('friend-action-pause').onclick=c.pause;
 $('friend-action-ready').onclick=async()=>{
  if(!c.connected)return;
  window.dispatchEvent(new Event('glimmer-enable-sound'));
  try{
   const method=c.view.phase==='finished'?'again':'ready';
   const value=await c.peer.request(method);
   c.view=value;c.received=performance.now();c.canvas.focus({preventScroll:true});
  }catch(e){status(e.message);}
 };
 for(const button of root.querySelectorAll('[data-friend-direction]')){
  button.onpointerdown=e=>{e.preventDefault();c.direction=button.dataset.friendDirection;c.keys.add(c.direction);button.setPointerCapture(e.pointerId);};
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>c.keys.delete(button.dataset.friendDirection);
 }
 for(const b of root.querySelectorAll('[data-friend-skill]'))b.onclick=()=>c.skill=b.dataset.friendSkill;
 let start=null;
 c.canvas.onpointerdown=e=>{start={x:e.clientX,y:e.clientY};c.canvas.setPointerCapture(e.pointerId);point(e);};
 c.canvas.onpointermove=e=>{if(c.game==='ink'&&e.pointerType!=='touch'||c.canvas.hasPointerCapture(e.pointerId))point(e);};
 c.canvas.onpointerup=e=>{
  if(c.game==='snake'&&start){const {x,y}=screenDelta(e.clientX-start.x,e.clientY-start.y,rotatedScreen(c.canvas));if(Math.max(Math.abs(x),Math.abs(y))>12)c.direction=Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up';}
  start=null;
 };
 c.canvas.onpointerleave=()=>{c.aimPoint=null;};
 function point(e){
  const rect=c.canvas.getBoundingClientRect(),fraction=screenFraction(rect,e,rotatedScreen(c.canvas));
  const x=fraction.x*c.canvas.clientWidth,y=fraction.y*c.canvas.clientHeight;
  if(c.game==='pong'){
   const view=c.pongView,g=geometry(c.canvas,'pong',view);
   c.target=pongTarget(view,(x-g.x)/g.scale,(y-g.y)/g.scale);
  }else if(c.game==='ink')c.aimPoint=inkWorldPoint(c.renderer.view,x,y);
 }
 if(c.game==='ink'){
  for(const type of ['move','aim']){
   const pad=$('friend-'+type);
   const update=e=>{
    const rect=pad.getBoundingClientRect(),delta=screenDelta(e.clientX-rect.x-rect.width/2,e.clientY-rect.y-rect.height/2,rotatedScreen(pad));
    const dx=delta.x,dy=delta.y;
    const d=Math.hypot(dx,dy),strength=Math.min(1,Math.max(0,(d-5)/30));
    const x=d?dx/d*strength:0,y=d?dy/d*strength:0;
    pad.querySelector('i').style.transform=`translate(${x*22}px,${y*22}px)`;
    if(type==='move')c.move={x,y};
    else if(strength){const world=inkScreenVector(c.renderer.view,x,y);c.aim=Math.atan2(world.y,world.x);c.touchAim=true;c.aimPoint=null;}
   };
   pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);update(e);};
   pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))update(e);};
   pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=()=>{
    pad.querySelector('i').style.transform='';
    if(type==='move')c.move={x:0,y:0};else c.touchAim=false;
   };
  }
  const dive=$('friend-dive');
  dive.onpointerdown=e=>{e.preventDefault();dive.setPointerCapture(e.pointerId);c.dive=true;};
  dive.onpointerup=dive.onpointercancel=dive.onlostpointercapture=()=>c.dive=false;
 }
}

function paint(c) {
 if(session!==c||!c.view||!c.canvas)return;
 const {state:s,phase}=c.view,actor=c.peer.actor,now=performance.now();
 const progress=Math.min(1,(now-c.received)/50);
 if(c.game==='ink'){
  c.renderer.draw(s,c.previous,progress,c.aim,c.view.reclaims?.[actor]||[]);
  const notice=c.feedback.update(s,phase==='playing'&&c.connected);
  const badge=c.leadBadge;
  if(badge.textContent!==notice){badge.textContent=notice;badge.hidden=!notice;}
  const next=phase==='playing'&&s.jets?.[actor*4]&&!s.players[actor*4].respawn?(s.players[actor*4].refilling?'thin':'wide'):'off';
  if(next!==c.flow){c.flow=next;window.dispatchEvent(new CustomEvent('glimmer-ink-flow',{detail:next}));}
 }else{
  c.foodBursts=c.foodBursts.filter(e=>now-e.at<800);
  c.canvas.dataset.foodBursts=String(c.foodBursts.length);
  draw(c.canvas,s,{previous:c.previous,progress,view:c.pongView,now,player:actor,
    headTrace:c.headTrace,effects:c.foodBursts,reduced:c.reduced});
 }
 const $=id=>document.getElementById(id);
 const scores=c.game==='ink'?s.scores.map(n=>(n/s.total*100).toFixed(1)+'%'):s.score;
 $('friend-score-me').textContent='你 '+scores[actor];
 $('friend-score-them').textContent=scores[1-actor]+' 朋友';
 $('friend-score-me').style.color=actor===0?'#83ead6':'#ffb599';
 $('friend-score-them').style.color=actor===0?'#ffb599':'#83ead6';
 const left=Math.max(0,Math.ceil(c.game==='snake'?(180-s.tick)*c.view.pace/1000:c.game==='pong'?(7200-s.tick)/60:(5400-s.tick)/30));
 $('friend-action-clock').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 const panel=$('friend-action-panel'),ready=$('friend-action-ready');
 panel.hidden=phase==='playing'&&c.connected;
 ready.hidden=phase==='countdown';ready.disabled=!c.connected||!!c.view.ready[actor]&&phase!=='finished';
 const title=phase==='finished'?(s.winner===-1?'平局':s.winner===actor?'你赢了':'朋友获胜'):!c.connected?'等待朋友':phase==='countdown'?Math.ceil(c.view.countdown):c.view.ready[actor]?'等待朋友准备':'准备开局';
 $('friend-action-title').textContent=title;
 const me=c.game==='ink'?s.players[actor*4]:null;
 $('friend-action-subtitle').textContent=phase==='finished'?'再来一局，双方重新准备':c.game==='snake'?(actor?'你是橙蛇':'你是青蛇'):c.game==='pong'?(actor?'你是橙色球拍':'你是青色球拍'):'每人带领 3 位队友';
 ready.textContent=phase==='finished'?'再来一局':c.view.ready[actor]?'已准备':'准备';
 if(c.game==='pong')for(const b of document.querySelectorAll('[data-friend-skill]')){
  const skill=b.dataset.friendSkill,left=s.cooldowns[actor][skill];
  b.disabled=phase!=='playing'||!!s.serve||left>0;
  b.textContent=({dash:'冲刺',power:'快球',spin:'旋球'})[skill]+(left>0?' '+Math.ceil(left/60):s.armed[actor]===skill?' ✓':'');
 }
 if(me?.respawn&&phase==='playing')$('friend-action-clock').textContent='重生 '+Math.ceil(me.respawn/30);
 c.canvas.dataset.game=c.game;c.canvas.dataset.actor=actor;c.canvas.dataset.tick=s.tick;c.canvas.dataset.phase=phase;
 c.canvas.dataset.state=JSON.stringify(c.game==='ink'?{players:s.players.map(p=>({x:p.x,y:p.y})),scores:s.scores}:s);
 if(c.game==='ink')$('friend-action-clock').classList.toggle('friend-clock-urgent',left<=30);
 c.frame=requestAnimationFrame(()=>paint(c));
}

export function closeActionFriend(permanent=false) {
 const c=session;if(!c)return;
 if(c.peer?.actor===0){
  pauseFriendAction(c.host);
  save(c.key,{token:c.identity,actor:0,guestToken:c.guestToken,host:c.host});
 }
 c.feedback?.close();
 session=null;clearInterval(c.timer);cancelAnimationFrame(c.frame);c.peer?.close(permanent);c.controller.abort();
 if(permanent)try{storage.removeItem(c.key);}catch{}
 document.getElementById('friend-action')?.setAttribute('hidden','');
 document.body.classList.remove('friend-action-mode');
 window.dispatchEvent(new CustomEvent('glimmer-ink-flow',{detail:'off'}));
}
export const actionFriendActive=()=>!!session;
export const actionFriendMusicActive=()=>session?.view?.phase==='playing';
const keyNames={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ShiftLeft:'dive',ShiftRight:'dive',Space:'dive'};
window.addEventListener('keydown',e=>{
 const c=session;if(!c||!c.canvas||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea,dialog'))return;
 if(keyNames[e.code]){e.preventDefault();c.keys.add(keyNames[e.code]);if(!e.repeat)c.direction=keyNames[e.code];}
 if(c.game==='pong'&&!e.repeat){const skill=PONG_SKILL_KEYS[e.code];if(skill){e.preventDefault();c.skill=skill;}}
 if(e.key==='Escape')c.pause();
});
window.addEventListener('keyup',e=>session?.keys.delete(keyNames[e.code]));
document.addEventListener('visibilitychange',()=>{if(document.hidden)session?.pause();});
window.addEventListener('glimmer-screen-pause',()=>session?.pause());
window.addEventListener('pagehide',()=>closeActionFriend());
