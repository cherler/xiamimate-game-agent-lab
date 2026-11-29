import {TRACKS,SEGMENT,DRIFT_READY,createKart,stepKart,kartRank,kartInput,KART_DT,sealKart,replayKart} from '../src/kart.mjs';
import {drawKart,kartRenderState,driftFeedback} from './kart-view.mjs';
import {sampleDrive,readKartBest,ghostPosition,ghostTimeAt} from './kart-ghost.mjs';
import {localGameStorage as storage} from './storage.mjs';
const root=()=>document.getElementById('kart');
let active=false,state=null,running=false,raf=0,last=0,balance=0,keys=new Set(),options={track:'harbor',difficulty:'standard'},inputs=[],recordOptions=null,watch=null,watchCursor=0,watchInput={},noticeUntil=0,notice='',saved=false;
const pointers=new Map();
let previous=null, friend=null, soloSnapshot=null;
let autoGas=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
try{const saved=storage.getItem('kart-auto-gas');if(saved!==null)autoGas=saved==='true';}catch{}
const held=key=>keys.has(key)||[...pointers.values()].includes(key);
const time=v=>v===null?'未完赛':`${Math.floor(v/60)}:${(v%60).toFixed(2).padStart(5,'0')}`;
const emit=kind=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:kind}));
function fit(){const canvas=root()?.querySelector('canvas');if(!canvas)return;const r=canvas.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);paint();}
const observer=new ResizeObserver(fit);
let trace=[],bestRun=null,newBest=false;
function bestKey(){return (state.version===1?'kart-best-':state.version===2?'kart2-best-':'kart3-best-')+options.track+'-'+options.difficulty;}
function saveBest(){
 if(saved||watch||friend)return;
 saved=true;
 if(state.finishTime===null)return;
 const key=bestKey(),previousBest=readKartBest(storage,key);
 if(previousBest&&previousBest.time<=state.finishTime)return;
 const record={time:state.finishTime,trace};
 try{
  storage.setItem(key,JSON.stringify(record));newBest=true;
  const label=root().querySelector('#kart-best');if(label)label.textContent='本地最佳 '+time(record.time);
 }catch{}
}
function reset(start=false){replayReturn=null;state=createKart({...options,seed:crypto.getRandomValues(new Uint32Array(1))[0]});previous=state;recordOptions={...options,seed:state.seed};inputs=[];watch=null;watchCursor=0;watchInput={};balance=0;keys.clear();pointers.clear();running=start;saved=false;notice='';trace=[];newBest=false;bestRun=readKartBest(storage,bestKey());render();}
let replayReturn=null;
function captureSolo(){return {state,previous,options:{...options},recordOptions,inputs,watch,watchCursor,watchInput,saved,trace,bestRun,newBest};}
function restoreSolo(savedMatch){({state,previous,options,recordOptions,inputs,watch,watchCursor,watchInput,saved,trace,bestRun,newBest}=savedMatch);}
export function openKart(){active=true;document.body.classList.add('motion-mode');window.scrollTo(0,0);if(!state)reset();else render();last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);}
export function closeKart(){active=false;running=false;previous=state;balance=0;keys.clear();pointers.clear();cancelAnimationFrame(raf);observer.disconnect();document.body.classList.remove('motion-mode');if(watch&&replayReturn){restoreSolo(replayReturn);replayReturn=null;}}
export function watchKart(record){replayKart(record);closeKart();replayReturn=captureSolo();state=createKart({...record.options,version:Number(record.format.slice(5))});previous=state;options={track:state.track,difficulty:state.difficulty};recordOptions=record.options;inputs=[];watch=record;watchCursor=0;watchInput=kartInput();balance=0;saved=true;running=record.end.tick>0;openKart();}
function render(){if(!active)return;observer.disconnect();const b=readKartBest(storage,bestKey());root().innerHTML=`<div class="motion-top"><div><h1>微光漂移</h1><span>两圈冲线</span></div><div><button class="quiet" id="kart-pause">${running?'暂停':'继续'}</button><button class="quiet" id="kart-reset">重新发车</button></div></div><div class="kart-cabinet" data-track="${options.track}"><canvas id="kart-canvas" aria-label="赛车赛道" tabindex="0"></canvas><div class="kart-hud"><div><b id="kart-rank">1</b><span>/ 4 名</span></div><div><b id="kart-lap">1 / 2</b><span>圈</span></div><div><b id="kart-time">0:00.00</b></div></div><div class="kart-speed"><b id="kart-speed">0</b><span>km/h</span></div><div class="kart-fuel" id="kart-drift-feedback" data-stage="idle"><span id="kart-fuel-label">漂移集气</span><i class="kart-drift-meter" role="progressbar" aria-label="漂移小喷集气" aria-valuemin="0" aria-valuemax="100"><i id="kart-meter"></i><em></em></i><strong id="kart-nitro">氮气 0 / 2</strong><i class="kart-nitro-meter" role="progressbar" aria-label="下一瓶氮气" aria-valuemin="0" aria-valuemax="100"><i id="kart-nitro-fill"></i></i></div><div id="kart-pop" class="kart-pop" role="status"></div><div id="kart-overlay" class="motion-overlay"></div></div><div class="kart-controls ${autoGas?'auto-gas':''}"><div class="drive-pair"><button data-drive="left" aria-label="向左转">◀</button><button data-drive="right" aria-label="向右转">▶</button></div><button data-drive="brake">刹车 <kbd>↓</kbd></button><button data-drive="gas" class="accelerator">油门 <kbd>↑</kbd></button><button data-drive="drift" class="drift-key">漂移 <kbd>Shift</kbd></button><button data-drive="boost" class="boost-key">氮气 <kbd>空格</kbd></button></div><div class="motion-options"><label>赛道<select id="kart-track">${Object.values(TRACKS).map(t=>`<option value="${t.id}" ${options.track===t.id?'selected':''}>${t.name} · ${t.description}</option>`).join('')}</select></label><label>对手<select id="kart-difficulty"><option value="practice" ${options.difficulty==='practice'?'selected':''}>练习车手</option><option value="standard" ${options.difficulty==='standard'?'selected':''}>标准车手</option><option value="expert" ${options.difficulty==='expert'?'selected':''}>挑战车手</option></select></label><label class="kart-auto-label"><input id="kart-auto" type="checkbox" ${autoGas?'checked':''}>自动油门</label><span id="kart-best">${b?'本地最佳 '+time(b.time):'转向 + 漂移，松开漂移触发小喷'}</span><button class="quiet" id="kart-export" ${state.tick?'':'disabled'}>导出回放</button></div>`;
 root().querySelector('#kart-reset').onclick=()=>friend?friend.rematch():reset();root().querySelector('#kart-pause').onclick=toggle;
 for(const id of ['track','difficulty'])root().querySelector('#kart-'+id).onchange=e=>{options[id]=e.target.value;reset();};
 root().querySelector('#kart-export').onclick=()=>{const record=watch||sealKart(recordOptions,inputs,state),a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));a.href=url;a.download='glimmer-kart-'+state.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 root().querySelector('#kart-auto').onchange=e=>{autoGas=e.target.checked;root().querySelector('.kart-controls').classList.toggle('auto-gas',autoGas);try{storage.setItem('kart-auto-gas',String(autoGas));}catch{}paint();};
 root().querySelectorAll('[data-drive]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();if(!running||watch)return;b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.drive);b.classList.add('held');};b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{pointers.delete(e.pointerId);b.classList.toggle('held',held(b.dataset.drive));};b.onclick=e=>{if(e.detail===0&&b.dataset.drive==='boost')keys.add('boost');};});
 root().querySelector('#kart-difficulty').closest('label').hidden=!!friend;
 observer.observe(root().querySelector('canvas'));paint();
}
function toggle(){if(friend){friend.pause();return;}if(state.phase==='finished')return;running=!running;previous=state;keys.clear();pointers.clear();balance=0;last=performance.now();paint();}
function controls(){return kartInput({steer:Number(held('right'))-Number(held('left')),gas:(autoGas||held('gas'))&&!held('brake'),brake:held('brake'),drift:held('drift'),boost:held('boost')});}
function frame(now){if(!active)return;const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;if(running&&!document.hidden){balance+=dt;while(balance>=KART_DT&&running){
 let input=controls();if(watch){if(watch.inputs[watchCursor]?.tick===state.tick)watchInput=watch.inputs[watchCursor++].input;input=watchInput;}else if(JSON.stringify(inputs.at(-1)?.input)!==JSON.stringify(input))inputs.push({tick:state.tick,input});
 previous=state;state=stepKart(state,input);balance-=KART_DT;
 const car=state.cars[0];
 if(!watch&&!friend){
  sampleDrive(trace,state);
  if(bestRun?.trace){
   const track=TRACKS[state.track],from=previous.cars[0].z;
   const segment=Math.floor(car.z/SEGMENT);
   if(segment!==Math.floor(from/SEGMENT)&&segment>0){
    const here=track.segments[segment%track.segments.length],before=track.segments[(segment-1)%track.segments.length];
    if(!here.curve&&before.curve){
     const reference=ghostTimeAt(bestRun.trace,segment*SEGMENT);
     if(reference!==null){
      const crossed=previous.time+KART_DT*(segment*SEGMENT-from)/(car.z-from),delta=crossed-reference;
      notice='个人最佳 · '+(delta<=0?'快 ':'慢 ')+Math.abs(delta).toFixed(2)+' 秒';noticeUntil=now+1450;
     }
    }
   }
  }
 }
 if(car.drifting&&car.drift>=DRIFT_READY&&previous.cars[0].drift<DRIFT_READY)emit('kart-charged');
 for(const e of state.events){notice={go:'出发！',boost:'氮气加速',drift:'漂移小喷',wall:'擦墙',contact:'碰撞',finish:'冲线！'}[e];noticeUntil=now+1100;const cue={go:'kart-start',drift:'kart-release',boost:'kart-nitro',finish:'victory'}[e];if(cue)emit(cue);}
 if(state.phase==='finished'||watch&&state.tick>=watch.end.tick){running=false;keys.clear();pointers.clear();saveBest();}
 }}paint(now);raf=requestAnimationFrame(frame);}
