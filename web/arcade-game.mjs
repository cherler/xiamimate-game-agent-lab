import {localGameStorage as localStorage} from './storage.mjs';
import {createArena,describeAction,seal} from '../src/arcade-record.mjs';
import {PONG_VIEWS,pongAxis,foodEvents,PONG_SKILL_KEYS,arcadeSounds} from './arcade-view.mjs';
const $=id=>document.getElementById(id), canvas=$('board');
const sessions=new Map();
let api=null, rules=null, cancelPongDrag=null;
const labels={planner:'程序寻路',forage:'争食',cautious:'保留退路',pressure:'抢占近路',rule:'规则',search:'搜索',random:'随机',fixed:'守中',laya:'Laya',jev:'Jev',fallback:'规则接手',forced:'唯一安全路'};
const instructions={
  snake:['争食 · 避撞','方向键、WASD 或滑动棋盘转向。'],
  pong:['移动左拍回球，先得 7 分或限时内领先获胜。','拖动球拍、按住 ↑ ↓ 或 W S 移动。']
};
let game='snake',mode='ready',match,opponent='planner';
let cap={};
let frameId = 0, active = false;
let humanDir='right',humanY=300,keyY=0,tactic='steady',tacticEpoch=-1,edge=-1;
let prepared=null, gate=null, request=null, matchId='', nextAt=0, lastTime=0, remainder=0;
let lastPaint=null,movedAt=0,reader=null,replayData=null,replayCursor=0,items=[],lastHud='';
let humanTrace=[],shotTrace=[];
let snakePace=500;try{snakePace=localStorage.getItem('snake-pace')==='650'?650:500;}catch{}
const interval=()=>game==='snake'?([500,650].includes((replaying()?replayData:match?.record)?.pace)?(replaying()?replayData:match.record).pace:500):rules.definition.interval;
let difficulty='easy',botY=300,trail=[],foodBursts=[],snakeQueue=[],pongQueue=[],pongBrain=null;
let pongView='bottom';try{const stored=localStorage.getItem('arena-pong-view');if(PONG_VIEWS.includes(stored))pongView=stored;}catch{}
const history={};const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const playing=()=>mode==='playing';
const replaying=()=>mode.startsWith('replay');
const snapshot=()=>match.state;
function say(msg){$('notice').textContent=msg;}
function cancelDecision(){gate?.cancel();gate=null;prepared=null;request?.abort();request=null;}
function saveCurrent(){
  if(!match||replaying()||!match.record.frames.length)return;
  const rec=structuredClone(seal(match));history[game]=rec;
  try{localStorage.setItem('arena-round2-'+game,JSON.stringify(rec));}catch{}
}
function lastRecord(){
  if(history[game])return history[game];
  try{const raw=localStorage.getItem('arena-round2-'+game);if(raw){const rec=JSON.parse(raw);api.checkReplay(rec);history[game]=rec;return rec;}}catch{}
  return null;
}
function opponentMenu(preferModel=false){
  const menu=$('opponent'), choices=[['rule','规则对手',true],['random','随机对手',true]];

  if(game==='pong')choices.push(['fixed','固定守中',true]);
  if(game==='snake')choices.unshift(['planner','主动争食',true],['laya-plan','Laya 战术 + 寻路'+(cap.laya?'':'（需本机服务）'),cap.laya],['laya-guarded','Laya · 安全选路'+(cap.laya?'':'（需本机服务）'),cap.laya],
    ['laya','Laya · 自主选路'+(cap.laya?'':'（需本机服务）'),cap.laya],['jev','Jev'+(cap.jev?'':'（需配置密钥）'),cap.jev]);
  if(!choices.some(c=>c[0]===opponent&&c[2]))opponent='rule';
  if(preferModel&&cap.laya&&game==='snake'&&mode==='ready')opponent='laya-plan';
  menu.replaceChildren(...choices.map(([id,title,enabled])=>{
    const o=new Option(title,id);o.disabled=!enabled;return o;
  }));menu.value=opponent;
}
function reset({stash=true}={}){
  if(stash)saveCurrent();cancelDecision();
  if(stash&&game==='pong'&&match?.state.game==='pong'&&!(match.state.version>=3)){difficulty='easy';$('difficulty').value=difficulty;}
  let seed=Number($('seed').value);
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)seed=41003;
  $('seed').value=seed;match=api.begin(game,seed);if(game==='snake')match.record.pace=snakePace;matchId=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
  mode='ready';reader=null;replayData=null;items=[];lastPaint=null;humanDir='right';humanY=300;keyY=0;
  edge=-1;botY=300;trail=[];humanTrace=[];shotTrace=[];foodBursts=[];snakeQueue=[];pongQueue=[];pongBrain=rules.createPongOpponent?.();tactic='steady';tacticEpoch=-1;remainder=0;say('');
  $('game-title').textContent=rules.definition.name;$('objective').textContent=instructions[game][0];
  $('how').textContent=instructions[game][1];canvas.setAttribute('aria-label',rules.definition.name+'棋盘');
  document.querySelectorAll('.game-tab').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.game===game)));
  $('snake-pace-wrap').hidden=game!=='snake';$('snake-pace').value=String(snakePace);$('pad').hidden=false;$('pong-level').hidden=game!=='pong';document.body.dataset.arcade=game;setPongView(pongView);
  $('sample').textContent='观看实测';
  refresh(true);paint();
}
function setPongView(value){
  pongView=PONG_VIEWS.includes(value)?value:'bottom';keyY=0;touch=null;cancelPongDrag?.();
  $('pong-view').value=pongView;$('pong-view-controls').hidden=game!=='pong';canvas.dataset.pongView=pongView;
  canvas.classList.toggle('vertical-pong',game==='pong'&&['top','bottom'].includes(pongView));
  document.querySelectorAll('[data-key]').forEach(b=>{b.hidden=game==='pong'&&!pongAxis(pongView,b.dataset.key);});
  if(game==='pong'){$('objective').textContent='先得 7 分获胜';$('how').textContent=['top','bottom'].includes(pongView)?'左右拖动，或按 ← → / A D。':'上下拖动，或按 ↑ ↓ / W S。';}
  try{localStorage.setItem('arena-pong-view',pongView);}catch{}
}
function ate(before,after,now){
  if(before?.game===after.game&&after.tick>before.tick){
    if(after.game==='snake'){if(!humanTrace.length)humanTrace.push(before.bodies[0][0]);if(humanTrace.at(-1)!==after.bodies[0][0])humanTrace.push(after.bodies[0][0]);humanTrace=humanTrace.slice(-7);}
    if(after.game==='pong'){if(after.serve||after.lastHit?.tick!==before.lastHit?.tick)shotTrace=[];if(!after.serve)shotTrace.push(after.ball.slice(0,2));shotTrace=shotTrace.slice(-38);}
  }

  const events=foodEvents(before,after,now);foodBursts.push(...events);
  for(const e of events){const el=$('score'+e.actor);el.classList.remove('score-pop');void el.offsetWidth;el.classList.add('score-pop');el.title='吃到食物 +'+e.points;}
}
function paint(now=performance.now()){
  if(!canvas.clientWidth)return;
  foodBursts=foodBursts.filter(e=>now-e.at<800);canvas.dataset.foodBursts=foodBursts.length;
  rules.draw(canvas,snapshot(),{selected:edge,previous:lastPaint,progress:reduced?1:Math.min(1,(now-movedAt)/135),view:pongView,effects:foodBursts,headTrace:humanTrace,shotTrace,now,reduced});
  paintPongSkills();
}
function queuePongSkill(skill){
 const s=snapshot();if(game!=='pong'||!playing()||s.version<3||s.serve||s.cooldowns[0][skill]>0)return;
 if(pongQueue.length<3&&!pongQueue.includes(skill))pongQueue.push(skill);
}
function paintPongSkills(){
 const s=snapshot(),modern=game==='pong'&&s.version>=3;$('pong-skills').hidden=!modern;if(!modern)return;
 for(const [id,spec]of Object.entries(rules.skills)){
  const b=$('pong-'+id),left=s.cooldowns[0][id],armed=s.armed[0]===id,active=id==='dash'&&s.dash[0]>0;
  b.disabled=!playing()||!!s.serve||left>0;b.setAttribute('aria-pressed',String(armed||active));b.style.setProperty('--ready',(1-left/spec.cooldown)*100+'%');
  b.querySelector('small').textContent=active?'冲刺中':armed?'下一拍触发':left>0?(left/60).toFixed(1)+' 秒':id==='dash'?'快速追球':id==='power'?'加速回击':'滑拍变弧线';
 }
 canvas.dataset.pongArmed=s.armed[0]||'';canvas.dataset.pongDash=String(s.dash[0]);canvas.dataset.pongShot=s.lastHit?.kind||'';canvas.dataset.pongCurve=String(s.curve);
}
function showEvents(){
  const list=$('events');list.replaceChildren(...items.slice(-3).reverse().map(ev=>{
    const li=document.createElement('li'),name=document.createElement('span'),time=document.createElement('span');
    name.textContent=(game==='pong'&&['upper','lower'].includes(ev.id)?({bottom:{upper:'压左侧',lower:'压右侧'},top:{upper:'压右侧',lower:'压左侧'},right:{upper:'压下侧',lower:'压上侧'},left:{upper:'压上侧',lower:'压下侧'}}[pongView][ev.id]):describeAction(game,ev.id))+(ev.strategy?' · '+(labels[ev.strategy]||ev.strategy):'');const src=labels[ev.source]||'记录';
    time.textContent=src+(['laya','jev','fallback'].includes(ev.source)?' '+Math.round(ev.ms||0)+' ms':'');
    li.append(name,time);return li;
  }));$('empty').hidden=items.length>0;
}
function refresh(force=false){
  const s=snapshot(), isReplay=replaying(), finished=mode==='finished'||mode==='replay-ended';
  const remaining=Math.max(0,Math.ceil((rules.definition.max-s.tick)*interval()/1000-1e-8));
  const tag=[mode,game,...s.score,s.turn,remaining,items.length,opponent,difficulty].join('/');
  if(!force&&tag===lastHud)return;lastHud=tag;
  if(isReplay){
    const agent=replayData?.decisions.find(e=>e.source==='laya'||e.source==='jev');
    for(const i of [0,1])$('name'+i).textContent=agent?(agent.actor===i?labels[agent.source]:'规则'):(i===0?'青方':'橙方');
  }else{$('name0').textContent='你';$('name1').textContent=game==='pong'&&opponent==='rule'?({easy:'练习对手',normal:'标准对手',hard:'进阶对手'})[difficulty]:opponent==='planner'?'争食对手':opponent==='laya-plan'?'混合对手':opponent.startsWith('laya')?'Laya':labels[opponent]||'对手';}
  $('score0').textContent=s.score[0];$('score1').textContent=s.score[1];
  $('timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');
  $('status').textContent=({ready:'待开局',paused:'已暂停',finished:'已结束',replay:'回放中','replay-paused':'回放暂停','replay-ended':'回放结束'})[mode]||
     '对局中';
  $('arcade').dataset.phase=mode;
  $('start').textContent=({ready:'开始',playing:'暂停',paused:'继续',finished:'再来一局',replay:'暂停回放','replay-paused':'继续回放','replay-ended':'开始'})[mode];
  $('restart').hidden=mode==='ready';$('seed').disabled=$('new-seed').disabled=$('opponent').disabled=mode!=='ready'&&!finished;
  $('restart').textContent=game==='pong'&&!(s.version>=3)?'技巧版 · 新开局':'重开';
  $('last').disabled=!history[game]&&!lastRecord();$('export').disabled=!(isReplay?replayData:match.record.frames.length);
  $('source').textContent=isReplay?'回放':items.length?(labels[items.at(-1).source]||''):'';
  $('result').hidden=!(finished||mode==='paused'||mode==='replay-paused');
  if(!$('result').hidden){
    const partial=finished&&s.winner===null;
    $('result-title').textContent=finished?(partial?'片段结束':s.winner===-1?'平局':$('name'+s.winner).textContent+'获胜'):'已暂停';
    $('result-reason').textContent=finished?((s.reason||'回放已播放完毕')+(game==='pong'?' · 最长回合 '+s.bestRally+' 拍':s.collisions?.length?' · 碰撞直接出局':' · 比食物数量')):'';
  }
  $('snake-rule').hidden=game!=='snake'||mode!=='ready';$('result-retry').hidden=$('result-fresh').hidden=!finished||isReplay||game!=='snake';$('snake-pace').disabled=mode!=='ready'&&!finished;
  $('rally').textContent=game==='pong'?'本次连击 '+s.rally+' · 最高 '+s.bestRally:'食物 '+s.score[0]+' : '+s.score[1];
  $('difficulty').disabled=mode==='playing';
  showEvents();
}
function note(ev){items.push(ev);match.record.decisions.push(ev);}
function prepareSnake(now){
  cancelDecision();const s=snapshot(),actor=1,base=rules.planSnake(s,actor,'forage',trail).id;
  if(opponent==='planner'){prepared={id:base,source:'planner',ms:0};return;}
  if(opponent==='laya-plan'){
    const plans=rules.snakePlans(s,actor,trail);
    if(plans.length===1){prepared={id:plans[0].move,strategy:plans[0].id,source:'planner',ms:0};return;}
    const w=rules.openWindow({matchId,epoch:s.tick,actor,ids:plans.map(p=>p.id),fallback:plans[0].id,budget:Math.max(1,nextAt-performance.now())});
    gate={cancel:()=>w.cancel(),finish:()=>{const a=w.finish();if(!a)return null;const p=plans.find(p=>p.id===a.id)||plans[0];return {...a,id:p.move,strategy:p.id};}};
    request=new AbortController();
    fetch('/api/decision',{method:'POST',headers:{'Content-Type':'application/json'},signal:request.signal,body:JSON.stringify({provider:'laya',planning:true,trail,tag:w.token,snapshot:{bodies:s.bodies,food:s.food,dirs:s.dirs,score:s.score,tick:s.tick}})}).then(async r=>{if(!r.ok)throw Error();const e=await r.json();w.offer(e.tag,e.answer);}).catch(e=>{if(e.name!=='AbortError')w.fail('offline');});return;
  }
  const guarded=opponent==='laya-guarded',ids=guarded?rules.safeOptions(s,actor).map(o=>o.id):rules.snakeMoves(s,actor);
  if(!['laya-guarded','laya','jev'].includes(opponent)||ids.length===1){
    const t=performance.now(),id=ids.length===1?ids[0]:api.pick(s,actor,opponent);
    prepared={id,source:ids.length===1?'forced':opponent,ms:performance.now()-t,candidates:ids};return;
  }
  const provider=opponent==='jev'?'jev':'laya';
  const w=rules.openWindow({matchId,epoch:s.tick,actor,ids,fallback:base,budget:Math.max(1,nextAt-performance.now())});
  gate=w;request=new AbortController();
  const body={provider,guarded,tag:w.token,snapshot:{bodies:s.bodies,food:s.food,dirs:s.dirs}};
  fetch('/api/decision',{method:'POST',headers:{'Content-Type':'application/json'},
    signal:request.signal,body:JSON.stringify(body)}).then(async res=>{
      if(!res.ok)throw new Error('offline');
      const e=await res.json();w.offer(e.tag,{...e.answer,candidates:ids});
    }).catch(e=>{if(e.name!=='AbortError')w.fail('offline');});
}
function setTiming(){
  const now=performance.now();lastTime=now;remainder=0;
  nextAt=now+interval();
  if(playing()&&game==='snake')prepareSnake(now);
}
function start(){
  if(mode==='replay'){mode='replay-paused';refresh(true);return;}
  if(mode==='replay-paused'){mode='replay';setTiming();refresh(true);return;}
  if(playing()){mode='paused';keyY=0;pongQueue=[];cancelPongDrag?.();cancelDecision();refresh(true);paintPongSkills();return;}
  if(mode!=='paused')reset();
  mode='playing';setTiming();refresh(true);canvas.focus({preventScroll:true});
  if(innerWidth<=650&&!document.body.classList.contains('game-screen'))$('arcade').querySelector('.cabinet').scrollIntoView({block:'center',behavior:'instant'});
}
function after(action,now){
  const old=snapshot(),s=api.advance(match,action);lastPaint=old;movedAt=now;ate(old,s,now);
  for(const cue of arcadeSounds(old,s))window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:cue}));
  if(s.winner!==null){mode='finished';cancelDecision();saveCurrent();refresh(true);}
  return s;
}
function frame(now){
  if(playing()){
    if(game==='snake'&&now>=nextAt){
      const s=snapshot(),choice=prepared||gate?.finish()||{id:api.pick(s,1),source:'fallback',reason:'offline',ms:500};
      const ids=opponent==='laya-guarded'?rules.safeOptions(s,1).map(o=>o.id):rules.snakeMoves(s,1);
      note({tick:s.tick,actor:1,candidates:ids,...choice});cancelDecision();
      if(choice.source==='fallback')say(choice.reason==='timeout'?'模型本步超时，规则接手。':'模型本步未返回有效选择，规则接手。');
      else if(choice.source==='laya'||choice.source==='jev')say('');
      trail.push(s.bodies[1][0]);trail=trail.slice(-12);humanDir=snakeQueue.shift()||humanDir;after([humanDir,choice.id],now);
      if(playing()){nextAt=now+interval();prepareSnake(now);}
    }else if(game==='pong'){
      remainder+=Math.min(now-lastTime,120);
      while(remainder>=1000/60&&playing()){
        const s=snapshot();
        if(!(s.version>=3)&&s.epoch!==tacticEpoch){
          tacticEpoch=s.epoch;tactic=api.pick(s,1,opponent);
          note({tick:s.tick,actor:1,id:tactic,source:opponent,ms:0});
        }
        if(keyY)humanY=Math.max(0,Math.min(600,s.paddles[0]+keyY*60));
        if(s.version>=3){
          botY=rules.pongOpponentAction(s,pongBrain,{difficulty,policy:opponent});const observed=pongBrain.observedEpoch+'/'+pongBrain.phase;
          if(observed!==tacticEpoch){tacticEpoch=observed;note({tick:s.tick,actor:1,id:pongBrain.phase,source:opponent,ms:0});}
        }
        else if(s.tick%rules.difficulties[difficulty].reaction===0)botY=rules.motor(s,1,tactic,difficulty);
        const skill=pongQueue.shift(),human=skill&&s.version>=3?{target:Math.round(humanY),skill}:Math.round(humanY);
        after([human,botY],now);remainder-=1000/60;
      }
    }
    paint(now);refresh();
  }else if(mode==='replay'){
    remainder+=Math.min(now-lastTime,160);
    const replayInterval=interval();
    while(remainder>=replayInterval&&mode==='replay'){
      const step=reader.next();remainder-=replayInterval;
      if(step.done){mode='replay-ended';refresh(true);break;}
      lastPaint=snapshot();movedAt=now;match.state=step.value;ate(lastPaint,step.value,now);
      while(replayCursor<replayData.decisions.length&&replayData.decisions[replayCursor].tick<match.state.tick)items.push(replayData.decisions[replayCursor++]);
    }
    paint(now);refresh();
  }
  if(!playing()&&mode!=='replay'&&foodBursts.length)paint(now);
  lastTime=now;if(active)frameId=requestAnimationFrame(frame);
}
function control(dir){
  if(!playing())return;
  if(game==='snake'){const last=snakeQueue.at(-1)||snapshot().dirs[0],opposite={up:'down',down:'up',left:'right',right:'left'};if(dir!==last&&dir!==opposite[last]&&snakeQueue.length<2)snakeQueue.push(dir);}
  else if(game==='pong'){const axis=pongAxis(pongView,dir);if(axis)humanY=Math.max(0,Math.min(600,snapshot().paddles[0]+axis*75));}

}
function stashArcade(){
 if($('arcade').hidden||!match)return;
 pongQueue=[];if(playing()){mode='paused';keyY=0;cancelDecision();}
 if(mode==='replay')mode='replay-paused';
 saveCurrent();
 sessions.set(game,{match,mode,opponent,difficulty,humanDir,humanY,botY,pongBrain,tactic,tacticEpoch,trail:[...trail],snakeQueue:[...snakeQueue],items:[...items],reader,replayData,replayCursor,matchId});
 if(!replaying())try{localStorage.setItem('arena-session-'+game,JSON.stringify({record:seal(match),opponent,difficulty}));}catch{}
}
function restoreArcade(target){
 let saved=sessions.get(target);
 if(!saved)try{
  const value=JSON.parse(localStorage.getItem('arena-session-'+target));
  if(value?.record?.game===target){const state=api.checkReplay(value.record);saved={match:{state,record:value.record},mode:state.winner!==null?'finished':state.tick?'paused':'ready',opponent:value.opponent,difficulty:value.difficulty||'easy',humanDir:state.dirs?.[0]||'right',humanY:state.paddles?.[0]||300,botY:state.paddles?.[1]||300,pongBrain:rules.createPongOpponent?.(),tactic:'steady',tacticEpoch:-1,trail:[],snakeQueue:[],items:value.record.decisions.slice(-3),reader:null,replayData:null,replayCursor:0,matchId:crypto.randomUUID()};}
 }catch{}
 game=target;opponent=saved?.opponent||(game==='snake'?'planner':'rule');
 reset({stash:false});
 if(saved){({match,mode,opponent,difficulty,humanDir,humanY,botY,pongBrain,tactic,tacticEpoch,trail,snakeQueue,items,reader,replayData,replayCursor,matchId}=saved);$('seed').value=match.state.seed;$('difficulty').value=difficulty;lastPaint=null;foodBursts=[];}
 opponentMenu();refresh(true);paint();
}
$('pong-view').onchange=e=>{setPongView(e.target.value);refresh(true);paint();};
$('pong-rotate').onclick=()=>{setPongView(PONG_VIEWS[(PONG_VIEWS.indexOf(pongView)+1)%4]);refresh(true);paint();};
$('difficulty').onchange=e=>{difficulty=e.target.value;pongBrain=rules.createPongOpponent?.();refresh(true);};
$('snake-pace').onchange=e=>{snakePace=Number(e.target.value);localStorage.setItem('snake-pace',String(snakePace));reset();};
$('result-retry').onclick=()=>start();$('result-fresh').onclick=()=>{$('seed').value=crypto.getRandomValues(new Uint32Array(1))[0];start();};
$('opponent').onchange=e=>{opponent=e.target.value;if(mode!=='ready')reset();refresh(true);};
$('new-seed').onclick=()=>{$('seed').value=crypto.getRandomValues(new Uint32Array(1))[0];reset();};
$('seed').onchange=()=>reset();$('start').onclick=start;$('restart').onclick=()=>reset();
$('export').onclick=()=>{
  const rec=replaying()?replayData:seal(match),url=URL.createObjectURL(new Blob([JSON.stringify(rec)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=rec.game+'-'+rec.seed+'-'+rec.end.tick+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
window.addEventListener('keydown',e=>{
  if(!playing()||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;
  const skill=game==='pong'?PONG_SKILL_KEYS[e.code]:null;
  if(skill){e.preventDefault();if(!e.repeat)queuePongSkill(skill);return;}
  if(keys[e.key]){e.preventDefault();control(keys[e.key]);if(game==='pong')keyY=pongAxis(pongView,keys[e.key]);}
});
window.addEventListener('keyup',e=>{if(keys[e.key]){if(game==='pong'&&keyY)humanY=snapshot().paddles[0];keyY=0;}});
document.querySelectorAll('[data-key]').forEach(b=>{
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);control(b.dataset.key);if(game==='pong')keyY=pongAxis(pongView,b.dataset.key);};
  b.onpointerup=b.onpointercancel=()=>{if(game==='pong'&&keyY)humanY=snapshot().paddles[0];keyY=0;};
  b.onclick=e=>{if(e.detail===0)control(b.dataset.key);};
});
let touch=null;
function point(e){const rect=canvas.getBoundingClientRect();return [e.clientX-rect.left,e.clientY-rect.top];}
function bindPong(){
  if(cancelPongDrag)return;
  for(const id of Object.keys(rules.skills)){
    const b=$('pong-'+id);
    b.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();queuePongSkill(id);};
    b.onclick=e=>{if(e.detail===0)queuePongSkill(id);};
  }
  cancelPongDrag=rules.bindDrag(canvas,{
    active:()=>active&&game==='pong'&&playing()&&!$('arcade').hidden,
    view:()=>pongView,
    paddle:()=>snapshot().paddles[0],
    move:target=>{humanY=target;keyY=0;}
  });
}
canvas.onpointerdown=e=>{
  if(!playing()||game!=='snake')return;
  canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);touch=point(e);
};
canvas.onpointerup=e=>{
  if(touch&&game==='snake'){
    const [x,y]=point(e),dx=x-touch[0],dy=y-touch[1];
    if(Math.max(Math.abs(dx),Math.abs(dy))>10)control(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');
  }
  touch=null;
};
canvas.onpointercancel=()=>{touch=null;keyY=0;};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(playing()||mode==='replay'))start();});
new ResizeObserver(()=>{if(active&&match)paint();}).observe(canvas);
window.addEventListener('glimmer-screen-pause',()=>{if(!$('arcade').hidden&&(playing()||mode==='replay')){mode=playing()?'paused':'replay-paused';keyY=0;pongQueue=[];cancelPongDrag?.();cancelDecision();refresh(true);}});

