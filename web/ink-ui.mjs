import {INK_RULES as R,INK_MAPS,beginInk,advanceInk,sealInk,replayInk,playbackInk,upgradeInkMatch,groundAt} from '../src/ink.mjs';
import {createInkMatchFeedback} from './ink-match-feedback.mjs';
import {createInkRenderer,inkWorldPoint,inkScreenVector} from './ink-board.mjs';
import {screenFraction,screenDelta,rotatedScreen} from './screen-coordinates.mjs';
import {localGameStorage as storage} from './storage.mjs';
const SAVE='glimmer-ink-save',$=id=>document.getElementById(id);
let active=false,match=null,running=false,raf=0,last=0,acc=0,previous=null,renderer,watch=null,reader=null,lastSound=0,aim=null,aimPoint=null,move={x:0,y:0},firing=false,diving=false,keys=new Set(),pointers=new Map(),lastSave=0,replayDone=false,lastOverlay='';
const root=()=>$('ink'),state=()=>match.state;
let matchFeedback=createInkMatchFeedback(0);
let sprayMode = 'auto', touchAim = false, audibleFlow = 'off', soundEnabled = true;
try { if (storage.getItem('glimmer-ink-spray-mode') === 'manual') sprayMode = 'manual'; } catch {}
const automatic = () => state().version >= 2 && sprayMode === 'auto';
const effect=name=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:name}));
function clearControls(){keys.clear();pointers.clear();move={x:0,y:0};firing=false;diving=false;aimPoint=null;touchAim=false;for(const el of root()?.querySelectorAll('[data-held]')||[])delete el.dataset.held;for(const n of root()?.querySelectorAll('.ink-stick i')||[])n.style.transform='';$('ink-dive')?.setAttribute('aria-pressed','false');}
function save(){if(!match||watch)return;try{storage.setItem(SAVE,JSON.stringify(sealInk(match)));}catch{}}
function restore(){try{const r=JSON.parse(storage.getItem(SAVE));if(r){match={state:replayInk(r),record:{...structuredClone(r),end:null}};if(upgradeInkMatch(match))save();return;}}catch{}match=beginInk();}
export function openInk(){cancelAnimationFrame(raf);active=true;document.body.classList.add('ink-mode');if(!match)restore();lastSave=state().tick;running=false;mount();last=performance.now();raf=requestAnimationFrame(frame);}
export function closeInk(){if(active)pause();matchFeedback.close();active=false;cancelAnimationFrame(raf);document.body.classList.remove('ink-mode');if(watch){watch=null;reader=null;replayDone=false;match=null;}}
export function inkMusicActive(){return active&&running;}
function pause(){running=false;acc=0;previous=null;clearControls();save();hud();draw();}
function toggle(){if(state().winner!==null||replayDone){fresh();return;}if(running){pause();return;}running=true;last=performance.now();acc=0;clearControls();hud();draw();$('ink-board').focus({preventScroll:true});}
function fresh(){const config={seed:(Date.now()>>>0),map:$('ink-map')?.value||state()?.map||'dock',difficulty:$('ink-difficulty')?.value||state()?.difficulty||'normal'};watch=null;reader=null;replayDone=false;lastSave=0;match=beginInk(config);running=false;lastSound=0;acc=0;aim=null;previous=null;clearControls();lastOverlay='';save();mount();}
function mount(){
 root().innerHTML=`<div class="ink-shell"><div class="ink-hud"><div class="ink-team"><span>● 我方</span><strong id="ink-score0">0.0%</strong></div><span class="ink-clock" id="ink-time">03:00</span><div class="ink-team"><strong id="ink-score1">0.0%</strong><span>对方 ◆</span></div><div class="ink-territory"><i id="ink-fill0"></i><i id="ink-fill1"></i></div></div><div class="ink-field"><canvas id="ink-board" tabindex="0" aria-label="微光喷射涂地战场"></canvas><div id="ink-toast" class="ink-toast" role="status"></div><div class="ink-pocket"><div class="ink-gauge" title="生命">♥<i><b id="ink-hp"></b></i></div><div class="ink-gauge" title="墨水">墨<i><b id="ink-ammo"></b></i></div></div><div class="ink-touch ink-touch-left"><div class="ink-stick" id="ink-move" role="group" aria-label="移动摇杆"><i></i><span>移动</span></div></div><div class="ink-touch ink-touch-right"><button class="ink-dive" id="ink-dive" aria-label="按住潜行补墨" aria-pressed="false">潜行</button><div class="ink-stick ink-fire" id="ink-aim" role="group" aria-label="瞄准摇杆"><i></i><span id="ink-aim-label">瞄准</span></div></div><div class="ink-overlay" id="ink-overlay"></div></div><div class="ink-controls"><span><kbd>WASD</kbd> 移动 · <span id="ink-mouse-label">鼠标瞄准</span> · <kbd>Shift</kbd> 潜行</span><button id="ink-pause">开始</button></div></div><aside class="ink-settings"><h2>微光喷射</h2><label>地图<select id="ink-map">${Object.entries(INK_MAPS).map(([id,m])=>`<option value="${id}">${m.name}</option>`).join('')}</select></label><label id="ink-spray-label">喷射<select id="ink-spray-mode"><option value="auto">自动喷射</option><option value="manual">按住喷射</option></select></label><label>对手<select id="ink-difficulty"><option value="normal">标准对战</option><option value="practice">轻松练习</option></select></label><button id="ink-new">新对局</button><button id="ink-export">导出回放</button><small>你与 3 名 AI 队友，对抗 4 名 AI。涂地占比决定胜负。</small><small>在己方墨水中潜行可加速补墨。</small></aside>`;
 $('ink-map').value=state().map;$('ink-difficulty').value=state().difficulty;$('ink-new').onclick=()=>{fresh();$('screen-settings-close')?.click();};$('ink-pause').onclick=toggle;
 $('ink-export').onclick=()=>{const r=watch||sealInk(match),blob=new Blob([JSON.stringify(r)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='微光喷射-'+r.config.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
 $('ink-spray-label').hidden = state().version < 2 || !!watch;
 $('ink-spray-mode').value = sprayMode;
 $('ink-spray-mode').onchange = e => {
   sprayMode = e.target.value;
   try {storage.setItem('glimmer-ink-spray-mode',sprayMode);} catch {}
   clearControls();
   refreshControlLabels();
 };
 refreshControlLabels();
 matchFeedback.close();matchFeedback=createInkMatchFeedback(0);
 renderer=createInkRenderer($('ink-board'));bindInput();lastOverlay='';hud();draw();
}
function refreshControlLabels() {
  $('ink-aim-label').textContent = automatic() ? '瞄准' : '喷射';
  $('ink-aim').setAttribute('aria-label', automatic() ? '拖动瞄准' : '按住喷射，拖动瞄准');
  $('ink-mouse-label').textContent = automatic() ? '移动鼠标瞄准' : '按住鼠标喷射';
}
function syncInkFlow() {
  const player = match?.state.players[0];
  const spraying = active && running && soundEnabled && match?.state.jets?.[0] && !player.respawn;
  const next = spraying ? (player.refilling ? 'thin' : 'wide') : 'off';
  if (audibleFlow === next) return;
  audibleFlow = next;
  window.dispatchEvent(new CustomEvent('glimmer-ink-flow', {detail:next}));
}
window.addEventListener('glimmer-sound', e => {soundEnabled = e.detail; syncInkFlow();});
function draw(){if(!renderer)return;syncInkFlow();renderer.draw(state(),previous,Math.min(1,acc/R.dt),aim);const p=state().players[0],c=$('ink-board');Object.assign(c.dataset,{tick:state().tick,phase:state().winner!==null||replayDone?'finished':running?'running':'paused',map:state().map,player:JSON.stringify({x:p.x,y:p.y,hp:p.hp,ink:p.ink,swimming:p.swimming,respawn:p.respawn,angle:p.angle,refilling:!!p.refilling}),jets:state().jets?.filter(Boolean).length??0,spraying:!!state().jets?.[0],auto:automatic(),scores:JSON.stringify(state().scores),shots:state().shots?.length??0,turn:renderer.view.turn});}
function hud(){if(!active||!$('ink-time'))return;const s=state(),p=s.players[0],left=Math.ceil((5400-s.tick)/30),pct=s.scores.map(n=>(n/s.total*100).toFixed(1)),resultPct=s.scores.map(n=>(n/s.total*100).toFixed(2));$('ink-time').textContent=Math.floor(left/60).toString().padStart(2,'0')+':'+(left%60).toString().padStart(2,'0');$('ink-time').classList.toggle('urgent',left<=30);for(let n=0;n<2;n++){$('ink-score'+n).textContent=pct[n]+'%';$('ink-fill'+n).style.width=pct[n]+'%';}$('ink-hp').style.width=p.hp+'%';$('ink-ammo').style.width=p.ink+'%';$('ink-ammo').style.background=p.refilling?'#b7ffe8':p.ink<20?'#ffad75':'#53dfca';$('ink-dive').classList.toggle('ink-low',!p.respawn&&p.ink<23);
 const dead=!!p.respawn,finished=s.winner!==null||replayDone,status=finished?'finished':!running?'paused':dead?'dead':'playing',key=[status,!!watch,s.winner,s.tick===0].join(':');
 const label=running?'暂停':s.tick?'继续':'开始';if($('ink-pause').textContent!==label)$('ink-pause').textContent=label;
 if(key!==lastOverlay){lastOverlay=key;const panel=$('ink-overlay');panel.hidden=status==='playing';panel.style.pointerEvents=status==='dead'?'none':'';
  if(finished){panel.innerHTML=`<strong>${watch?'回放结束':s.winner===0?'涂地胜利':s.winner===1?'惜败，再涂一次':'势均力敌'}</strong><div class="ink-result-bar"><i style="width:${pct[0]}%"></i><i style="width:${pct[1]}%"></i></div><div class="ink-results"><span>${resultPct[0]}%</span><span>${resultPct[1]}%</span></div><p class="ink-subtitle">击倒 ${p.kills} · 涂地 ${Math.round(p.painted*R.cell*R.cell/100)} p</p><button id="ink-again">再来一局</button>`;$('ink-again').onclick=fresh;}
  else if(status==='dead'){panel.innerHTML='<strong id="ink-respawn"></strong>';}
  else if(status==='paused'){panel.innerHTML=`<div class="ink-demo" aria-hidden="true"><span></span><i></i><i></i><i></i></div><strong>${s.tick?'已暂停':'微光喷射'}</strong><p class="ink-subtitle">${watch?'对局回放':s.tick?INK_MAPS[s.map].name:INK_MAPS[s.map].name+' · 4 对 4'}</p><button id="ink-go">${s.tick?'继续':'开始涂地'}</button>`;$('ink-go').onclick=toggle;
    if (!s.tick && !watch) {
      const select = $('ink-map').cloneNode(true);
      select.id='ink-lobby-map'; select.value=s.map;
      select.setAttribute('aria-label','本局地图');
      select.onchange = () => {$('ink-map').value=select.value; fresh(); $('ink-lobby-map').focus({preventScroll:true});};
      const row=panel.querySelector('.ink-subtitle');
      row.replaceChildren(select, document.createTextNode('4 对 4'));
    }
  }
 }
 if(dead&&running&&$('ink-respawn'))$('ink-respawn').textContent='重生 '+Math.ceil(p.respawn/30);
 const lead=matchFeedback.update(s,running&&!finished);
 const g=groundAt(s,p.x,p.y),msg=watch?'回放':!running||dead||finished?'':lead|| (p.swimming?'潜行 · 补墨':p.refilling?'细流回墨':p.ink<8?'墨量低':g>0&&g!==p.team+1?'敌方墨水 · 减速':left<=10?String(left):left===30?'最后 30 秒':'');if($('ink-toast').textContent!==msg)$('ink-toast').textContent=msg;
}
function input() {
  let {x, y} = move;
  if(keys.has('KeyA') || keys.has('ArrowLeft')) x--;
  if(keys.has('KeyD') || keys.has('ArrowRight')) x++;
  if(keys.has('KeyW') || keys.has('ArrowUp')) y--;
  if(keys.has('KeyS') || keys.has('ArrowDown')) y++;
  const world = inkScreenVector(renderer.view, x, y);
  const player = state().players[0];
  if (aimPoint) {
    const dx = aimPoint.x-player.x, dy = aimPoint.y-player.y;
    if (Math.hypot(dx, dy) > 4) aim = Math.atan2(dy, dx);
  } else if (automatic() && !touchAim && (world.x || world.y)) {
    aim = Math.atan2(world.y, world.x);
  }
  const dive = diving || keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
  return {...world, angle: aim ?? player.angle, fire: (automatic() || firing) && !dive, dive};
}
function frame(now){if(!active)return;const dt=Math.min(.1,(now-last)/1000);last=now;if(running){acc+=dt;while(acc>=R.dt){previous={players:state().players.map(p=>({...p}))};if(watch){const next=reader.next();if(next.done){running=false;replayDone=true;break;}match.state=next.value;}else advanceInk(match,input());acc-=R.dt;if(state().winner!==null){running=false;save();effect(state().winner===0?'victory':'damage');break;}}if(state().tick-lastSave>90){save();lastSave=state().tick;}for(const e of state().events)if(e.id>lastSound){if(state().version===1&&e.type==='fire'&&e.tick%3===0)effect('ink-shot');if(e.type==='splat')effect(e.target===0?'damage':'ink-splat');if(e.type==='hit'&&e.target===0)effect('damage');lastSound=e.id;}}hud();draw();raf=requestAnimationFrame(frame);}
function bindInput() {
  const canvas = $('ink-board');
  function point(e) {
    const f = screenFraction(canvas.getBoundingClientRect(), e, rotatedScreen(canvas));
    return inkWorldPoint(renderer.view, f.x*canvas.clientWidth, f.y*canvas.clientHeight);
  }
  canvas.onpointerdown = e => {
    if (!running || watch || e.pointerType === 'touch' || e.button !== 0) return;
    firing = true;
    aimPoint = point(e);
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  canvas.onpointermove = e => {
    if (e.pointerType !== 'touch' && running && !watch) aimPoint = point(e);
  };
  canvas.onpointerup = canvas.onlostpointercapture = () => { firing = false; };
  canvas.onpointercancel = () => { firing = false; aimPoint = null; };
  canvas.onpointerleave = e => { if (!canvas.hasPointerCapture(e.pointerId)) aimPoint = null; };
  canvas.oncontextmenu = e => e.preventDefault();

  for (const [id, type] of [['ink-move','move'], ['ink-aim','aim'], ['ink-dive','dive']]) {
    const el = $(id);
    const knob = el.querySelector('i');
    const update = e => {
      const origin = pointers.get(e.pointerId);
      if (origin?.type !== type) return;
      if (type === 'dive') {
        diving = true;
        el.setAttribute('aria-pressed','true');
        return;
      }
      const delta = screenDelta(e.clientX-origin.x, e.clientY-origin.y, rotatedScreen(el));
      const distance = Math.hypot(delta.x, delta.y);
      const radius = el.clientWidth * .35;
      const x = distance ? delta.x/distance : 0, y = distance ? delta.y/distance : 0;
      // A small dead zone suppresses thumb jitter. Pushing the rim directly
      // sets a direction; a tap at the centre keeps the current aim.
      const strength = Math.min(1, Math.max(0, (distance-4)/(radius-4)));
      if (type === 'move') move = {x:x*strength, y:y*strength};
      else {
        firing = true;
        aimPoint = null;
        if (strength > 0) {
          touchAim = true;
          const vector = inkScreenVector(renderer.view, x, y);
          aim = Math.atan2(vector.y, vector.x);
        }
      }
      knob.style.transform = `translate(${x*strength*22}px,${y*strength*22}px)`;
    };
    el.onpointerdown = e => {
      if (!running || watch || [...pointers.values()].some(p => p.type === type)) return;
      e.preventDefault();
      const bounds = el.getBoundingClientRect();
      pointers.set(e.pointerId, {type, x:bounds.x+bounds.width/2, y:bounds.y+bounds.height/2});
      el.dataset.held = 'true';
      el.setPointerCapture(e.pointerId);
      update(e);
    };
    el.onpointermove = update;
    const release = e => {
      if (pointers.get(e.pointerId)?.type !== type) return;
      pointers.delete(e.pointerId);
      delete el.dataset.held;
      if (type === 'move') move = {x:0,y:0};
      else if (type === 'aim') { firing = false; touchAim = false; }
      else { diving = false; el.setAttribute('aria-pressed','false'); }
      if (knob) knob.style.transform = '';
    };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = release;
  }
}
window.addEventListener('keydown',e=>{if(!active||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea,dialog,[data-screen-settings]'))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'].includes(e.code)){e.preventDefault();if(running&&!watch)keys.add(e.code);}if(e.code==='Escape'&&running)pause();});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{if(active)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)pause();});window.addEventListener('pagehide',save);window.addEventListener('glimmer-screen-pause',()=>{if(active)pause();});window.addEventListener('glimmer-screen-layout',()=>{if(active){clearControls();draw();}});
export function watchInk(record){replayInk(record);closeInk();active=true;watch=structuredClone(record);reader=playbackInk(watch);match=beginInk(record.config);match.state=reader.next().value;running=false;replayDone=false;previous=null;aim=null;lastSound=0;document.body.classList.add('ink-mode');mount();last=performance.now();raf=requestAnimationFrame(frame);}

export function inkNotice(message){if(active&&!running){const target=root().querySelector('.ink-subtitle');if(target)target.textContent=message;}}
