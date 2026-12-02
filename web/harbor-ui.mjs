import {COLS, ROWS, PARTS, starter, inside, fixed, partAt, placementError, delivery, encodePlan, decodePlan, kitTypes, supply, sameCell} from '../src/harbor.mjs';
import {HARBOR_LEVELS,FIRST_HARBOR,harborLevel} from '../src/harbor-levels.mjs';
import {projection,pickCell,drawHarbor,partIcon,courierPose,deliveryProgress} from './harbor-art.mjs';
import {localGameStorage} from './storage.mjs';
import {challengeURL,shareChallenge} from './share-challenge.mjs';

const root=document.getElementById('build'), $=selector=>root.querySelector(selector);
const cue=name=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:name}));
const personal=new Map(),completed=new Set(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
let level=FIRST_HARBOR,lastPersonal=1,plan,shared,history,active=false,tool,rotation,selected,ghost,drag,keyboard,focusCell;
let canvas,ctx,view,resize,events,frame,previous,clock,trial,traveler,gap,arrived=false,stamped=0;
const planKey=id=>id===1?'harbor-plan':'harbor-plan-'+id;
function read(key){try{return localGameStorage.getItem(key);}catch{return null;}}
function write(key,value){try{localGameStorage.setItem(key,value);}catch{}}
function markDelivered(){
  if(shared)return;
  completed.add(level.id);write('harbor-delivered-'+level.id,'1');updatePicker();
}
function updatePicker(){
  for(const option of $('.harbor-picker').options){
    const stop=harborLevel(option.value);
    option.textContent='第 '+stop.id+' 关 · '+stop.name+(completed.has(stop.id)?' ✓':'');
  }
}
function mount(){
  root.innerHTML=`<div class="harbor-game">
    <header class="harbor-head"><div><h1>阿米搭搭乐</h1><select class="harbor-picker" aria-label="选择邮路关卡"></select></div><a class="harbor-home" href="#build" hidden>我的港湾</a><button class="harbor-share">分享图纸</button></header>
    <div class="harbor-field"><canvas class="harbor-board" tabindex="0" aria-label="港湾建造棋盘，方向键选择格子，回车放置，R 旋转，Delete 拆除"></canvas>
      <div class="harbor-readout"><span class="harbor-status" role="status"></span><span class="harbor-stamps" role="img" hidden></span><button class="harbor-test">试送 <span aria-hidden="true">▶</span></button><a class="harbor-next" hidden>下一关 →</a></div></div>
    <div class="harbor-kit"><div class="harbor-tools"><b>零件盒</b><button data-act="turn">↻ 转向</button><button data-act="remove">拆除</button><button data-act="undo">↶ 撤销</button></div>
      <div class="harbor-palette" aria-label="选择预制件"></div></div></div><aside class="build-settings"><button data-act="reset">恢复本关初始摆法</button><button data-act="clear">收回全部零件</button></aside>`;
  canvas=$('.harbor-board');ctx=canvas.getContext('2d');
  const picker=$('.harbor-picker');
  for(const stop of HARBOR_LEVELS)picker.add(new Option(stop.name,String(stop.id)));
  picker.value=String(level.id);updatePicker();
  picker.onchange=()=>{location.hash='build?level='+picker.value;};
  const next=harborLevel(level.id+1);
  if(next)$('.harbor-next').href='#build?level='+next.id;
  const stamps=$('.harbor-stamps');stamps.hidden=!level.stamps.length;
  level.stamps.forEach((_,i)=>{const badge=document.createElement('i');badge.textContent=i+1;stamps.append(badge);});
  root.dataset.level=level.id;root.dataset.theme=level.theme;
  const tools=kitTypes(level);
  $('.harbor-palette').style.setProperty('--kit-cols',tools.length);
  for(const type of tools){
    const name=PARTS[type];
    const b=document.createElement('button');b.dataset.part=type;b.setAttribute('aria-label',name);
    const icon=document.createElement('canvas');icon.setAttribute('aria-hidden','true');
    const count=document.createElement('small');count.className='harbor-stock';count.hidden=!level.kit;
    b.append(icon,name,count);$('.harbor-palette').append(b);
    b.onclick=e=>{if(e.detail===0)choose(type);};
  }
  $('[data-act="turn"]').onclick=rotate;
  $('[data-act="remove"]').onclick=remove;
  $('[data-act="undo"]').onclick=undo;
  $('[data-act="reset"]').onclick=()=>{
    if(trial)return;change(starter(level),-1,'已恢复初始摆法 · 可撤销');
    if(document.body.classList.contains('screen-settings-open'))document.getElementById('screen-settings-close').click();
  };
  $('[data-act="clear"]').onclick=()=>{
    if(trial||!plan.length)return;
    change([],-1,'零件已收回 · 可撤销');
    if(document.body.classList.contains('screen-settings-open'))document.getElementById('screen-settings-close').click();
  };
  $('.harbor-test').onclick=()=>trial?stopDelivery():testDelivery();
  $('.harbor-home').hidden=!shared;
  $('.harbor-share').onclick=async()=>{
    const params={plan:encodePlan(plan)};
    if(level.id!==1)params.level=level.id;
    const button=$('.harbor-share'),result=await shareChallenge('来走走我搭的'+level.name,challengeURL('build',params),'复制港湾图纸链接');
    if(result==='copied'&&button.isConnected)message('图纸链接已复制');
  };
}
function message(text){$('.harbor-status').textContent=text;}
function stampDisplay(){
  const stamps=$('.harbor-stamps');
  stamps.setAttribute('aria-label','已盖 '+stamped+' / '+level.stamps.length+' 枚邮戳');
  Array.from(stamps.children).forEach((badge,i)=>{badge.classList.toggle('stamped',i<stamped);});
}
function controls(){
  const pieces=root.querySelectorAll('[data-part]');
  for(const b of pieces){
    const chosen=b.dataset.part===tool,r=chosen?rotation:0,icon=b.querySelector('canvas');
    const left=supply(level,plan,b.dataset.part);
    b.setAttribute('aria-pressed',String(chosen));b.disabled=!!trial||left<=0;
    if(level.kit){
      b.querySelector('.harbor-stock').textContent='×'+left;
      b.setAttribute('aria-label',PARTS[b.dataset.part]+'，剩 '+left+' 件');
    }
    if(icon.dataset.rotation!==String(r)){partIcon(icon,b.dataset.part,r);icon.dataset.rotation=r;}
  }
  $('[data-act="turn"]').disabled=!!trial;
  $('[data-act="remove"]').disabled=!!trial||selected<0;
  $('[data-act="undo"]').disabled=!!trial||!history.length;
  $('[data-act="clear"]').disabled=!!trial||!plan.length;
  $('[data-act="reset"]').disabled=!!trial||encodePlan(plan)===encodePlan(level.start);
  $('.harbor-next').hidden=!!trial||shared||!completed.has(level.id)||level===HARBOR_LEVELS.at(-1);
  stampDisplay();
  const button=$('.harbor-test');button.firstChild.textContent=trial?'停下 ':arrived?'再试送 ':'试送 ';
  button.querySelector('span').textContent=trial?'■':'▶';
  root.dataset.phase=trial?'testing':arrived?'delivered':'building';
}
function fit(){
  const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(box.width*dpr);canvas.height=Math.round(box.height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);view=projection(box.width,box.height,level);
  paint();
}
function paint(){
  if(!active||!view)return;
  drawHarbor(ctx,canvas.clientWidth,canvas.clientHeight,view,{plan,selected,ghost,gap,traveler,travelClock:reduce.matches?0:clock*14,focus:keyboard?focusCell:null,stamped,arrived});
}
function resetTrip(){trial=null;arrived=false;traveler=null;gap=null;stamped=0;clock=0;previous=0;cancelAnimationFrame(frame);frame=0;}
function persist(){
  if(shared)return;
  personal.set(level.id,plan);write(planKey(level.id),encodePlan(plan));
}
function change(next,index,label){
  history.push(plan);if(history.length>60)history.shift();plan=next;selected=index;
  if(index>=0){tool=plan[index].type;rotation=plan[index].r;}
  resetTrip();ghost=null;persist();message(label);controls();paint();
}
function choose(type){
  if(trial)return;
  tool=type;rotation=0;selected=-1;ghost=null;
  const hints={bridge:'拱桥跨两格水面',ramp:'石阶高口朝向高台',gate:'潮门落在贝壳底座'};
  message(hints[type]||PARTS[type]+' · 轻点空地放置');controls();paint();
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
    if(!placementError(plan,next,selected,level)){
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
  const p=candidate({x:tile.x,y:tile.y},index);ghost={part:p,error:placementError(plan,p,index,level)};paint();
}
function place(tile,index){
  const p=candidate(tile,index),error=placementError(plan,p,index,level);
  if(error){message(error);ghost=null;paint();return;}
  if(index>=0&&p.x===plan[index].x&&p.y===plan[index].y){select(index);return;}
  const next=index<0?[...plan,p]:plan.map((part,i)=>i===index?p:part);
  const selection=index<0&&supply(level,next,p.type)===0?next.length-1:index;
  change(next,selection,PARTS[p.type]+(index<0?'已放好':'已移位'));cue('harbor-fit');
}
function cellAt(e){
  const b=canvas.getBoundingClientRect();return pickCell(view,e.clientX-b.left,e.clientY-b.top);
}
function anchor(cell){return {x:cell.x-(drag?.offX||0),y:cell.y-(drag?.offY||0)};}
function down(e){
  const button=e.target.closest('[data-part]');
  if(trial||drag||button?.disabled||e.button!==0||!view||(!button&&e.target!==canvas))return;
  e.preventDefault();keyboard=false;
  const tile=cellAt(e);
  if(button){choose(button.dataset.part);button.focus({preventScroll:true});}
  else {
    canvas.focus({preventScroll:true});
    if(!inside(tile.x,tile.y))return;
    focusCell=tile;
    if(fixed(tile.x,tile.y,level)){
      const mark=level.stamps.findIndex(p=>sameCell(p,tile));
      message(mark>=0?'第 '+(mark+1)+' 枚邮戳':sameCell(tile,level.post)?'邮局 · 送货起点':'灯塔 · 收件处');return;
    }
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
    if(inside(t.x,t.y)&&partAt(plan,t.x,t.y)<0&&!fixed(t.x,t.y,level))preview(t,-1);else if(ghost){ghost=null;paint();}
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
  const last=trial.path.length-1,progress=deliveryProgress(trial,clock);
  const pose=courierPose(level,plan,trial,progress);
  if(pose.warping&&!traveler?.warping){cue('cast');message('潮门已接通');}
  traveler=pose;
  const marks=trial.stampSteps.filter(n=>n<=progress).length;
  if(marks>stamped){stamped=marks;stampDisplay();message('第 '+marks+' 枚邮戳已盖');cue('harbor-fit');}
  if(progress>last+.45){
    const reason=trial.reason;
    arrived=trial.arrived;gap=trial.gap;trial=null;
    if(arrived){
      markDelivered();
      message(!shared&&completed.size===HARBOR_LEVELS.length?'七站全部签收！':'签收啦！');
    }else{
      const hints={height:'高低口没对齐',mouth:'把潮门开口转向道路',pair:'另一座潮门还没搭好'};
      message(hints[reason]||(gap?'路断在标记处':'邮路还没接通'));
    }
    cue(arrived?'harbor-delivered':'block');controls();
  }
  paint();if(trial)frame=requestAnimationFrame(step);
}
function testDelivery(){
  if(trial)return;
  cancelDrag();resetTrip();keyboard=false;selected=-1;trial=delivery(plan,level);traveler=courierPose(level,plan,trial,0);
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
  const code=params?.get('plan')??null,number=params?.get('level')??null;
  const recent=harborLevel(read('harbor-last-level'))||harborLevel(lastPersonal)||FIRST_HARBOR;
  const requested=harborLevel(number);
  // Old links contain just a blueprint and always describe the original island.
  level=requested||(code!==null?FIRST_HARBOR:recent);
  const draft=code!==null&&(number===null||requested)?decodePlan(code,level):null;
  shared=draft!==null;active=true;
  if(code!==null&&!shared)level=recent;
  if(!shared){lastPersonal=level.id;write('harbor-last-level',String(level.id));}
  for(const stop of HARBOR_LEVELS)if(read('harbor-delivered-'+stop.id)==='1')completed.add(stop.id);
  plan=draft??decodePlan(read(planKey(level.id)),level)??personal.get(level.id)??starter(level);
  history=[];tool=level.tool;
  if(supply(level,plan,tool)<=0)tool=kitTypes(level).find(t=>supply(level,plan,t)>0)||level.tool;
  rotation=0;selected=-1;keyboard=false;drag=null;ghost=null;resetTrip();
  gap=level===FIRST_HARBOR?delivery(plan,level).gap:null;focusCell=gap||{...level.post};
  mount();message(code!==null&&!shared?'图纸无效，已打开自己的港湾':shared?'朋友的港湾 · 可以试送':level===FIRST_HARBOR&&!gap?'港湾就绪':level.hint);controls();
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
