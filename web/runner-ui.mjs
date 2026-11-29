import {RunnerPractice,runnerMistake} from './runner-practice.mjs';
import {createRunner,stepRunner,RUNNER_DT,RUNNER_VERSION,sealRunner,replayRunner} from '../src/runner.mjs';
import {drawRunner,runnerRenderState,courierPortrait} from './runner-view.mjs';
import {runnerWorld,RUNNER_WORLDS} from './runner-world.mjs';
import {queueRunnerInput,takeRunnerInput} from './runner-input.mjs';
import {RUNNER_IMPACT_MS,RUNNER_HITSTOP_MS} from './runner-feedback.mjs';
import {loadRunnerBook,finishRun,keepSharedMark,saveRunnerBook,readPostalChallenge,postalDay,postalParams,postalRoute,byDistance} from './runner-records.mjs';
import {challengeURL,shareChallenge} from './share-challenge.mjs';
import {localGameStorage as storage} from './storage.mjs';
const root=()=>document.getElementById('runner');
let active=false,state=null,running=false,raf=0,last=0,balance=0,queue=[],options={difficulty:'standard',scenery:'station'},recordOptions=null,inputs=[],watch=null,cursor=0,saved=false,notice='',noticeUntil=0,gesture=null,lastTap=0;
let coaching=new RunnerPractice(),practicing=false;
let friend=null,soloSnapshot=null;
let previous=null,effects=[],impact=null,freezeUntil=0,motionAt=-Infinity,landedAt=-Infinity,turnAt=-Infinity,turnDirection=0;
const rulesFor=record=>Number(record.format.slice(-1));
let day=null,dailyRules=RUNNER_VERSION,freeOptions=null,book=null,flagDistance=null,resultNote='',sharedTarget=null;
function loadBook(){
 book=loadRunnerBook(storage,state.version,state.difficulty,day);
 flagDistance=book.farthest?.distance||null;
}
function updateBook(next){
 book=next;
 saveRunnerBook(storage,state.version,state.difficulty,day,book);
}
function switchRoute(nextDay,mark=null,version=RUNNER_VERSION){
 if(!day&&nextDay)freeOptions={...options};
 day=nextDay;dailyRules=version;sharedTarget=mark;
 if(!day&&freeOptions){options=freeOptions;freeOptions=null;}
 reset();
 if(mark){updateBook(keepSharedMark(book,mark));render();}
}
function openPostalDay(){
 const chosen=day?null:postalDay();
 location.hash=chosen?'runner?'+postalParams(chosen):'runner';
}
function dailyName(){
 return day===postalDay()?'今日邮路':day.slice(5)+' 邮路';
}
function sharePost(button){
 const mark=state.phase==='finished'&&!practicing&&!watch&&!friend?
  {distance:Math.floor(state.z),score:state.score}:book.farthest;
 const url=challengeURL('runner',postalParams(day,mark,dailyRules));
 shareChallenge('微光疾行 · '+day+' 邮路',url).then(result=>{
  if(result==='copied')button.textContent='链接已复制';
 }).catch(()=>{button.textContent='请重试';});
}
function bookSummary(){
 return book.farthest?'本地纪录 · 最远 '+book.farthest.distance+' 米 · 最高 '+book.highest.score.toLocaleString()+' 分':'';
}
function logList(){
 return book.recent.map(run=>'<li>'+run.distance+' 米 · '+run.score.toLocaleString()+' 分</li>').join('');
}
function dailyStandings(){
 if(!day)return '';
 const entries=[{label:'你',mark:book.farthest},{label:'好友分享最佳',mark:book.shared}]
  .filter(entry=>entry.mark).sort((a,b)=>byDistance(b.mark,a.mark));
 if(!entries.length)return '';
 return '<details class="runner-log"><summary>本机邮路榜</summary><ol>'+
  entries.map(e=>'<li>'+e.label+' · '+e.mark.distance+' 米 · '+e.mark.score.toLocaleString()+' 分</li>').join('')+'</ol></details>';
}
function finishRecordedRun(){
 const mark={distance:Math.floor(state.z),score:state.score,coins:state.coins};
 const latest=loadRunnerBook(storage,state.version,state.difficulty,day);
 const previous=latest.farthest,delta=previous?mark.distance-previous.distance:0;
 resultNote=!previous?'首份邮戳':delta>0?'比个人最远多跑 '+delta+' 米':
  mark.score>(latest.highest?.score??0)?'刷新最高分':'';
 updateBook(finishRun(latest,mark));
 root().querySelector('#runner-best').textContent=bookSummary();
 root().querySelector('#runner-log ol').innerHTML=logList();
 root().querySelector('#runner-log').hidden=false;
 root().querySelector('#runner-standings').innerHTML=dailyStandings();
}
function motionSound(){window.dispatchEvent(new CustomEvent('glimmer-runner-motion',{detail:{speed:active&&running&&!document.hidden&&state?.phase==='running'?state.speed:0,rolling:state?.roll>0}}));}
const causes={train:'撞到了列车',barrier:'碰到了路障',arch:'没有躲过横梁',gap:'落入了缺口'};
const observer=new ResizeObserver(()=>{const canvas=root().querySelector('canvas');if(!canvas)return;const r=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);paint();});
function reset(){replayReturn=null;coaching=new RunnerPractice();practicing=false;const config=day?postalRoute(day,dailyRules):{...options,rules:RUNNER_VERSION,seed:crypto.getRandomValues(new Uint32Array(1))[0]};
 options={difficulty:config.difficulty,scenery:config.scenery};state=createRunner(config);loadBook();resultNote='';previous=state;effects=[];impact=null;freezeUntil=0;landedAt=-Infinity;turnAt=-Infinity;turnDirection=0;lastTap=0;recordOptions={...options,rules:state.version,seed:state.seed};running=false;watch=null;cursor=0;inputs=[];queue=[];balance=0;saved=false;notice='';gesture=null;render();}
