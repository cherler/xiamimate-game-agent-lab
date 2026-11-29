import {advance, beginSlice, cut, DURATION, meetsSlice, newRound, practiceMelon} from '../src/fruit.mjs';
import {drawFruit, drawHalf, drawStall, drawSwipe, drawCounter, counterTop, juices} from './fruit-art.mjs';
import {localGameStorage} from './storage.mjs';

const root=document.getElementById('fruit');
const sound=name=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:name}));
let round,phase='ready',best=0,active=false,frame=0,previous=0,clock=0;
let canvas,ctx,resize,events,view,pointer,trail=[],halves=[],drops=[],labels=[];
let glasses=[];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function clearGesture(){
  if(pointer && canvas.hasPointerCapture(pointer.id))canvas.releasePointerCapture(pointer.id);
  pointer=null;
}
function mount(){
  root.innerHTML=`<div class="fruit-game">
    <header class="fruit-head"><h1>虾米果摊</h1><div><small>得分</small><b id="fruit-score">0</b></div><div><small>纪录</small><b id="fruit-best">0</b></div><div class="fruit-clock"><small>剩余</small><b id="fruit-time">30s</b></div><button id="fruit-pause" aria-label="暂停" hidden>暂停</button></header>
    <div class="fruit-field"><canvas tabindex="0" aria-label="切水果。按住划过水果，键盘按空格横切。" ></canvas>
      <div class="fruit-mix"><span class="mix-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>一划三色 +5</span></div>
      <div class="fruit-prompt"><strong></strong><span></span><button class="fruit-go"></button></div>
    </div></div><aside class="fruit-settings"></aside>`;
  canvas=root.querySelector('canvas');ctx=canvas.getContext('2d');
  root.querySelector('.fruit-go').onclick=()=>{if(phase==='paused')resume();else start();canvas.focus({preventScroll:true});};
  root.querySelector('#fruit-pause').onclick=pause;
}
function hud(){
  const $=s=>root.querySelector(s);
  $('#fruit-score').textContent=round.score;$('#fruit-best').textContent=best;
  $('#fruit-time').textContent=Math.max(0,Math.ceil(DURATION-round.elapsed))+'s';
  root.dataset.phase=phase;$('#fruit-pause').hidden=phase!=='playing';
  const prompt=$('.fruit-prompt');
  prompt.hidden=phase==='playing';
  if(!prompt.hidden){
    prompt.querySelector('strong').textContent=phase==='ready'?'划开西瓜':phase==='paused'?'已暂停':'收摊啦';
    prompt.querySelector('span').textContent=phase==='done'?round.cuts+' 个水果 · '+round.drinks+' 杯三色汁':'';
    prompt.querySelector('button').textContent=phase==='ready'?'开摊':phase==='paused'?'继续切':'再来一摊';
  }
  const kinds=[...(pointer?.stroke.kinds||[])];
  root.querySelectorAll('.mix-dots i').forEach((dot,i)=>{dot.style.background=juices[kinds[i]]||'';});
}
function start(){
  clearGesture();round=newRound();phase='playing';halves=[];drops=[];labels=[];trail=[];glasses=[];
  advance(round,.001);previous=0;hud();schedule();
}
function pause(){
  if(phase!=='playing')return;
  phase='paused';clearGesture();trail=[];previous=0;hud();paint();
}
function resume(){if(phase!=='paused')return;phase='playing';previous=0;hud();schedule();}
function finish(){
  phase='done';clearGesture();trail=[];
  try{best=Math.max(best,Number(localGameStorage.getItem('fruit-best'))||0);}catch{}
  if(round.score>best){best=round.score;try{localGameStorage.setItem('fruit-best',String(best));}catch{}}
  hud();sound('victory');
}
function fit(){
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const dpr=Math.min(devicePixelRatio||1,2),scale=Math.min(rect.width/400,rect.height/500);
  canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
  view={scale,ox:(rect.width-400*scale)/2,oy:(rect.height-500*scale)/2,w:rect.width,h:rect.height,dpr};
  paint();
}
function at(e){
  const box=canvas.getBoundingClientRect();
  return {x:(e.clientX-box.left-view.ox)/view.scale,y:(e.clientY-box.top-view.oy)/view.scale};
}
function split(fruit,a,b){
  const dir=Math.atan2(b.y-a.y,b.x-a.x),nx=-Math.sin(dir),ny=Math.cos(dir);
  for (const side of [-1,1]){
    halves.push({...fruit,x:fruit.x+nx*side*3,y:fruit.y+ny*side*3,angle:dir,side,
      vx:(fruit.vx||0)*.36+nx*side*90,vy:(fruit.vy||0)*.22-42+ny*side*65,spin:side*1.6,life:.83});
  }
  for(let i=0;i<(reduce.matches?2:9);i++){
    const angle=Math.random()*Math.PI*2,speed=35+Math.random()*100;
    drops.push({x:fruit.x,y:fruit.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-16,life:.42,r:2+Math.random()*3,color:juices[fruit.kind]});
  }
}
function cutInField(a,b){
  const floor=counterTop((view.h-view.oy)/view.scale);
  if(a.y>floor&&b.y>floor)return [];
  if(a.y>floor||b.y>floor){
    const edge={x:a.x+(b.x-a.x)*(floor-a.y)/(b.y-a.y),y:floor};
    if(a.y>floor)a=edge;else b=edge;
  }
  return cut(round,pointer.stroke,a,b);
}
function segment(b){
  if(!pointer)return;
  const a=pointer.last;
  if(!pointer.moved && Math.hypot(b.x-pointer.origin.x,b.y-pointer.origin.y)<5)return;
  if(b.x===a.x&&b.y===a.y)return;
  pointer.moved=true;pointer.last=b;
  if(phase==='ready' && meetsSlice(practiceMelon,a,b)){
    const gesture=pointer;pointer=null;start();pointer=gesture;
    split(practiceMelon,a,b);sound('fruit-slice');
  }else if(phase==='playing'){
    const before=pointer.stroke.bonus;
    const hits=cutInField(a,b);
    if(hits.length){
      hits.forEach(fruit=>split(fruit,a,b));
      const mixed=!before&&pointer.stroke.bonus;
      if(mixed)glasses.push([...pointer.stroke.kinds].slice(0,3));
      labels.push({x:hits.at(-1).x,y:hits.at(-1).y-21,text:mixed?'三色果汁 +5':'+'+hits.length,life:.72,bonus:mixed});
      sound(mixed?'fruit-juice':'fruit-slice');hud();
    }
  }
  trail.push({a,b,life:.14});if(trail.length>64)trail.shift();
  paint();
}
function pointerDown(e){
  if(pointer||!view||!['ready','playing'].includes(phase)||e.button!==0)return;
  e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  const point=at(e);pointer={id:e.pointerId,origin:point,last:point,moved:false,stroke:beginSlice()};hud();
}
function pointerMove(e){
  if(pointer?.id!==e.pointerId)return;
  for(const point of e.getCoalescedEvents?.()||[])segment(at(point));
  segment(at(e));
}
function pointerUp(e){
  if(pointer?.id!==e.pointerId)return;
  pointerMove(e);clearGesture();hud();
}
function key(e){
  if(e.code==='Escape'){if(phase==='playing')pause();return;}
  if(e.code!=='Space'||e.repeat)return;
  e.preventDefault();
  if(phase==='ready'||phase==='done'){start();return;}
  if(phase==='paused'){resume();return;}
  if(pointer)return;
  const a={x:14,y:242},b={x:386,y:242};
  pointer={id:-1,last:a,origin:a,stroke:beginSlice()};segment(b);pointer=null;hud();
}
function paint(){
  if(!active||!view)return;
  const {scale,ox,oy,w,h,dpr}=view,c=ctx;
  c.setTransform(dpr*scale,0,0,dpr*scale,dpr*ox,dpr*oy);
  drawStall(c,-ox/scale,(w-ox)/scale,-oy/scale,(h-oy)/scale);
  if(phase==='ready'){
    drawFruit(c,0,practiceMelon.x,practiceMelon.y,practiceMelon.radius+.8*Math.sin(clock*3),-.28);
    drawSwipe(c,reduce.matches?1.5:clock);
  }else{
    for(const fruit of round.fruit)drawFruit(c,fruit.kind,fruit.x,fruit.y,fruit.radius,fruit.angle);
  }
  for(const half of halves){c.globalAlpha=Math.min(1,half.life*5);drawHalf(c,half);}
  for(const d of drops){c.globalAlpha=Math.min(1,d.life*5);c.fillStyle=d.color;c.beginPath();c.arc(d.x,d.y,d.r,0,Math.PI*2);c.fill();}
  c.globalAlpha=1;
  drawCounter(c,-ox/scale,(w-ox)/scale,(h-oy)/scale,glasses);
  c.lineCap='round';
  for(const stroke of trail){
    c.globalAlpha=stroke.life/.14*.86;c.strokeStyle='#fffdf0';c.lineWidth=1.8+5*stroke.life/.14;
    c.beginPath();c.moveTo(stroke.a.x,stroke.a.y);c.lineTo(stroke.b.x,stroke.b.y);c.stroke();
  }
  for(const l of labels){
    c.globalAlpha=Math.min(1,l.life*5);c.font=(l.bonus?'800 19px':'bold 17px')+' system-ui';c.textAlign='center';c.lineWidth=4;
    const x=Math.max(59,Math.min(341,l.x));c.strokeStyle='#fff4cf';c.strokeText(l.text,x,l.y);c.fillStyle=l.bonus?'#98612a':'#345d47';c.fillText(l.text,x,l.y);
  }
  c.globalAlpha=1;
}
function step(now){
  frame=0;if(!active||document.hidden)return;
  const elapsed=previous?Math.max(0,(now-previous)/1000):0,dt=Math.min(.1,elapsed);previous=now;clock+=dt;
  if(phase==='playing'){
    const seconds=Math.ceil(round.elapsed);
    let remaining=Math.min(elapsed,DURATION-round.elapsed);
    while(remaining>0){const step=Math.min(.1,remaining);advance(round,step);remaining-=step;}
    if(round.finished)finish();else if(seconds!==Math.ceil(round.elapsed))hud();
    for(const p of [...halves,...drops]){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=390*dt;p.life-=dt;if(p.side)p.angle+=p.spin*dt;}
    for(const l of labels){l.y-=28*dt;l.life-=dt;}
    for(const t of trail)t.life-=dt;
    halves=halves.filter(p=>p.life>0);drops=drops.filter(p=>p.life>0);trail=trail.filter(t=>t.life>0);labels=labels.filter(l=>l.life>0);
  }
  paint();schedule();
}
function schedule(){if(active&&!document.hidden&&!frame&&(phase==='playing'||(phase==='ready'&&!reduce.matches)))frame=requestAnimationFrame(step);}
export function openGame(){
  if(active)return;active=true;round??=newRound();
  try{best=Number(localGameStorage.getItem('fruit-best'))||0;}catch{}
  mount();events=new AbortController();const options={signal:events.signal};
  canvas.addEventListener('pointerdown',pointerDown,options);canvas.addEventListener('pointermove',pointerMove,options);
  canvas.addEventListener('pointerup',pointerUp,options);
  const cancel=e=>{if(pointer?.id===e.pointerId){pointer=null;hud();}};
  canvas.addEventListener('pointercancel',cancel,options);canvas.addEventListener('lostpointercapture',cancel,options);
  canvas.addEventListener('keydown',key,options);window.addEventListener('glimmer-screen-pause',pause,options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else{previous=0;schedule();}},options);
  resize=new ResizeObserver(fit);resize.observe(canvas);hud();fit();schedule();
}
export function closeGame(){
  if(!active)return;pause();clearGesture();active=false;cancelAnimationFrame(frame);frame=0;previous=0;
  resize.disconnect();events.abort();view=null;root.replaceChildren();
}
export const musicActive=()=>active&&phase==='playing';
