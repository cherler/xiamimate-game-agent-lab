import {COLS, ROWS, PARTS, starter, inside, fixed, partAt, placementError, delivery, encodePlan, decodePlan, kitTypes, supply, sameCell,harborServices,ferryLanding} from '../src/harbor.mjs';
import {HARBOR_LEVELS,FIRST_HARBOR,harborLevel,firstEdition,teachesConnection,hasRouteTools} from '../src/harbor-levels.mjs';
import {commissions,commissionBoard,mailTrip} from '../src/harbor-commissions.mjs';
import {projection,pickCell,drawHarbor,partIcon,courierPose,deliveryProgress,deliveryLights,SIGN_AT,CELEBRATION_END} from './harbor-art.mjs';
import {localGameStorage} from './storage.mjs';
import {challengeURL,shareChallenge} from './share-challenge.mjs';

const root=document.getElementById('build'), $=selector=>root.querySelector(selector);
const cue=name=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:name}));
const personal=new Map(),completed=new Set(),golds=new Set(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
let level=FIRST_HARBOR,lastPersonal=1,lastOrder=false,plan,shared,history,active=false,tool,rotation,selected,ghost,drag,keyboard,focusCell;
let canvas,ctx,view,resize,events,frame,previous,clock,trial,traveler,gap,receipt,routeReady,stampTime,stamped=0;
let returning=false,previewMark=0,failedTrip=null;
const planKey=(id,order=false,edition=1)=>order?'harbor-order-plan-'+id:id===1?'harbor-plan':'harbor-plan-'+id+(edition===2?'-v2':'');
const stageLink=(id,order=false)=>'#build?level='+id+(order?'&order=gold':'');
function read(key){try{return localGameStorage.getItem(key);}catch{return null;}}
function write(key,value){try{localGameStorage.setItem(key,value);}catch{}}
function markDelivered(){
  if(shared)return;
  const earned=level.order?golds:completed;
  earned.add(level.id);write((level.order?'harbor-order-delivered-':'harbor-delivered-')+level.id,'1');updatePicker();
}
function updatePicker(){
  for(const option of $('.harbor-picker').options){
    const stop=harborLevel(option.dataset.level);
    if(option.dataset.order){
      option.textContent=(golds.has(stop.id)?'◆ ':'◇ ')+stop.id+' · '+commissions[stop.id].name;
    }else option.textContent='第 '+stop.id+' 关 · '+stop.name+(completed.has(stop.id)?' ✓':'');
  }
}
function mount(){
  root.innerHTML=`<div class="harbor-game">
    <header class="harbor-head"><div><h1>阿米搭搭乐</h1><select class="harbor-picker" aria-label="选择邮路关卡"></select></div><a class="harbor-home" href="#build" hidden>我的港湾</a><button class="harbor-share">分享图纸</button></header>
    <div class="harbor-field"><canvas class="harbor-board" tabindex="0" aria-label="港湾建造棋盘，方向键选择格子，回车放置，R 旋转，Delete 拆除"></canvas>
      <div class="harbor-readout"><div class="harbor-notice"><small class="harbor-office" aria-hidden="true"></small><strong class="harbor-order-goal" hidden></strong><span class="harbor-status" role="status"></span></div><span class="harbor-stamps" role="img" hidden></span><button class="harbor-test">试送 <span aria-hidden="true">▶</span></button><a class="harbor-next" hidden>下一关 →</a></div></div>
    <div class="harbor-kit"><div class="harbor-tools"><b>零件盒</b><a class="harbor-order-switch" hidden></a><button data-act="turn">↻ 转向</button><button data-act="remove">拆除</button><button data-act="undo">↶ 撤销</button></div>
      <div class="harbor-palette" aria-label="选择预制件"></div></div></div><aside class="build-settings"><button data-act="reset">恢复本关初始摆法</button><button data-act="clear">收回全部零件</button><button data-act="old-draft" hidden>查看改版前的图纸</button></aside>`;
  canvas=$('.harbor-board');ctx=canvas.getContext('2d');
  $('.harbor-office').textContent=level.name;
  const picker=$('.harbor-picker');
  let group;
  for(const stop of HARBOR_LEVELS){
    const name=stop.chapter||'初航港湾';
    if(group?.label!==name){group=document.createElement('optgroup');group.label=name;picker.append(group);}
    const option=new Option(stop.name,String(stop.id));option.dataset.level=stop.id;group.append(option);
  }
  const orders=document.createElement('optgroup');orders.label='进阶邮单';
  for(const [id,order] of Object.entries(commissions)){
    const option=new Option(order.name,'gold-'+id);option.dataset.level=id;option.dataset.order='gold';orders.append(option);
  }
  picker.append(orders);picker.value=(level.order?'gold-':'')+level.id;updatePicker();
  picker.onchange=()=>{const choice=picker.selectedOptions[0];location.hash=stageLink(choice.dataset.level,choice.dataset.order);};
  const next=level.order?Object.keys(commissions).map(Number).find(id=>id>level.id):harborLevel(level.id+1)?.id;
  if(next){$('.harbor-next').href=stageLink(next,level.order);if(level.order)$('.harbor-next').textContent='下一单 →';}
  if(!shared&&commissions[level.id]){
    const link=$('.harbor-order-switch');link.hidden=false;$('.harbor-tools b').hidden=true;
    link.href=stageLink(level.id,!level.order);link.textContent=level.order?'‹ 普通邮路':golds.has(level.id)?'◆ 进阶邮单':'◇ 进阶邮单';
  }
  const goal=$('.harbor-order-goal');goal.hidden=!level.order;
  if(level.order)goal.title=level.hint;
  const stamps=$('.harbor-stamps');stamps.hidden=!level.stamps.length;
  const canPreview=hasRouteTools(level)&&(level.kit.dial||level.timetable);
  if(canPreview){stamps.classList.add('can-preview');stamps.setAttribute('role','group');}
  level.stamps.forEach((_,i)=>{
    const number=i+1,badge=document.createElement(canPreview?'button':'i');badge.textContent=number;
    if(canPreview){
      const ride=level.via?.[i],ticket=ride==='ferry'?'乘渡船盖章，':ride==='gate'?'经潮门盖章，':'';
      badge.type='button';badge.title=badge.ariaLabel=ticket+'预看第 '+number+' 枚章后的机关';
      badge.onclick=()=>previewStamp(number);
    }
    stamps.append(badge);
  });
  root.dataset.level=level.id;root.dataset.order=level.order?'gold':'normal';
  root.dataset.edition=level.edition||1;
  const tools=kitTypes(level);
  const shortNames={ferry:'帆船',dial:'转台',viaduct:'拱廊'};
  $('.harbor-palette').style.setProperty('--kit-cols',tools.length);
  $('.harbor-palette').classList.toggle('many-parts',tools.length>6);
  for(const type of tools){
    const name=PARTS[type];
    const b=document.createElement('button');b.dataset.part=type;b.setAttribute('aria-label',name);
    const icon=document.createElement('canvas');icon.setAttribute('aria-hidden','true');
    const count=document.createElement('small');count.className='harbor-stock';count.hidden=!level.kit;
    b.append(icon,shortNames[type]||name,count);$('.harbor-palette').append(b);
    b.onclick=e=>{if(e.detail===0&&pickStock(type)>=0){focusCell={...plan[selected]};canvas.focus({preventScroll:true});}};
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
  if(level.edition===2&&!shared){
    const legacy=read(planKey(level.id));
    if(decodePlan(legacy,firstEdition(level))){
      const old=$('[data-act="old-draft"]');old.hidden=false;
      old.onclick=()=>{
        if(document.body.classList.contains('screen-settings-open'))document.getElementById('screen-settings-close').click();
        location.hash=stageLink(level.id)+'&plan='+legacy;
      };
    }
  }
  $('.harbor-home').hidden=!shared;
  $('.harbor-share').onclick=async()=>{
    const params={plan:encodePlan(plan)};
    if(level.id!==1)params.level=level.id;
    if(level.edition)params.v=level.edition;
    if(level.order)params.order='gold';
    const button=$('.harbor-share'),result=await shareChallenge('来走走我搭的'+(level.order?.name||level.name),challengeURL('build',params),'复制港湾图纸链接');
    if(result==='copied'&&button.isConnected)message('图纸链接已复制');
  };
}
function message(text){
  $('.harbor-status').textContent=text;
  if(receipt&&text!==receipt.label)$('.harbor-notice').classList.remove('signed');
}
function stampDisplay(){
  const stamps=$('.harbor-stamps');
  stamps.setAttribute('aria-label','已盖 '+stamped+' / '+level.stamps.length+' 枚邮戳');
  Array.from(stamps.children).forEach((badge,i)=>{
    badge.classList.toggle('stamped',i<stamped);
    if(badge.tagName==='BUTTON'){
      badge.disabled=!!trial||!!receipt;
      badge.setAttribute('aria-pressed',String(previewMark===i+1));
    }
  });
  root.dataset.preview=String(previewMark);
}
function serviceChange(mark){
  const schedule=level.timetable;
  const changes=[];
  if(schedule?.ferryUntil===mark)changes.push('渡船收帆');
  if(schedule?.ferryFrom===mark)changes.push('渡船开航');
  if(schedule?.gateFrom===mark)changes.push('潮门开启');
  if(level.kit?.dial&&!changes.length)changes.push('转台换向');
  return changes.join(' · ');
}
function previewStamp(mark){
  if(trial||receipt)return;
  const next=previewMark===mark?0:mark;
  resetTrip();previewMark=next;
  const change=serviceChange(mark);
  message(next?'第 '+mark+' 枚章后'+(change?' · '+change:''):level.hint);
  controls();paint();
}
function controls(){
  const order=level.order;
  root.dataset.service=order?.returnMail?(returning?'night':'day'):'normal';
  root.dataset.theme=returning?'night':level.theme;
  if(order){
    const goal=$('.harbor-order-goal');
    let caption=level.hint;
    if(order.limit)caption='已用积木 '+plan.length+' / '+order.limit;
    if(returning)caption='☾ 潮门返航 · 回邮局';
    goal.textContent=caption;
    goal.classList.toggle('over-budget',!!order.limit&&plan.length>order.limit);
  }
  const pieces=root.querySelectorAll('[data-part]');
  for(const b of pieces){
    const left=supply(level,plan,b.dataset.part);
    const chosen=selected<0&&!trial&&left>0&&b.dataset.part===tool,icon=b.querySelector('canvas');
    const r=((chosen?rotation:0)+(b.dataset.part==='dial'?previewMark:0))%4;
    const onBoard=hasRouteTools(level)&&left===0&&level.kit[b.dataset.part]>0;
    b.setAttribute('aria-pressed',String(chosen));b.disabled=!!trial||left<=0&&!onBoard;
    if(level.kit){
      b.querySelector('.harbor-stock').textContent=onBoard?'移':'×'+left;
      b.setAttribute('aria-label',PARTS[b.dataset.part]+(onBoard?'，选取岛上的积木':'，剩 '+left+' 件'));
    }
    if(icon.dataset.rotation!==String(r)){partIcon(icon,b.dataset.part,r);icon.dataset.rotation=r;}
  }
  $('[data-act="turn"]').disabled=!!trial;
  $('[data-act="remove"]').disabled=!!trial||selected<0;
  $('[data-act="undo"]').disabled=!!trial||!history.length;
  $('[data-act="clear"]').disabled=!!trial||!plan.length;
  $('[data-act="reset"]').disabled=!!trial||encodePlan(plan)===encodePlan(level.start);
  const next=$('.harbor-next');next.hidden=!!trial||shared||!(order?golds:completed).has(level.id)||!next.hasAttribute('href');
  stampDisplay();
  const button=$('.harbor-test');button.firstChild.textContent=trial?'停下 ':receipt?'再试送 ':'试送 ';
  button.querySelector('span').textContent=trial?'■':'▶';
  root.dataset.phase=trial?'testing':receipt?'delivered':'building';
  button.classList.toggle('route-ready',routeReady&&!trial&&!receipt);
  $('.harbor-notice').classList.toggle('signed',!!receipt&&receipt.age>=SIGN_AT&&$('.harbor-status').textContent===receipt.label);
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
  const stateMarks=previewMark||stamped;
  const turns=trial&&stamped&&!reduce.matches?stamped-1+Math.min(1,(clock-stampTime)/.38):stateMarks;
  const choosing=selected<0&&supply(level,plan,tool)>0;
  const moving=(hasRouteTools(level)||level.order?.dialSeats)&&selected>=0;
  const showSites=!trial&&!receipt&&(choosing||moving)?tool:null;
  drawHarbor(ctx,canvas.clientWidth,canvas.clientHeight,view,{plan,selected,ghost,gap,traveler,travelClock:reduce.matches?0:clock*14,focus:keyboard?focusCell:null,stamped,turns,receipt,quiet:reduce.matches,showSites,service:root.dataset.service,services:harborServices(level,stateMarks),previewMark,failedTrip});
}
function resetTrip(){trial=null;receipt=null;traveler=null;gap=null;failedTrip=null;stamped=0;returning=false;previewMark=0;clock=0;previous=0;cancelAnimationFrame(frame);frame=0;}
function persist(){
  if(shared)return;
  const key=planKey(level.id,level.order,level.edition);personal.set(key,plan);write(key,encodePlan(plan));
}
function finishEdit(label,fit){
  const connected=teachesConnection(level)&&delivery(plan,level).arrived,justConnected=connected&&!routeReady;
  routeReady=connected;
  const viewing=previewMark;resetTrip();previewMark=viewing;ghost=null;persist();message(justConnected?'邮路接通！':label);controls();paint();
  if(justConnected||fit)cue(justConnected?'harbor-ready':'harbor-fit');
}
function change(next,index,label,fit=false){
  history.push(plan);if(history.length>60)history.shift();plan=next;selected=index;
  if(index>=0){tool=plan[index].type;rotation=plan[index].r;}
  finishEdit(label,fit);
}
function choose(type){
  if(trial)return;
  tool=type;rotation=0;selected=-1;ghost=null;
  const hints={bridge:'拱桥跨两格水面',ramp:'石阶高口朝向高台',gate:'潮门落在贝壳底座',
    ferry:'船头对准隔水的系船桩',dial:'每盖一枚章，转台顺时针转 90°',viaduct:'横竖两条路，只有一条在上层'};
  message(hints[type]||PARTS[type]+' · 轻点空地放置');controls();paint();
}
function pickStock(type){
  if(hasRouteTools(level)&&supply(level,plan,type)===0){
    // Once a crate is empty, it becomes a handle for moving its installed pieces.
    const first=plan.findIndex(p=>p.type===type);
    const next=selected>=0&&plan[selected].type===type?plan.findIndex((p,i)=>i>selected&&p.type===type):first;
    const index=next>=0?next:first;
    if(index>=0){select(index);return index;}
  }
  choose(type);return -1;
}
// Both portrait and landscape projections keep the same diagonal quadrants.
const headings=['↘ 右下','↙ 左下','↖ 左上','↗ 右上'];
function ferryHeading(boat){
  const far=ferryLanding(level,boat);
  const service=harborServices(level,previewMark||stamped);
  return '船头 '+headings[boat.r]+' · '+(!far?'未对准渡口':service.ferries?'已对准对岸':'开航后可渡');
}
function select(index){
  selected=index;tool=plan[index].type;rotation=plan[index].r;ghost=null;
  message(tool==='ferry'?ferryHeading(plan[index]):PARTS[tool]+' · 拖动可移位');controls();paint();
}
function rotate(){
  if(trial)return;
  if(selected<0){
    rotation=(rotation+1)%4;
    if(ghost)preview(ghost.part,-1);
    message(tool==='ferry'?'船头 '+headings[rotation]:PARTS[tool]+'已转向');controls();paint();return;
  }
  const original=plan[selected];
  for(let step=1;step<4;step++){
    const next={...original,r:(original.r+step)%4};
    if(!placementError(plan,next,selected,level)){
      change(plan.map((p,i)=>i===selected?next:p),selected,next.type==='ferry'?ferryHeading(next):'已转向',true);return;
    }
  }
  message('这里没有转向空间');
}
function remove(){
  if(trial||selected<0)return;
  change(plan.filter((_,i)=>i!==selected),-1,'已收回零件',true);
}
function undo(){
  if(trial||!history.length)return;
  plan=history.pop();selected=-1;finishEdit('已撤销',false);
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
  change(next,selection,PARTS[p.type]+(index<0?'已放好':'已移位'),true);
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
  let stockIndex=-1;
  if(button){stockIndex=pickStock(button.dataset.part);(stockIndex>=0?canvas:button).focus({preventScroll:true});}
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
  const source=button?stockIndex:(touched>=0?touched:selected);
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
  if(receipt){
    receipt.age=CELEBRATION_END;cancelAnimationFrame(frame);frame=0;controls();paint();return;
  }
  if(!trial)return;
  resetTrip();message('已回到邮局');controls();paint();
}
function advanceTrial(){
  const last=trial.path.length-1,progress=deliveryProgress(trial,clock);
  const pose=courierPose(level,plan,trial,progress);
  if(!returning&&trial.turnaround!==undefined&&progress>=trial.turnaround){
    returning=true;message('收到回信 · 渡船已收班');cue('harbor-tide');controls();
  }
  if(pose.warping&&!traveler?.warping){cue('cast');message('潮门已接通');}
  if(pose.emerging&&!traveler?.emerging){cue('harbor-tide');message('穿过潮门！');}
  if(pose.sailing&&!traveler?.sailing){cue('harbor-ferry');message('开船啦！');}
  traveler=pose;
  const marks=trial.stampSteps.filter(n=>n<=progress).length;
  if(marks>stamped){
    stamped=marks;stampTime=clock;stampDisplay();
    const change=hasRouteTools(level)&&serviceChange(marks);
    message('第 '+marks+' 枚邮戳已盖'+(change?' · '+change:''));cue(level.kit?.dial?'harbor-clock':'harbor-fit');
  }
  if(progress>last+.45){
    const trip=trial;
    gap=trip.gap;trial=null;
    if(trip.arrived){
      const first=!shared&&!level.order&&!completed.has(level.id);
      const grand=first&&completed.size===HARBOR_LEVELS.length-1;
      const chapterComplete=first&&HARBOR_LEVELS.every(s=>s.chapter!==level.chapter||s===level||completed.has(s.id));
      const label=level.order?'金邮戳！':grand?'全港签收！':chapterComplete?'全章通邮！':'签收啦！';
      receipt={lights:deliveryLights(level,plan,trip),age:reduce.matches?CELEBRATION_END:0,grand:chapterComplete,label};
      markDelivered();
      message(label);cue(reduce.matches?'harbor-signed':'harbor-delivered');
    }else{
      if(hasRouteTools(level))failedTrip=trip;
      const hints={height:'高低口没对齐',mouth:'把潮门开口转向道路',pair:'另一座潮门还没搭好',ferry:'船头朝向对岸系船桩',
        ferryEnded:'渡船已收帆',ferryWaiting:'渡船还没开航',gateWaiting:'潮门还未开启',missingStamp:'灯塔还缺第 '+(stamped+1)+' 枚邮戳',
        dial:'看看盖章前后的转台开口',needFerryLeg:'这一程需要乘渡船',needGateLeg:'这一程需要穿潮门',
        missedDial:'两次盖章前都要经过转台',missedFerry:'去程需要乘渡船',missedGate:'回信要经过潮门'};
      const problem=hints[trip.reason]||(gap?'路断在标记处':'邮路还没接通');
      message(trip.reason==='budget'?'信已送达 · 再省 '+trip.over+' 件':returning?'回信受阻 · '+problem:problem);cue('block');
    }
    controls();
  }
}
function step(now){
  frame=0;if(!active||document.hidden)return;
  const dt=previous?Math.min(.20,(now-previous)/1000):0;previous=now;
  if(trial){clock+=dt;advanceTrial();}
  else if(receipt&&receipt.age<CELEBRATION_END){
    const before=receipt.age;
    receipt.age=Math.min(CELEBRATION_END,before+dt);
    if(before<SIGN_AT&&receipt.age>=SIGN_AT){controls();cue('harbor-signed');}
  }
  paint();if(trial||(receipt&&receipt.age<CELEBRATION_END))frame=requestAnimationFrame(step);
}
function testDelivery(){
  if(trial)return;
  cancelDrag();resetTrip();keyboard=false;selected=-1;trial=mailTrip(plan,level);traveler=courierPose(level,plan,trial,0);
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
  const code=params?.get('plan')??null,number=params?.get('level')??null,order=params?.get('order')??null;
  const edition=params?.get('v')??null;
  const recent=harborLevel(read('harbor-last-level'))||harborLevel(lastPersonal)||FIRST_HARBOR;
  const recentOrder=(read('harbor-last-order')??(lastOrder?'gold':'normal'))==='gold';
  const recentBoard=recentOrder?(commissionBoard(recent)||recent):recent;
  const requested=harborLevel(number);
  // Old links contain just a blueprint and always describe the original island.
  level=requested||(code!==null?FIRST_HARBOR:recentBoard);
  if(code!==null&&requested&&!order&&(edition===null||edition==='1'))level=firstEdition(requested);
  if(requested&&order==='gold')level=commissionBoard(requested)||requested;
  const validOrder=order===null||order==='gold'&&requested&&level.order;
  const validEdition=edition===null||edition===String(level.edition||1);
  const draft=code!==null&&(number===null||requested)&&validOrder&&validEdition?decodePlan(code,level):null;
  shared=draft!==null;active=true;
  if(code!==null&&!shared)level=recentBoard;
  if(!shared){
    lastPersonal=level.id;lastOrder=!!level.order;write('harbor-last-level',String(level.id));write('harbor-last-order',lastOrder?'gold':'normal');
  }
  for(const stop of HARBOR_LEVELS)if(read('harbor-delivered-'+stop.id)==='1')completed.add(stop.id);
  for(const id of Object.keys(commissions))if(read('harbor-order-delivered-'+id)==='1')golds.add(Number(id));
  const draftKey=planKey(level.id,level.order,level.edition),regularKey=planKey(level.id,false,level.edition);
  const previousPlan=decodePlan(read(draftKey),level)??personal.get(draftKey);
  const inherited=level.order&&!previousPlan?(decodePlan(read(regularKey),level)??personal.get(regularKey)):null;
  // Resume a legal unfinished drawing only when its post, stamps and destination still match.
  // Old completed drawings remain viewable from settings; a replay starts with the new puzzle.
  let carried=null;
  if(level.edition===2&&!shared&&!previousPlan&&!completed.has(level.id)){
    const old=firstEdition(level);
    const sameStops=sameCell(level.post,old.post)&&sameCell(level.pier,old.pier)&&
      level.stamps.length===old.stamps.length&&level.stamps.every((s,i)=>sameCell(s,old.stamps[i]));
    if(sameStops)carried=decodePlan(read(planKey(level.id)),level);
  }
  plan=draft??previousPlan??inherited??carried??starter(level);
  if(carried)persist();
  if(level.order&&!shared&&!previousPlan)persist();
  history=[];tool=level.tool;
  if(supply(level,plan,tool)<=0)tool=kitTypes(level).find(t=>supply(level,plan,t)>0)||level.tool;
  rotation=0;selected=-1;keyboard=false;drag=null;ghost=null;resetTrip();
  const initialRoute=teachesConnection(level)?delivery(plan,level):null;
  routeReady=!!initialRoute?.arrived;gap=level===FIRST_HARBOR?initialRoute.gap:null;focusCell=gap||{...level.post};
  const archived=shared&&requested?.edition===2&&level.edition!==2;
  mount();message(code!==null&&!shared?'图纸无效，已打开自己的港湾':archived?'改版前的图纸 · 可以试送':shared?'朋友的港湾 · 可以试送':level.order?'':level===FIRST_HARBOR&&!gap?'港湾就绪':level.hint);controls();
  events=new AbortController();const opts={signal:events.signal};
  root.addEventListener('pointerdown',down,opts);root.addEventListener('pointermove',move,opts);root.addEventListener('pointerup',up,opts);
  const cancel=e=>{if(drag?.id===e.pointerId)cancelDrag();};
  root.addEventListener('pointercancel',cancel,opts);root.addEventListener('lostpointercapture',cancel,opts);
  canvas.addEventListener('pointerleave',()=>{if(!drag){ghost=null;paint();}},opts);
  canvas.addEventListener('keydown',key,opts);window.addEventListener('glimmer-screen-pause',stopDelivery,opts);
  reduce.addEventListener('change',()=>{if(receipt&&reduce.matches)stopDelivery();else paint();},opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelDrag();stopDelivery();}},opts);
  resize=new ResizeObserver(fit);resize.observe(canvas);fit();
}
export function closeGame(){
  if(!active)return;
  cancelDrag();resetTrip();active=false;resize.disconnect();events.abort();view=null;root.replaceChildren();
}
export const musicActive=()=>active;
