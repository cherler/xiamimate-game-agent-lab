import {RhythmFeedback} from './rhythm-feedback.mjs';
import {SONGS} from '../src/rhythm-music.mjs';
import {createRhythm,advanceRhythm,pressRhythm,releaseRhythm,rhythmAccuracy,RHYTHM_JUDGMENTS,sealRhythm,replayRhythm} from '../src/rhythm.mjs';
import {RhythmAudio} from './rhythm-audio.mjs';
import {drawRhythm,LANE_COLORS,RHYTHM_KEYS} from './rhythm-view.mjs';
import {localGameStorage as storage} from './storage.mjs';
const root=()=>document.getElementById('dance'),music=new RhythmAudio();
let musicError='',feedbackLog=new RhythmFeedback(),hitSounds=false;try{hitSounds=storage.getItem('rhythm-hit-sounds')==='true';}catch{}
function receive(next){const completed=feedbackLog.capture(state,next);state=next;if(hitSounds&&running&&!watch)for(const f of completed)if(f.kind!=='miss'||f.reason==='松手太早')window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:f.kind==='miss'?'rhythm-break':state.notes[f.id].duration?'rhythm-hold':'rhythm-hit'}));}
let active=false,running=false,pending=false,generation=0,raf=0,state=null,options={song:'bay',difficulty:'practice',offset:0},recordOptions=null,inputs=[],watch=null,cursor=0,saved=false,lead=2100,resumeReleaseAt=null;
let friend=null,soloSnapshot=null;
const sources=new Map();
try{options.offset=Math.max(-150,Math.min(150,Number(storage.getItem('rhythm-offset'))||0));}catch{}
const observer=new ResizeObserver(()=>{const canvas=root().querySelector('canvas');if(!canvas)return;const d=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);paint();});
function best(){try{return JSON.parse(storage.getItem((state?.version===1?'rhythm-best-':'rhythm2-best-')+options.song+'-'+options.difficulty));}catch{return null;}}
function fresh(){replayReturn=null;feedbackLog=new RhythmFeedback();music.stop();running=false;pending=false;generation++;sources.clear();watch=null;inputs=[];cursor=0;saved=false;recordOptions={...options,seed:41003,musicMix:'sections'};state=createRhythm(recordOptions);render();}
let replayReturn=null;
function captureSolo(){return {state,options:{...options},recordOptions,inputs,watch,cursor,saved,feedbackLog,lead,musicError};}
function restoreSolo(savedMatch){({state,options,recordOptions,inputs,watch,cursor,saved,feedbackLog,lead,musicError}=savedMatch);}
export function openDance(){active=true;document.body.classList.add('motion-mode','rhythm-mode');window.scrollTo(0,0);if(!state)fresh();else render();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);}
export function closeDance(){if(active&&running)pause();generation++;pending=false;active=false;music.stop();sources.clear();observer.disconnect();cancelAnimationFrame(raf);document.body.classList.remove('motion-mode','rhythm-mode');if(watch&&replayReturn){restoreSolo(replayReturn);replayReturn=null;}}
export function watchDance(record){replayRhythm(record);closeDance();replayReturn=captureSolo();feedbackLog=new RhythmFeedback();musicError='';recordOptions=record.options;state=createRhythm({...record.options,version:record.format==='rhythm-1'?1:2});options={song:state.song,difficulty:state.difficulty,offset:state.offset};inputs=[];watch=record;cursor=0;saved=true;openDance();}
async function start(){if(friend){await friend.ready();return;}await startLocal();}
async function startLocal(){if(pending)return;musicError='';if(state.phase==='finished')fresh();pending=true;const token=++generation;paint();
 try{if(!state.time)window.dispatchEvent(new CustomEvent('glimmer-enable-sound'));const ready=await music.play(SONGS[state.song],state.time,{version:state.version,difficulty:state.difficulty,mix:recordOptions?.musicMix});if(!ready||!active||token!==generation)return;running=true;resumeReleaseAt=state.held.some(Boolean)&&!watch?state.time+180:null;if(!music.context)root().querySelector('#rhythm-notice').textContent='当前浏览器无音频输出，已进入静音练习。';}
 catch{music.stop();musicError='音乐未能加载，请再次点击开始';root().querySelector('#rhythm-notice').textContent=musicError;}
 finally{if(token===generation){pending=false;paint();}}
}
function event(type,lane,time=music.elapsed()){if(!running||watch)return;inputs.push({type,lane,time});receive(type==='down'?pressRhythm(state,lane,time):releaseRhythm(state,lane,time));}
function pause(){if(friend){friend.pause();return;}pauseLocal();}
function pauseLocal(){if(!running)return;const time=music.elapsed();sources.clear();tick(time);music.stop();running=false;paint();}
function down(source,lane){if(!running||watch||sources.has(source))return;const already=[...sources.values()].includes(lane);sources.set(source,lane);if(!already)event('down',lane);paint();}
function up(source){if(!sources.has(source))return;const lane=sources.get(source);sources.delete(source);if(![...sources.values()].includes(lane))event('up',lane);paint();}
function tick(time){
 if(watch){const end=Math.min(time,watch.end.time);while(watch.inputs[cursor]?.time<=end){const e=watch.inputs[cursor++];receive(e.type==='down'?pressRhythm(state,e.lane,e.time):releaseRhythm(state,e.lane,e.time));}receive(advanceRhythm(state,end));if(end===watch.end.time){running=false;music.stop();}}
 else receive(advanceRhythm(state,time));
 if(state.phase==='finished'){running=false;music.stop();sources.clear();if(!saved&&!watch&&!friend){saved=true;const previous=best();if(!previous||previous.score<state.players[0].score)try{storage.setItem((state?.version===1?'rhythm-best-':'rhythm2-best-')+options.song+'-'+options.difficulty,JSON.stringify({score:state.players[0].score,accuracy:rhythmAccuracy(state.players[0])}));}catch{}}}
}
function render(){if(!active)return;observer.disconnect();const b=best();root().innerHTML=`<div class="motion-top"><div><h1>微光舞台</h1><span>四轨音符</span></div><div><button id="rhythm-pause" class="quiet">暂停</button><button id="rhythm-reset" class="quiet">重新选曲</button></div></div><div class="rhythm-layout"><div class="rhythm-cabinet"><div class="rhythm-scoreboard"><div><span>你</span><b id="rhythm-score">0</b></div><div class="rhythm-song"><b>${SONGS[options.song].name}</b><span>${SONGS[options.song].bpm} BPM</span></div><div><span>对手</span><b id="rhythm-ai-score">0</b></div></div><progress id="rhythm-progress" max="1" value="0" aria-label="歌曲进度"></progress><div class="rhythm-field"><canvas id="rhythm-canvas" aria-label="四条下落音轨"></canvas><div class="rhythm-lane-inputs">${RHYTHM_KEYS.map((key,lane)=>`<button data-rhythm-lane="${lane}" aria-label="第 ${lane+1} 轨，${key} 键" style="--lane-color:${LANE_COLORS[lane]}"><span>${key}</span><em class="rhythm-lane-feedback" aria-live="polite" data-lane-feedback="${lane}"></em></button>`).join('')}</div><div class="rhythm-feedback"><b id="rhythm-combo"></b></div><div id="rhythm-overlay" class="motion-overlay"></div></div></div><aside class="rhythm-side"><div class="rhythm-album" aria-hidden="true"><i></i><i></i><i></i><i></i></div><h2>${SONGS[options.song].name}</h2><p>音符到亮线，点对应轨道</p><div class="rhythm-symbols"><span><i class="tap-symbol"></i>点一下</span><span><i class="hold-symbol"></i>按住长条</span></div><div class="rhythm-stats"><span>准确率<strong id="rhythm-accuracy">100%</strong></span><span>最长连击<strong id="rhythm-best-combo">0</strong></span></div><p>${b?'本地最佳 '+b.score.toLocaleString()+' 分':SONGS[options.song].description}</p></aside></div><div class="motion-options rhythm-options"><label>歌曲<select id="rhythm-song">${Object.values(SONGS).map(s=>`<option value="${s.id}" ${s.id===options.song?'selected':''}>${s.name}${s.id==='street'?' · 点按':s.id==='raspberry'?' · 长按':''}</option>`).join('')}</select></label><label>谱面<select id="rhythm-level"><option value="practice" ${options.difficulty==='practice'?'selected':''}>入门</option><option value="standard" ${options.difficulty==='standard'?'selected':''}>挑战</option></select></label><label>落速<select id="rhythm-speed"><option value="2100" ${lead===2100?'selected':''}>舒缓</option><option value="1500" ${lead===1500?'selected':''}>明快</option></select></label><label>击键音<input id="rhythm-hit-sounds" type="checkbox" ${hitSounds?'checked':''}></label><details class="dance-offset"><summary>节拍校准</summary><label>按键偏早调负值，偏晚调正值<input id="rhythm-offset" type="range" min="-150" max="150" step="10" value="${options.offset}" aria-label="节拍校准毫秒"></label><output id="rhythm-offset-value">${options.offset} ms</output></details><button id="rhythm-export" class="quiet">导出回放</button></div><p id="rhythm-notice" class="motion-notice" role="status"></p>`;
 root().querySelector('#rhythm-pause').onclick=()=>running?pause():start();root().querySelector('#rhythm-reset').onclick=()=>friend?friend.rematch():fresh();
 root().querySelector('#rhythm-song').onchange=e=>{options.song=e.target.value;fresh();};root().querySelector('#rhythm-level').onchange=e=>{options.difficulty=e.target.value;fresh();};root().querySelector('#rhythm-speed').onchange=e=>{lead=Number(e.target.value);};
 root().querySelector('#rhythm-hit-sounds').onchange=e=>{hitSounds=e.target.checked;storage.setItem('rhythm-hit-sounds',String(hitSounds));};
 root().querySelector('#rhythm-offset').oninput=e=>{options.offset=Number(e.target.value);root().querySelector('#rhythm-offset-value').textContent=options.offset+' ms';try{storage.setItem('rhythm-offset',String(options.offset));}catch{}if(!state.time){state.offset=options.offset;recordOptions.offset=options.offset;}};
 root().querySelectorAll('[data-rhythm-lane]').forEach(button=>{const lane=Number(button.dataset.rhythmLane);button.onpointerdown=e=>{e.preventDefault();if(!running||watch)return;button.setPointerCapture(e.pointerId);down('pointer-'+e.pointerId,lane);};button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>up('pointer-'+e.pointerId);button.onclick=e=>{if(e.detail===0){down('accessible-'+lane,lane);up('accessible-'+lane);}};});
 root().querySelector('#rhythm-export').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(watch||sealRhythm(recordOptions,inputs,state))],{type:'application/json'}));a.href=url;a.download='glimmer-rhythm-'+state.song+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 observer.observe(root().querySelector('canvas'));paint();
}
function frame(){if(!active)return;if(running&&!document.hidden){const time=music.elapsed();if(resumeReleaseAt!==null&&time>=resumeReleaseAt){for(let lane=0;lane<4;lane++)if(state.held[lane]&&![...sources.values()].includes(lane))event('up',lane,time);resumeReleaseAt=null;}tick(time);}paint();raf=requestAnimationFrame(frame);}
function lessonButton(song,label){
 if(watch||friend)return '';
 return `<button type="button" class="rhythm-lesson" data-song-lesson="${song}" aria-label="选择${label}入门谱" aria-pressed="${state.song===song&&state.difficulty==='practice'}" ${pending?'disabled':''}>${label}</button>`;
}
function paint(){if(!active||!state)return;const $=id=>root().querySelector('#rhythm-'+id);if(!$('canvas'))return;
 drawRhythm($('canvas'),state,{lead,idle:state.time===0,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});const p=state.players[0],ai=friend?{score:friend.opponent()?.score||0}:state.players[1];
 $('score').textContent=p.score.toLocaleString();$('ai-score').textContent=ai.score.toLocaleString();$('progress').value=state.time/state.duration;$('accuracy').textContent=rhythmAccuracy(p)+'%';$('best-combo').textContent=p.bestCombo;$('combo').textContent=p.combo>1?p.combo+' 连击':'';
 $('pause').textContent=pending?'准备音乐…':running?'暂停':'继续';$('pause').disabled=pending||!state.time||state.phase==='finished'||!!watch&&state.time>=watch.end.time;$('export').disabled=!state.time||pending||!!friend;$('reset').disabled=!!friend;
 for(const id of ['song','level'])$(id).disabled=running||pending||!!watch||!!friend;$('offset').disabled=state.time>0||pending;
 root().querySelectorAll('[data-rhythm-lane]').forEach((b,i)=>{b.setAttribute('aria-pressed',String(state.held[i]));b.classList.toggle('holding-note',!!state.holds[i]);});
 root().querySelectorAll('[data-lane-feedback]').forEach((node,i)=>{const f=feedbackLog.lanes[i],live=f&&state.time-f.at<650;node.textContent=live?(f.reason==='松手太早'?'松早了':f.kind==='hold'?'按住':f.kind==='miss'?'Miss':RHYTHM_JUDGMENTS[f.kind]?.name||'等亮线'):'';node.dataset.kind=f?.kind||'';});
 const overlay=$('overlay'),intro=4*60000/SONGS[state.song].bpm;let content='';
 if(state.phase==='finished'){const timing=feedbackLog.summary(state.offset);const accuracy=rhythmAccuracy(p),grade=accuracy>=95?'S':accuracy>=80?'A':accuracy>=60?'B':'C';content=`<b>${p.score===ai.score?'平分秋色':p.score>ai.score?'你赢了':'对手领先'} <em>${grade}</em></b><span>${p.score.toLocaleString()} 分 · 准确率 ${accuracy}%</span><div class="dance-results">${Object.entries(p.counts).map(([k,n])=>`<span>${RHYTHM_JUDGMENTS[k].name}<b>${n}</b></span>`).join('')}</div><span>最长连击 ${p.bestCombo}${p.counts.miss===0?' · 全连！':''}</span><div class="rhythm-timing-summary"><span>偏早 <b>${timing.early}</b></span><span>准点 <b>${timing.onTime}</b></span><span>偏晚 <b>${timing.late}</b></span></div>${timing.earlyRelease?`<small>长条松早 ${timing.earlyRelease} 次</small>`:''}${!watch&&timing.suggested!==null&&timing.suggested!==state.offset?`<button id="rhythm-calibrate" class="quiet">试用校准 ${timing.suggested>0?'+':''}${timing.suggested} ms</button>`:''}<button id="rhythm-go" class="primary">再奏一曲</button>`;}
 else if(watch&&!running&&state.time>=watch.end.time)content='<b>回放结束</b><button id="rhythm-replay-again" class="primary">再看一次</button>';
 else if(!running)content=state.time===0?`<b>${SONGS[state.song].name}</b><div class="rhythm-note-demo" aria-label="短音符到线时点按，长音符到线时按住"><div><i class="demo-note"></i><em></em><span>点按</span>${lessonButton("street","晴日街角")}</div><div><i class="demo-note long"></i><em></em><span>按住</span>${lessonButton("raspberry","果酱律动")}</div></div><button id="rhythm-go" class="primary" ${pending?'disabled':''}>${pending?'准备音乐…':watch?'播放回放':'演奏'}</button>`:`<b>已暂停</b><button id="rhythm-go" class="primary" ${pending?'disabled':''}>${pending?'准备音乐…':'继续'}</button>`;
 else if(state.time<intro-600)content=`<b class="motion-count">${Math.min(4,Math.floor(state.time/(intro/4))+1)}</b><span></span>`;
 if(musicError&&!running)content='<span role="status">'+musicError+'</span>'+content;
 if(friend){content=friend.overlay(content);friend.decorate(root());}
 overlay.hidden=!content;overlay.classList.toggle('counting',running);if(overlay.dataset.content!==content){overlay.innerHTML=content;overlay.dataset.content=content;
  for(const lesson of overlay.querySelectorAll('[data-song-lesson]')){
   lesson.onclick=()=>{options.song=lesson.dataset.songLesson;options.difficulty='practice';fresh();};
  }
  const calibrate=$('calibrate');if(calibrate)calibrate.onclick=()=>{options.offset=feedbackLog.summary(state.offset).suggested;storage.setItem('rhythm-offset',String(options.offset));fresh();};const go=$('go');if(go)go.onclick=start;const again=$('replay-again');if(again)again.onclick=()=>{feedbackLog=new RhythmFeedback();state=createRhythm({...watch.options,version:watch.format==='rhythm-1'?1:2});cursor=0;start();};}
}
const keyMap={KeyD:0,KeyF:1,KeyJ:2,KeyK:3,ArrowLeft:0,ArrowUp:1,ArrowDown:2,ArrowRight:3};
window.addEventListener('keydown',e=>{if(!active||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea'))return;if(e.code==='Escape'){if(!e.repeat){e.preventDefault();if(running)pause();else if(state.time)start();}return;}if(keyMap[e.code]!==undefined&&running){e.preventDefault();if(!e.repeat)down('key-'+e.code,keyMap[e.code]);}});
window.addEventListener('keyup',e=>{if(active&&keyMap[e.code]!==undefined)up('key-'+e.code);});
window.addEventListener('glimmer-sound',e=>music.mute(!e.detail));window.addEventListener('glimmer-music-volume',e=>music.setVolume(e.detail));window.addEventListener('blur',()=>{if(active)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)pause();});

window.addEventListener('glimmer-screen-pause',()=>{if(active){if(pending){generation++;pending=false;music.stop();}pause();sources.clear();paint();}});

export const danceFriendAdapter = {
 options: () => ({song:options.song,difficulty:options.difficulty}),
 enter(config,hooks,resume) {
  if(!friend)soloSnapshot=captureSolo();
  friend=hooks;music.stop();options={...options,song:config.song,difficulty:config.difficulty};
  recordOptions={...config,offset:options.offset,musicMix:'sections'};state=resume?.state||createRhythm(recordOptions);
  inputs=resume?.inputs||[];watch=null;cursor=0;saved=true;feedbackLog=new RhythmFeedback();
  running=false;pending=false;generation++;sources.clear();render();
 },
 async prepare() {
  // Unlock and fetch the selected song in the player's own Ready gesture.
  const preparation=++generation;
  const loaded=await music.play(SONGS[state.song],state.time,{version:state.version,difficulty:state.difficulty,mix:recordOptions?.musicMix});
  if(preparation!==generation)return;
  music.stop();
  if(!loaded)throw Error('音乐准备未完成，请再点准备');
 },
 start: startLocal,
 pause: pauseLocal,
 progress: () => ({seq:Math.floor(state.time),time:state.time/1000,distance:0,score:state.players[0].score,done:state.phase==='finished',finishTime:null}),
 snapshot: () => ({state,inputs}),
 paint,
 leave() {
  friend=null;music.stop();running=false;pending=false;generation++;sources.clear();
  if(soloSnapshot)restoreSolo(soloSnapshot);
  soloSnapshot=null;render();
 }
};

export {openDance as openGame, closeDance as closeGame, watchDance as watchGame, replayRhythm as validateReplay, danceFriendAdapter as raceAdapter};