function coursePicker(){
 return '<div class="kart-course-picker" role="group" aria-label="选择赛道">'+Object.values(TRACKS).map(track=>
  '<button type="button" data-course="'+track.id+'" aria-pressed="'+(options.track===track.id)+'">'+track.name+'</button>'
 ).join('')+'</div>';
}
function paint(now=performance.now()){if(!active||!state)return;const $=id=>root().querySelector('#kart-'+id),canvas=$('canvas');if(!canvas)return;const drawing={...kartRenderState(previous,state,running?balance/KART_DT:1)};if(friend?.visualOpponent()){const rival=friend.visualOpponent();drawing.cars=[drawing.cars[0],{...drawing.cars[0],id:1,name:'好友',z:rival.distance,x:rival.x||0}];}const ghost=!watch&&!friend&&state.phase==='racing'?ghostPosition(bestRun?.trace,drawing.time):null;const drift=driftFeedback(state,previous);drawKart(canvas,drawing,{ghost,drift,idle:state.tick===0,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});const c=state.cars[0],track=TRACKS[state.track];
 $('rank').textContent=state.rank??kartRank(state);$('lap').textContent=Math.min(track.laps,Math.max(1,Math.floor(c.z/track.length)+1))+' / '+track.laps;$('time').textContent=time(state.time);$('speed').textContent=Math.round(c.speed);$('meter').style.width=drift.progress*100+'%';$('meter').parentElement.setAttribute('aria-valuenow',Math.round(drift.progress*100));$('drift-feedback').dataset.stage=drift.stage;$('fuel-label').textContent=drift.label;root().querySelector('[data-drive=drift]').classList.toggle('release-ready',drift.stage==='ready');$('nitro').textContent='氮气 '+c.nitro+' / 2';const charge=Math.min(1,c.nitro>=2?1:c.meter);$('nitro-fill').style.width=charge*100+'%';$('nitro-fill').parentElement.setAttribute('aria-valuenow',Math.round(charge*100));$('auto').disabled=!!watch;$('pause').textContent=running?'暂停':'继续';$('pause').disabled=state.phase==='finished'||state.tick===0||!!watch&&state.tick>=watch.end.tick;$('export').disabled=state.tick===0||!!friend;$('reset').disabled=!!friend;
 $('pop').textContent=now<noticeUntil?notice:'';root().querySelectorAll('select').forEach(n=>n.disabled=running||!!watch||!!friend);root().querySelector('[data-drive="boost"]').classList.toggle('charged',c.nitro>0);
 const overlay=$('overlay');let content='';
 if(state.phase==='finished')content=`<b>${state.finishTime===null?'本次未完赛':'第 '+state.rank+' 名'}</b><span>${state.finishTime===null?'180 秒计时结束':time(state.finishTime)}${newBest&&!watch&&!friend?' · 个人最佳':''} · 漂移 ${c.drifts} 次 · 碰撞 ${c.collisions} 次</span><div class="kart-results">${[...state.cars].sort((a,b)=>(a.finishTime??Infinity)-(b.finishTime??Infinity)||b.z-a.z).map((r,i)=>`<span>${i+1} ${r.name}<strong>${r.finishTime===null?(r.id?'赛道中':'未完赛'):time(r.finishTime)}</strong></span>`).join('')}</div><button id="kart-go" class="primary">再跑一场</button>`;
 else if(watch&&state.tick>=watch.end.tick)content='<b>回放结束</b><button id="kart-replay-again" class="primary">再看一次</button>';
 else if(!running)content=state.tick===0?`<b>${track.name}</b>${coursePicker()}<span class="motion-key-demo"><kbd>←</kbd><kbd>→</kbd>转向 ${autoGas?'自动油门':'<kbd>↑</kbd>油门'}</span><span class="kart-drift-demo"><kbd>Shift</kbd> 漂移 → 松开小喷</span><button id="kart-go" class="primary">发车</button>`:`<b>${watch?'回放暂停':'已暂停'}</b><button id="kart-go" class="primary">继续${watch?'回放':'驾驶'}</button>`;
 else if(state.countdown>0)content=`<b class="motion-count">${Math.ceil(state.countdown)}</b><span>${autoGas?'':'↑ 油门'}</span>`;
 else if(watch)content='';
 if(friend)content=friend.overlay(content);
  if(friend){$('rank').textContent=friend.opponent()?(c.z>=friend.opponent().distance?'1':'2'):'—';$('rank').nextElementSibling.textContent='/ 2 名';friend.decorate(root());}
  overlay.hidden=!content;overlay.classList.toggle('counting',running&&state.countdown>0);if(overlay.dataset.content!==content){overlay.innerHTML=content;overlay.dataset.content=content;
 for(const course of overlay.querySelectorAll('[data-course]'))course.onclick=()=>{if(watch||friend)return;options.track=course.dataset.course;reset();root().querySelector('[data-course="'+options.track+'"]')?.focus();};
 const go=$('go');if(go)go.onclick=()=>{if(friend){friend.ready();return;}if(state.phase==='finished'||state.tick===0)reset(true);else toggle();};const again=$('replay-again');if(again)again.onclick=()=>{state=createKart({...watch.options,version:Number(watch.format.slice(5))});previous=state;watchCursor=0;watchInput=kartInput();balance=0;running=true;last=performance.now();paint();};}
}
const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ShiftLeft:'drift',ShiftRight:'drift',Space:'boost'};
window.addEventListener('keydown',e=>{if(!active||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('select,input,textarea'))return;if(e.code==='Escape'){if(!e.repeat){e.preventDefault();toggle();}return;}if(!running||watch)return;const key=keyMap[e.code];if(key){e.preventDefault();keys.add(key);}});
window.addEventListener('keyup',e=>{if(keyMap[e.code])keys.delete(keyMap[e.code]);});
function background(){if(active&&friend){friend.pause();return;}keys.clear();pointers.clear();if(active&&running){running=false;previous=state;balance=0;paint();}}
window.addEventListener('blur',background);document.addEventListener('visibilitychange',()=>{if(document.hidden)background();});

