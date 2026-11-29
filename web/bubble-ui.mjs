import { BUBBLE_LEVELS, LAUNCH, MAX_ANGLE, createBubble, parseBubbleChallenge, shootBubble, traceBubble, nextBubble, bubblesOnBoard } from '../src/bubble.mjs';
import { localGameStorage as storage } from './storage.mjs';
import { challengeURL, shareChallenge } from './share-challenge.mjs';
import { bubbleViewport, flightAt, paintBubble } from './bubble-paint.mjs';
import { BUBBLE_CHAPTERS, bubbleChapterIndex } from '../src/bubble-levels.mjs';

const root=()=>document.getElementById('bubble-root');
const el=id=>root()?.querySelector('#bubble-'+id);
const effect=detail=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail}));
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors=['','珊瑚','翡翠','琥珀','紫晶'];
const symbols=['','✦','◒','☀','≈'];
let active=false,game,challenge,angles=[],aim=0,guide=null,pointer=null,flight=null,burst=null;
let raf=0,last=0,observer,dirty=false,mountedResult=false;

function read(key) { try{return JSON.parse(storage.getItem(key));}catch{return null;} }
function write(key,value) { try{storage.setItem(key,JSON.stringify(value));}catch{} }
const bestKey=()=> 'bubble1-best-'+game.level+'-'+game.seed;
function remember(){
  if(!challenge)write('bubble1-run',{level:game.level,seed:game.seed,angles});
}
function replaySaved(record){
  if(!record||!BUBBLE_LEVELS[record.level-1]||!Array.isArray(record.angles)||
     record.angles.length>BUBBLE_LEVELS[record.level-1].limit||record.angles.some(n=>!Number.isFinite(n)||Math.abs(n)>MAX_ANGLE))return false;
  try{
    game=createBubble(record.level,record.seed);angles=[];
    for(const a of record.angles){if(game.phase!=='play')break;shootBubble(game,a);angles.push(a);}
    return true;
  }catch{return false;}
}
function begin(level,seed){
  game=createBubble(level,seed);angles=[];resetView();remember();
}
function resetView() {
  pointer=null;flight=null;burst=null;aim=0;dirty=true;mountedResult=false;
  guide=game.phase==='play'?traceBubble(game,aim):null;
}
function layout() {
  root().innerHTML=`<div class="bubble-game"><header class="bubble-hud"><div><small id="bubble-chapter"></small><h2 id="bubble-title"></h2></div><div class="bubble-ammo"><small>余球</small><strong id="bubble-left"></strong></div></header>
    <div class="bubble-field"><canvas id="bubble-board" tabindex="0" aria-label="泡泡盘面。左右键瞄准，空格或回车发射"></canvas>
    <div class="bubble-next" aria-label="下一颗"><span>下一颗</span><b id="bubble-next"></b></div>
    <div class="bubble-result" role="region" aria-label="本关结果" hidden><div class="bubble-result-card"><small id="bubble-result-caption"></small><h2 id="bubble-result-title"></h2><p id="bubble-result-score"></p><div class="bubble-result-actions"></div></div></div></div>
    <footer class="bubble-footer"><span id="bubble-status" aria-live="polite"></span><button id="bubble-again" aria-label="本关重试">↻ 重试</button></footer></div>
    <aside class="bubble-settings"><label>关卡 <select id="bubble-picker">${BUBBLE_CHAPTERS.map(ch=>
      `<optgroup label="${ch.name}">${ch.levels.map((l,i)=>`<option value="${ch.first+i}">${ch.first+i} · ${l.name}</option>`).join('')}</optgroup>`).join('')}</select></label><button id="bubble-invite">邀请同题挑战</button></aside>`;
  el('picker').value=String(game.level);
  el('picker').onchange=e=>{challenge=null;begin(Number(e.target.value),0);clearSharedHash();layout();};
  el('again').onclick=()=>{begin(game.level,game.seed);layout();el('board').focus({preventScroll:true});};
  el('invite').onclick=invite;
  bindBoard(el('board'));
  observer?.disconnect();observer=new ResizeObserver(()=>{dirty=true;});observer.observe(el('board'));
  hud();if(game.phase!=='play')showResult();dirty=true;
}
function hud() {
  el('chapter').textContent=(challenge?'同题挑战':BUBBLE_CHAPTERS[bubbleChapterIndex(game.level)].name)+' · 第 '+game.level+' 关';
  el('title').textContent=BUBBLE_LEVELS[game.level-1].name;
  el('left').textContent=game.limit-game.shots;
  const next=el('next'), color=nextBubble(game,1);
  next.textContent=symbols[color];next.dataset.color=String(color);next.title=colors[color];next.setAttribute('aria-label',colors[color]);
  const best=read(bestKey());
  el('status').textContent=challenge?.shots?'好友 '+challenge.shots+' 球 · 你 '+game.shots+' 球':Number.isInteger(best)?'本机最佳 '+best+' 球':'已用 '+game.shots+' 球';
  root().dataset.phase=flight?'flight':game.phase;
}
function clearSharedHash() {
  if(location.hash.startsWith('#bubble?'))history.replaceState(null,'',location.pathname+location.search+'#bubble');
}
async function invite(){
  const settings={level:game.level,seed:game.seed};
  if(game.phase==='won')settings.shots=game.shots;
  const status=await shareChallenge('微光泡泡 · '+BUBBLE_LEVELS[game.level-1].name,challengeURL('bubble',settings));
  if(active&&status==='copied')el('status').textContent='挑战链接已复制';
}
function showResult() {
  if(mountedResult)return;
  mountedResult=true;
  const won=game.phase==='won', best=read(bestKey());
  if(won&&(!Number.isInteger(best)||game.shots<best))write(bestKey(),game.shots);
  hud();
  const result=root().querySelector('.bubble-result');result.hidden=false;
  el('result-caption').textContent=BUBBLE_LEVELS[game.level-1].name;
  el('result-title').textContent=won?'清盘！':'再试一次';
  el('result-score').textContent=won&&challenge?.shots?'你 '+game.shots+' 球 · 好友 '+challenge.shots+' 球':won?'用球 '+game.shots+' 颗': '用球 '+game.shots+' 颗 · 余泡 '+bubblesOnBoard(game).length;
  const actions=result.querySelector('.bubble-result-actions');
  const add=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;actions.append(b);};
  if(won&&game.level<BUBBLE_LEVELS.length)add('下一关',()=>{const next=game.level+1;challenge=null;clearSharedHash();begin(next,0);layout();el('board').focus({preventScroll:true});});
  add('再玩本关',()=>el('again').click());
  if(won)add('挑战好友',invite);
  if(document.activeElement===el('board'))actions.querySelector('button')?.focus({preventScroll:true});
}
function setAim(angle) {
  aim=Math.max(-MAX_ANGLE,Math.min(MAX_ANGLE,angle));guide=traceBubble(game,aim);dirty=true;
}
function launch() {
  if(!active||game.phase!=='play'||flight)return;
  const before=bubblesOnBoard(game),result=shootBubble(game,aim);
  angles.push(aim);remember();flight={before,result,travel:0,leg:1};burst=null;guide=null;dirty=true;
  effect('bubble-fire');hud();
}
function bindBoard(canvas) {
  const point=e=>{
    const r=canvas.getBoundingClientRect(),{unit,left,top}=bubbleViewport(r);
    return{x:(e.clientX-r.left-left)/unit,y:(e.clientY-r.top-top)/unit};
  };
  function direct(p){if(p.y<LAUNCH.y-.12)setAim(Math.atan2(p.x-LAUNCH.x,LAUNCH.y-p.y));}
  function track(e){
    const p=point(e);
    if(pointer?.pad)setAim(pointer.startAim+(p.x-pointer.x)*.22);
    else direct(p);
  }
  canvas.onpointerdown=e=>{
    if(flight||game.phase!=='play'||pointer||(e.pointerType==='mouse'&&e.button!==0))return;
    e.preventDefault();canvas.focus({preventScroll:true});
    const p=point(e);pointer={id:e.pointerId,pad:p.y>=LAUNCH.y-.85,x:p.x,startAim:aim};
    canvas.setPointerCapture(e.pointerId);track(e);
  };
  canvas.onpointermove=e=>{
    if(game.phase!=='play'||flight)return;
    if(pointer?.id===e.pointerId)track(e);
    else if(!pointer&&e.pointerType==='mouse')direct(point(e));
  };
  canvas.onpointerup=e=>{
    if(pointer?.id!==e.pointerId)return;
    const r=canvas.getBoundingClientRect();
    const inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    track(e);pointer=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    if(inside)launch();
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(pointer?.id===e.pointerId)pointer=null;};
  canvas.onkeydown=e=>{
    if(game.phase!=='play'||flight)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setAim(aim+(e.key==='ArrowLeft'?-1:1)*Math.PI/90);}
    if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();launch();}
  };
}
function frame(now) {
  if(!active)return;
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  if(!document.hidden) {
    if(flight){
      flight.travel+=dt*(reduced()?75:25);
      const p=flightAt(flight.result.path,flight.travel);
      if(p.leg>flight.leg){flight.leg=p.leg;effect('bubble-wall');}
      if(p.ended){
        const result=flight.result;flight=null;
        if(result.popped.length){effect('bubble-pop');if(result.dropped.length)effect('bubble-drop');burst={age:0,result};}
        guide=game.phase==='play'?traceBubble(game,aim):null;
        hud();if(game.phase!=='play'&&!burst)showResult();
      }
      dirty=true;
    }
    if(burst){
      burst.age+=dt*(reduced()?3:1);dirty=true;
      if(burst.age>=.75){burst=null;if(game.phase!=='play')showResult();}
    }
    if(dirty){paintBubble(el('board'),game,{angle:aim,guide,flight,burst,pulse:0});dirty=false;}
  }
  raf=requestAnimationFrame(frame);
}
export function openBubble(params=null) {
  closeBubble();active=true;challenge=parseBubbleChallenge(params);
  if(challenge)game=createBubble(challenge.level,challenge.seed);
  if(challenge)angles=[];
  else if(!replaySaved(read('bubble1-run'))){game=createBubble(1,0);angles=[];}
  resetView();layout();last=performance.now();raf=requestAnimationFrame(frame);
}
export function closeBubble() {
  active=false;pointer=null;cancelAnimationFrame(raf);observer?.disconnect();
}
export function bubbleMusicActive(){return active&&game?.phase==='play'&&!document.hidden;}

export {openBubble as openGame, closeBubble as closeGame, bubbleMusicActive as musicActive};