function openArcade(target, providers) {
  cap=providers; active=true; restoreArcade(target);
  cancelAnimationFrame(frameId); frameId=requestAnimationFrame(frame);
}
export function closeGame() {
  stashArcade(); cancelDecision(); cancelPongDrag?.();
  active=false;mode='paused';keyY=0;cancelAnimationFrame(frameId);
}
export function setProviders(providers) {
  cap=providers;if(active&&mode==='ready'){opponentMenu(true);refresh(true);}
}
export const musicActive=()=>active&&(playing()||mode==='replay');
function watchArcade(record) {
  api.checkReplay(record);active=true;cancelAnimationFrame(frameId);frameId=requestAnimationFrame(frame);cancelDecision();game=record.game;opponentMenu();reset({stash:false});
  replayData=record;reader=api.playback(record);match=api.begin(game,record.seed,record.opening,record.rules);replayCursor=0;
  $('seed').value=record.seed;mode='replay';setTiming();refresh(true);paint();
}
$('sample').onclick=()=>{saveCurrent();watchArcade(api.simulate(game,41003,['planner','rule'],{record:true}).record);};
$('last').onclick=()=>{const record=lastRecord();if(record){saveCurrent();watchArcade(record);}};
window.addEventListener('pagehide',()=>{if(active)stashArcade();});

export function createArcadeEntry(gameId,adapter){
  const engine=createArena({[gameId]:adapter.definition});
  function activate(){
    rules=adapter;api=engine;
    if(gameId==='pong')bindPong();
  }
  return {
    openGame(_game,providers){activate();openArcade(gameId,providers);},
    watchGame(record){if(active)saveCurrent();activate();watchArcade(record);},
    validateReplay:engine.checkReplay
  };
}