window.addEventListener('glimmer-screen-pause',()=>{if(active)background();});

export const kartMusicActive=()=>active&&running&&state?.phase!=='finished';

export const kartFriendAdapter = {
 options: () => ({...options}),
 enter(config, hooks, resume) {
  if(!friend)soloSnapshot=captureSolo();
  friend=hooks;options={track:config.track,difficulty:config.difficulty};
  state=resume?.state||createKart(config);
  state.cars=state.cars.slice(0,1);
  previous=state;recordOptions=config;inputs=resume?.inputs||[];watch=null;saved=true;
  running=false;balance=0;keys.clear();pointers.clear();render();
 },
 prepare: async () => {},
 start() {if(state.phase!=='finished'){running=true;previous=state;balance=0;last=performance.now();paint();}},
 pause() {running=false;previous=state;balance=0;keys.clear();pointers.clear();paint();},
 progress: () => ({seq:state.tick,time:state.time,distance:state.cars[0].z,x:state.cars[0].x,score:0,done:state.phase==='finished',finishTime:state.finishTime}),
 snapshot: () => ({state,inputs}),
 paint,
 leave() {
  friend=null;running=false;balance=0;keys.clear();pointers.clear();
  if(soloSnapshot)restoreSolo(soloSnapshot);
  soloSnapshot=null;render();
 }
};

export {openKart as openGame, closeKart as closeGame, watchKart as watchGame, kartMusicActive as musicActive, replayKart as validateReplay, kartFriendAdapter as raceAdapter};