let replayReturn=null,returningToRoute=false;
function captureSolo(){return {state,previous,options:{...options},recordOptions,inputs,watch,cursor,saved,coaching,practicing,day,dailyRules,freeOptions,book,flagDistance,resultNote,sharedTarget};}
function restoreSolo(savedMatch){({state,previous,options,recordOptions,inputs,watch,cursor,saved,coaching,practicing,day,dailyRules,freeOptions,book,flagDistance,resultNote,sharedTarget}=savedMatch);}
export function openRunner(params){active=true;document.body.classList.add('motion-mode','runner-mode');window.scrollTo(0,0);const incoming=readPostalChallenge(params);
 const start=params?.get('route');
 if(incoming)switchRoute(incoming.day,incoming.mark,Number(params.get('v')));
 else if(start&&!friend&&RUNNER_WORLDS.some(world=>world.id===start)){
  day=null;freeOptions=null;sharedTarget=null;options={...options,scenery:start};reset();
 }else if(returningToRoute&&day&&!watch){
  history.replaceState(null,'','#runner?'+postalParams(day,sharedTarget,state.version));render();
 }else if(params!==undefined&&day&&!friend)switchRoute(null);
 else if(!state)reset();else render();returningToRoute=false;last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);}
export function closeRunner(){active=false;running=false;previous=state;balance=0;effects=[];impact=null;freezeUntil=0;landedAt=-Infinity;turnAt=-Infinity;turnDirection=0;lastTap=0;queue=[];gesture=null;cancelAnimationFrame(raf);observer.disconnect();document.body.classList.remove('motion-mode','runner-mode');motionSound();if(watch&&replayReturn){restoreSolo(replayReturn);replayReturn=null;returningToRoute=!!day;}}
export function watchRunner(record){replayRunner(record);closeRunner();replayReturn=captureSolo();day=null;freeOptions=null;sharedTarget=null;resultNote='';coaching=new RunnerPractice();practicing=false;recordOptions=record.options;state=createRunner({...record.options,rules:rulesFor(record)});previous=state;impact=null;freezeUntil=0;landedAt=-Infinity;turnAt=-Infinity;turnDirection=0;options={difficulty:state.difficulty,scenery:RUNNER_WORLDS.some(w=>w.id===record.options.scenery)?record.options.scenery:'station'};loadBook();inputs=[];watch=record;cursor=0;saved=true;balance=0;running=record.end.tick>0;openRunner();}
function action(value){if(!running||watch||state.phase!=='running')return;queue=queueRunnerInput(queue,value,state.tick);}
function toggle(){if(friend){friend.pause();return;}if(state.phase==='finished')return;running=!running;previous=state;effects=[];impact=null;freezeUntil=0;lastTap=0;last=performance.now();queue=[];gesture=null;balance=0;paint();}
function render(){if(!active)return;observer.disconnect();root().innerHTML=`<div class="motion-top"><div><h1>微光疾行</h1><span>阿米的城市快递</span></div><div><button id="runner-pause" class="quiet">暂停</button><button id="runner-reset" class="quiet">重新出发</button></div></div><div class="runner-cabinet"><canvas id="runner-canvas" aria-label="三条跑酷路线，左右滑动换道，上滑跳跃，下滑翻滚" tabindex="0"></canvas><div class="runner-hud"><div><b id="runner-distance">0</b><span>米</span></div><div><span class="runner-coin">●</span><b id="runner-coins">0</b></div><div><span>得分</span><b id="runner-score">0</b></div></div><div id="runner-route" class="runner-route"><span id="runner-zone"></span><small id="runner-next-zone"></small><progress id="runner-route-progress" max="1" value="0" aria-label="当前路段进度"></progress></div><button id="runner-music" class="runner-music" data-music-status aria-label="背景音乐开关">♫ 点按播放</button><div class="runner-powers"><span id="runner-magnet"></span><span id="runner-shield"></span></div><div id="runner-pop" class="runner-pop" role="status"></div><div id="runner-overlay" class="motion-overlay"></div><div class="runner-lane-dots" aria-hidden="true"><i></i><i></i><i></i></div></div><div class="runner-controls"><div><button data-runner="left" aria-label="向左换道">←</button><button data-runner="right" aria-label="向右换道">→</button></div><button data-runner="jump">跳跃 <kbd>↑</kbd></button><button data-runner="roll">翻滚 <kbd>↓</kbd></button><button data-runner="board" id="runner-board">护板 ×1 <kbd>空格 / 双击</kbd></button></div><div class="motion-options runner-options"><label>难度<select id="runner-level"><option value="practice" ${options.difficulty==='practice'?'selected':''}>练习慢速</option><option value="standard" ${options.difficulty==='standard'?'selected':''}>疾速奔跑</option></select></label><label>起点<select id="runner-scenery">${RUNNER_WORLDS.map(w=>`<option value="${w.id}" ${options.scenery===w.id?'selected':''}>${w.name}</option>`).join('')}</select></label><span id="runner-best">${bookSummary()}</span><details id="runner-log" class="runner-log" ${book.recent.length?'':'hidden'}><summary>最近十局</summary><ol>${logList()}</ol></details><div id="runner-standings">${dailyStandings()}</div><button id="runner-mode" class="quiet">${day?'自由跑':'今日邮路'}</button><button id="runner-export" class="quiet">导出回放</button></div>`;
 root().querySelector('#runner-reset').onclick=()=>friend?friend.rematch():reset();root().querySelector('#runner-pause').onclick=toggle;root().querySelector('#runner-level').onchange=e=>{options.difficulty=e.target.value;reset();};
 root().querySelector('#runner-mode').onclick=openPostalDay;
 root().querySelector('#runner-scenery').onchange=e=>{options.scenery=e.target.value;reset();};
 root().querySelector('#runner-export').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(watch||sealRunner(recordOptions,inputs,state))],{type:'application/json'}));a.href=url;a.download='glimmer-runner-'+state.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 root().querySelectorAll('[data-runner]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();action(b.dataset.runner);b.classList.add('held');b.setPointerCapture(e.pointerId);};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>b.classList.remove('held');b.onclick=e=>{if(e.detail===0)action(b.dataset.runner);};});
 const canvas=root().querySelector('canvas');canvas.onpointerdown=e=>{if(!running||watch)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);gesture={id:e.pointerId,x:e.clientX,y:e.clientY,done:false,time:performance.now()};};
 const move=e=>{if(!gesture||gesture.id!==e.pointerId||gesture.done)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.max(Math.abs(dx),Math.abs(dy))>=22){action(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'roll':'jump');gesture.done=true;lastTap=0;}};
 canvas.onpointermove=move;canvas.onpointerup=e=>{move(e);if(gesture?.id===e.pointerId){const now=performance.now();if(!gesture.done&&now-gesture.time<260){if(lastTap&&now-lastTap<300){action('board');lastTap=0;}else lastTap=now;}gesture=null;}};canvas.onpointercancel=()=>{gesture=null;lastTap=0;};
 observer.observe(canvas);paint();
}
function frame(now){if(!active)return;balance+=running&&!document.hidden&&now>=freezeUntil?Math.min(.1,Math.max(0,(now-last)/1000)):0;last=now;
 while(running&&now>=freezeUntil&&balance>=RUNNER_DT){const pending=takeRunnerInput(queue,state),actions=watch?(watch.inputs[cursor]?.tick===state.tick?watch.inputs[cursor++].actions:[]):pending.actions;queue=watch?[]:pending.queue;if(!watch&&actions.length)inputs.push({tick:state.tick,actions});previous=state;state=stepRunner(state,actions);coaching.capture(state);balance-=RUNNER_DT;
  if(state.version>=4&&Math.floor(previous.z/400)!==Math.floor(state.z/400)){
   const world=runnerWorld(state.z,options.scenery,state.version);
   window.dispatchEvent(new CustomEvent('glimmer-runner-zone',{detail:world.zone.id}));
  }
  if(previous.lane!==state.lane){turnAt=state.time;turnDirection=Math.sign(state.lane-previous.lane);}
  if(previous.jump>=0&&state.jump<0&&state.roll<=0&&state.phase==='running'){landedAt=state.time;window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:'runner-land'}));}
  else if(state.phase==='running'&&state.jump<0&&state.roll<=0&&state.board<=0&&Math.floor(previous.z/10)!==Math.floor(state.z/10))window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:'runner-step'}));
  for(const e of state.events){
   if(['jump','roll'].includes(e.kind))window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:'runner-'+e.kind}));
   if(['crash','saved'].includes(e.kind)){impact={...e,at:now};if(e.kind==='saved'){freezeUntil=now+RUNNER_HITSTOP_MS;balance=0;previous=state;}window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:'runner-'+e.kind}));if(!watch&&!matchMedia('(prefers-reduced-motion: reduce)').matches)navigator.vibrate?.(e.kind==='crash'?[45,35,65]:25);}
   if(e.kind==='coin'){effects.push({at:now,lane:e.lane,value:e.value||1});window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:'coin'}));}if(['go','board','magnet','pickup-board','saved'].includes(e.kind)){notice={go:'出发！',board:'护板开启',magnet:'磁铁', 'pickup-board':'护板 +1',saved:'护板挡住碰撞'}[e.kind];noticeUntil=now+1400;window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:e.kind==='saved'?'runner-noop':e.kind==='go'?'runner-go':'buff'}));}}
  if(!friend&&!watch&&!practicing&&flagDistance&&Math.floor(previous.z)<=flagDistance&&Math.floor(state.z)>flagDistance){
   notice='⚑ 刷新最远纪录';noticeUntil=now+1600;
  }
  if(state.phase==='finished'||watch&&state.tick>=watch.end.tick){running=false;queue=[];if(!saved&&!watch&&!practicing&&!friend){saved=true;finishRecordedRun();}}
 }paint(now);raf=requestAnimationFrame(frame);
}
function paint(now=performance.now()){if(!active||!state)return;const $=id=>root().querySelector('#runner-'+id);if(!$('canvas'))return;effects=effects.filter(e=>now-e.at<600);drawRunner($('canvas'),{...runnerRenderState(previous,state,running?balance/RUNNER_DT:1),scenery:options.scenery},{reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,effects,impact,landedAt,turnAt,turnDirection,flagDistance:watch||friend||practicing?null:flagDistance,now});if(now-motionAt>=100){motionAt=now;motionSound();}const route=runnerWorld(state.z,options.scenery,state.version);$('route').hidden=state.version===1;$('zone').textContent=route.zone.name;$('next-zone').textContent=route.remaining+' m · '+route.next.name;$('next-zone').hidden=route.remaining>100;$('route-progress').value=route.progress;
 $('distance').textContent=Math.floor(state.z);$('coins').textContent=state.coins;$('score').textContent=state.score.toLocaleString();$('magnet').textContent=state.magnet>0?'磁铁 '+Math.ceil(state.magnet)+'s':'';$('shield').textContent=state.board>0?'护板 '+Math.ceil(state.board)+'s':'';const boardLabel=`护板 ×${state.boards}<kbd>空格 / 双击</kbd>`;if($('board').innerHTML!==boardLabel)$('board').innerHTML=boardLabel;$('board').disabled=state.boards===0||state.board>0;$('board').classList.toggle('charged',state.boards>0&&state.board<=0);$('pause').textContent=running?'暂停':'继续';$('pause').disabled=!state.tick||state.phase==='finished'||!!watch&&state.tick>=watch.end.tick;$('export').disabled=!state.tick||!!friend;$('reset').disabled=!!friend;$('level').disabled=$('scenery').disabled=running||!!watch||!!friend||!!day;$('mode').disabled=running||!!friend;$('pop').textContent=now<noticeUntil?notice:practicing?'片段练习':'';root().querySelectorAll('.runner-lane-dots i').forEach((dot,i)=>dot.classList.toggle('active',i===state.lane));
 const overlay=$('overlay');let content='';const impacting=state.phase==='finished'&&impact&&now-impact.at<RUNNER_IMPACT_MS;root().querySelector('.runner-cabinet').dataset.phase=impacting?'impact':state.phase;
 if(state.phase==='finished'&&!impacting)content=`<b>${Math.floor(state.z)} 米</b><span>${state.reason?.kind==='train'?'撞到了'+route.zone.block:causes[state.reason?.kind]||'本次结束'}</span><div class="runner-results"><span>金币 <b>${state.coins}</b></span><span>得分 <b>${state.score.toLocaleString()}</b></span></div><span class="runner-coach">${runnerMistake(state,coaching.lastJump,coaching.lastRoll)}</span>${!watch&&coaching.checkpoint(state.tick)?`<button id="runner-practice" class="quiet">↶ 练这段 · 回到 ${((state.tick-coaching.checkpoint(state.tick).state.tick)/60).toFixed(1)} 秒前</button>`:''}<button id="runner-go" class="primary">再跑一次</button>`;
 else if(impacting)content='';
 else if(watch&&state.tick>=watch.end.tick)content='<b>回放结束</b><button id="runner-replay-again" class="primary">再看一次</button>';
 else if(!running)content=state.tick===0?`<div class="runner-welcome">${courierPortrait()}<div><b>阿米</b></div></div><div class="runner-gesture-demo"><span>↔<small>换道</small></span><span>↑<small>跳跃</small></span><span>↓<small>翻滚</small></span></div><button id="runner-go" class="primary">出发</button>`:'<b>已暂停</b><button id="runner-go" class="primary">继续</button>';
 else if(state.countdown>0)content=`<b class="motion-count">${Math.ceil(state.countdown)}</b>`;
 if(content&&!friend&&!watch&&!practicing&&(state.tick===0||state.phase==='finished')){
  const target=sharedTarget||book.shared;
  const finished=state.phase==='finished';
  if(resultNote&&finished)content+='<span class="runner-postmark">⚑ '+resultNote+'</span>';
  if(day){
   const stamp=finished?{distance:Math.floor(state.z),score:state.score}:null;
   const cmp=stamp&&target?byDistance(stamp,target):null;
   const comparison=cmp===null?'':cmp>0?' · 已超越':cmp===0?' · 平局':' · 未超越';
   content+='<span class="runner-postmark">'+dailyName()+(target?' · 好友分享 '+target.distance+' 米 / '+target.score+' 分'+comparison:'')+'</span>';
  }
  content+='<div class="runner-post-actions">'+(day?'<button id="runner-share" class="quiet">发给朋友</button>':'')+
    '<button id="runner-post" class="quiet">'+(day?'自由跑':'今日邮路')+'</button></div>';
 }
 if(friend){content=friend.overlay(content);friend.decorate(root());}
 overlay.hidden=!content;overlay.classList.toggle('counting',running);if(overlay.dataset.content!==content){overlay.innerHTML=content;overlay.dataset.content=content;const daily=$('post');if(daily)daily.onclick=openPostalDay;
 const share=$('share');if(share)share.onclick=()=>sharePost(share);
 const practice=$('practice');if(practice)practice.onclick=()=>{const checkpoint=coaching.checkpoint(state.tick);if(!checkpoint)return;state=structuredClone(checkpoint.state);previous=state;inputs=inputs.filter(e=>e.tick<state.tick);coaching.lastJump=checkpoint.lastJump;coaching.lastRoll=checkpoint.lastRoll;coaching.frames=coaching.frames.filter(f=>f.state.tick<=state.tick);practicing=true;saved=true;effects=[];impact=null;freezeUntil=0;queue=[];balance=0;notice='';running=true;last=performance.now();paint();};const go=$('go');if(go)go.onclick=()=>{if(friend){friend.ready();return;}if(state.phase==='finished')reset();running=true;balance=0;queue=[];last=performance.now();paint();};const again=$('replay-again');if(again)again.onclick=()=>{coaching=new RunnerPractice();state=createRunner({...watch.options,rules:rulesFor(watch)});previous=state;effects=[];impact=null;freezeUntil=0;landedAt=-Infinity;turnAt=-Infinity;turnDirection=0;cursor=0;running=true;balance=0;last=performance.now();paint();};}
}
const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',ArrowDown:'roll',KeyS:'roll',Space:'board'};
window.addEventListener('keydown',e=>{if(!active||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea'))return;if(e.code==='Escape'){if(!e.repeat){e.preventDefault();toggle();}return;}if(keys[e.code]&&running){e.preventDefault();if(!e.repeat)action(keys[e.code]);}});
function background(){if(active&&friend){friend.pause();return;}if(active&&running)toggle();}window.addEventListener('blur',background);document.addEventListener('visibilitychange',()=>{if(document.hidden)background();});

document.addEventListener('visibilitychange',()=>{motionSound();if(document.hidden){balance=0;last=performance.now();}});

window.addEventListener('glimmer-screen-pause',()=>{if(active)background();});

export const runnerMusicActive=()=>active&&running&&state?.phase!=='finished';

export const runnerFriendAdapter = {
 options: () => ({...options,rules:RUNNER_VERSION}),
 enter(config,hooks,resume) {
  if(!friend)soloSnapshot=captureSolo();
  friend=hooks;day=null;sharedTarget=null;resultNote='';options={difficulty:config.difficulty,scenery:config.scenery};
  state=resume?.state||createRunner(config);loadBook();previous=state;recordOptions=config;inputs=resume?.inputs||[];
  watch=null;cursor=0;saved=true;coaching=new RunnerPractice();practicing=false;
  running=false;balance=0;queue=[];gesture=null;effects=[];impact=null;freezeUntil=0;render();
 },
 prepare: async () => {},
 start() {if(state.phase!=='finished'){running=true;previous=state;balance=0;last=performance.now();paint();}},
 pause() {running=false;previous=state;balance=0;queue=[];gesture=null;motionSound();paint();},
 progress: () => ({seq:state.tick,time:state.time,distance:state.z,score:state.score,done:state.phase==='finished',finishTime:null}),
 snapshot: () => ({state,inputs}),
 paint,
 leave() {
  friend=null;running=false;balance=0;queue=[];effects=[];impact=null;freezeUntil=0;
  if(soloSnapshot)restoreSolo(soloSnapshot);
  soloSnapshot=null;render();motionSound();
 }
};

export {openRunner as openGame, closeRunner as closeGame, watchRunner as watchGame, runnerMusicActive as musicActive, replayRunner as validateReplay, runnerFriendAdapter as raceAdapter};

export {createRunnerAudio} from './runner-audio.mjs';
