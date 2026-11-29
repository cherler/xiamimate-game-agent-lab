import {COLS, ROWS, PARTS, POST, starter, inside, fixed, partAt, placementError, delivery, encodePlan, decodePlan} from '../src/harbor.mjs';
import {projection,pickCell,drawHarbor,partIcon} from './harbor-art.mjs';
import {localGameStorage} from './storage.mjs';
import {challengeURL,shareChallenge} from './share-challenge.mjs';

const root=document.getElementById('build'), $=selector=>root.querySelector(selector);
const cue=name=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:name}));
let plan,personal,shared,history,active=false,tool,rotation,selected,ghost,drag,keyboard,focusCell;
let canvas,ctx,view,resize,events,frame,previous,clock,trial,traveler,gap,arrived=false;
function mount(){
  root.innerHTML=`<div class="harbor-game">
    <header class="harbor-head"><div><h1>阿米搭搭乐</h1><b>邮局 <span>→</span> 灯塔</b></div><a class="harbor-home" href="#build" hidden>我的港湾</a><button class="harbor-share">分享图纸</button></header>
    <div class="harbor-field"><canvas class="harbor-board" tabindex="0" aria-label="港湾建造棋盘，方向键选择格子，回车放置，R 旋转，Delete 拆除"></canvas>
      <div class="harbor-readout"><span class="harbor-status" role="status"></span><button class="harbor-test">试送 <span aria-hidden="true">▶</span></button></div></div>
    <div class="harbor-kit"><div class="harbor-tools"><b>零件盒</b><button data-act="turn">↻ 转向</button><button data-act="remove">拆除</button><button data-act="undo">↶ 撤销</button></div>
      <div class="harbor-palette" aria-label="选择预制件"></div></div></div><aside class="build-settings"><button data-act="clear">收回全部零件</button></aside>`;
  canvas=$('.harbor-board');ctx=canvas.getContext('2d');
  for(const [type,name] of Object.entries(PARTS)){
    const b=document.createElement('button');b.dataset.part=type;b.setAttribute('aria-label',name);
    const icon=document.createElement('canvas');icon.setAttribute('aria-hidden','true');
    b.append(icon,name);$('.harbor-palette').append(b);
    b.onclick=e=>{if(e.detail===0)choose(type);};
  }
  $('[data-act="turn"]').onclick=rotate;
  $('[data-act="remove"]').onclick=remove;
  $('[data-act="undo"]').onclick=undo;
  $('[data-act="clear"]').onclick=()=>{
    if(trial||!plan.length)return;
    change([],-1,'零件已收回 · 可撤销');
    if(document.body.classList.contains('screen-settings-open'))document.getElementById('screen-settings-close').click();
  };
  $('.harbor-test').onclick=()=>trial?stopDelivery():testDelivery();
  $('.harbor-home').hidden=!shared;
  $('.harbor-share').onclick=async()=>{
    const button=$('.harbor-share'),result=await shareChallenge('来走走我搭的港湾',challengeURL('build',{plan:encodePlan(plan)}),'复制港湾图纸链接');
    if(result==='copied'&&button.isConnected)message('图纸链接已复制');
  };
}
function message(text){$('.harbor-status').textContent=text;}
function controls(){
  const pieces=root.querySelectorAll('[data-part]');
  for(const b of pieces){
    const chosen=b.dataset.part===tool,r=chosen?rotation:0,icon=b.querySelector('canvas');
    b.setAttribute('aria-pressed',String(chosen));b.disabled=!!trial;
    if(icon.dataset.rotation!==String(r)){partIcon(icon,b.dataset.part,r);icon.dataset.rotation=r;}
  }
  $('[data-act="turn"]').disabled=!!trial;
  $('[data-act="remove"]').disabled=!!trial||selected<0;
  $('[data-act="undo"]').disabled=!!trial||!history.length;
  $('[data-act="clear"]').disabled=!!trial||!plan.length;
  const button=$('.harbor-test');button.firstChild.textContent=trial?'停下 ':arrived?'再试送 ':'试送 ';
  button.querySelector('span').textContent=trial?'■':'▶';
  root.dataset.phase=trial?'testing':arrived?'delivered':'building';
}
function fit(){
  const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(box.width*dpr);canvas.height=Math.round(box.height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);view=projection(box.width,box.height);
  paint();
}
function paint(){
  if(!active||!view)return;
  drawHarbor(ctx,canvas.clientWidth,canvas.clientHeight,view,{plan,selected,ghost,gap,traveler,travelClock:clock*14,focus:keyboard?focusCell:null});
}
function resetTrip(){trial=null;arrived=false;traveler=null;gap=null;clock=0;previous=0;cancelAnimationFrame(frame);frame=0;}
function persist(){
  if(shared)return;
  personal=plan;
  try{localGameStorage.setItem('harbor-plan',encodePlan(plan));}catch{}
}
function change(next,index,label){
  history.push(plan);if(history.length>60)history.shift();plan=next;selected=index;
  if(index>=0){tool=plan[index].type;rotation=plan[index].r;}
  resetTrip();ghost=null;persist();message(label);controls();paint();
}
function choose(type){
  if(trial)return;
  tool=type;rotation=0;selected=-1;ghost=null;
  message(type==='bridge'?'拱桥跨两格水面':PARTS[type]+' · 轻点空地放置');controls();paint();
}
function select(index){
  selected=index;tool=plan[index].type;rotation=plan[index].r;ghost=null;
  message(PARTS[tool]+' · 拖动可移位');controls();paint();
}
function rotate(){
  if(trial)return;
  if(selected<0){
    rotation=(rotation+1)%4;
    if(ghost)preview(ghost.part,-1);
    message(PARTS[tool]+'已转向');controls();paint();return;
  }
  const original=plan[selected];
  for(let step=1;step<4;step++){
    const next={...original,r:(original.r+step)%4};
    if(!placementError(plan,next,selected)){
      change(plan.map((p,i)=>i===selected?next:p),selected,'已转向');cue('harbor-fit');return;
    }
  }
  message('这里没有转向空间');
}
function remove(){
  if(trial||selected<0)return;
  change(plan.filter((_,i)=>i!==selected),-1,'已收回零件');cue('harbor-fit');
}
function undo(){
  if(trial||!history.length)return;
  resetTrip();plan=history.pop();selected=-1;ghost=null;persist();message('已撤销');controls();paint();
}
function candidate(tile,index){
  return index<0?{type:tool,r:rotation,...tile}:{...plan[index],...tile};
}
function preview(tile,index){
  const p=candidate({x:tile.x,y:tile.y},index);ghost={part:p,error:placementError(plan,p,index)};paint();
}
function place(tile,index){
  const p=candidate(tile,index),error=placementError(plan,p,index);
  if(error){message(error);ghost=null;paint();return;}
  if(index>=0&&p.x===plan[index].x&&p.y===plan[index].y){select(index);return;}
  const next=index<0?[...plan,p]:plan.map((part,i)=>i===index?p:part);
  // Keep a tray tool in hand for repeated placement. Moving an existing piece keeps it selected.
  change(next,index,PARTS[p.type]+(index<0?'已放好':'已移位'));cue('harbor-fit');
}
function cellAt(e){
  const b=canvas.getBoundingClientRect();return pickCell(view,e.clientX-b.left,e.clientY-b.top);
}
function anchor(cell){return {x:cell.x-(drag?.offX||0),y:cell.y-(drag?.offY||0)};}
function down(e){
  const button=e.target.closest('[data-part]');
  if(trial||drag||e.button!==0||!view||(!button&&e.target!==canvas))return;
  e.preventDefault();keyboard=false;
  const tile=cellAt(e);
  if(button){choose(button.dataset.part);button.focus({preventScroll:true});}
  else {
    canvas.focus({preventScroll:true});
    if(!inside(tile.x,tile.y))return;
    focusCell=tile;
    if(fixed(tile.x,tile.y)){message(tile.x===POST.x?'邮局 · 送货起点':'灯塔 · 收件处');return;}
  }
  const touched=button?-1:partAt(plan,tile.x,tile.y);
  const source=button?-1:(touched>=0?touched:selected);
  const owner=button||canvas;owner.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,owner,button,touched,source,startX:e.clientX,startY:e.clientY,moved:false,
    offX:touched>=0?tile.x-plan[touched].x:0,offY:touched>=0?tile.y-plan[touched].y:0};
  if(touched>=0)select(touched);else if(!button)preview(tile,source);
}
function move(e){
  if(!view||trial)return;
  if(!drag){
    if(e.target!==canvas||e.pointerType!=='mouse'||keyboard||selected>=0)return;
    const t=cellAt(e);
    if(inside(t.x,t.y)&&partAt(plan,t.x,t.y)<0&&!fixed(t.x,t.y))preview(t,-1);else if(ghost){ghost=null;paint();}
    return;
  }
  if(drag.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5)drag.moved=true;
  if(!drag.moved)return;
  const tile=cellAt(e);
  if(inside(tile.x,tile.y))preview(anchor(tile),drag.source);else{ghost=null;paint();}
}
function cancelDrag(){
  if(drag?.owner.hasPointerCapture(drag.id))drag.owner.releasePointerCapture(drag.id);
  drag=null;ghost=null;paint();
}
function up(e){
  if(drag?.id!==e.pointerId)return;
  const d=drag,tile=cellAt(e),target=anchor(tile);cancelDrag();
  if(d.button&&!d.moved)return;
  if(!d.moved&&d.touched>=0)return;
  if(inside(tile.x,tile.y))place(target,d.source);
}
function stopDelivery(){
  if(!trial)return;
  resetTrip();message('已回到邮局');controls();paint();
}
function step(now){
  frame=0;if(!active||!trial||document.hidden)return;
  const dt=previous?Math.min(.20,(now-previous)/1000):0;previous=now;clock+=dt;
  const last=trial.path.length-1,progress=Math.max(0,(clock-.22)*2.45);
  const at=Math.min(last,Math.floor(progress)),a=trial.path[at],b=trial.path[Math.min(last,at+1)],mix=Math.min(1,progress-at);
  traveler={x:a.x+(b.x-a.x)*mix,y:a.y+(b.y-a.y)*mix};
  if(progress>last+.45){
    arrived=trial.arrived;gap=trial.gap;trial=null;
    message(arrived?'签收啦！':'路断在标记处');cue(arrived?'harbor-delivered':'block');controls();
  }
  paint();if(trial)frame=requestAnimationFrame(step);
}
function testDelivery(){
  if(trial)return;
  cancelDrag();resetTrip();keyboard=false;selected=-1;trial=delivery(plan);traveler={...POST};
  message('阿米送货中');controls();paint();frame=requestAnimationFrame(step);
}
function key(e){
  if(trial)return;
  const arrows={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(Object.hasOwn(arrows,e.key)){
    e.preventDefault();keyboard=true;
    const [dx,dy]=arrows[e.key];focusCell={x:Math.max(0,Math.min(COLS-1,focusCell.x+dx)),y:Math.max(0,Math.min(ROWS-1,focusCell.y+dy))};paint();
  }else if(e.key==='Enter'){
    e.preventDefault();keyboard=true;const p=partAt(plan,focusCell.x,focusCell.y);
    if(p>=0)select(p);else place(focusCell,selected);
  }else if(e.key.toLowerCase()==='r')rotate();
  else if(['Backspace','Delete'].includes(e.key)){e.preventDefault();remove();}
  else if(e.key==='Escape'){choose(tool);keyboard=false;paint();}
}
export function openGame(params){
  if(active)closeGame();
  active=true;const code=params?.get('plan'),draft=code===undefined||code===null?null:decodePlan(code);
  shared=draft!==null;
  let own;try{own=decodePlan(localGameStorage.getItem('harbor-plan'));}catch{}
  plan=draft??own??personal??starter();history=[];tool='bridge';rotation=0;selected=-1;keyboard=false;
  focusCell={x:3,y:2};drag=null;ghost=null;resetTrip();
  gap=delivery(plan).gap;
  mount();message(code!=null&&!shared?'图纸无效，已打开自己的港湾':shared?'朋友的港湾 · 可以试送':gap?'把道路接到灯塔':'港湾就绪');controls();
  events=new AbortController();const opts={signal:events.signal};
  root.addEventListener('pointerdown',down,opts);root.addEventListener('pointermove',move,opts);root.addEventListener('pointerup',up,opts);
  const cancel=e=>{if(drag?.id===e.pointerId)cancelDrag();};
  root.addEventListener('pointercancel',cancel,opts);root.addEventListener('lostpointercapture',cancel,opts);
  canvas.addEventListener('pointerleave',()=>{if(!drag){ghost=null;paint();}},opts);
  canvas.addEventListener('keydown',key,opts);window.addEventListener('glimmer-screen-pause',stopDelivery,opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelDrag();stopDelivery();}},opts);
  resize=new ResizeObserver(fit);resize.observe(canvas);fit();
}
export function closeGame(){
  if(!active)return;
  cancelDrag();resetTrip();active=false;resize.disconnect();events.abort();view=null;root.replaceChildren();
}
export const musicActive=()=>active;
