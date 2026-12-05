import {runCamera} from './spirit-camera.mjs';
import cover from '../assets/spirit/cove.webp';
import {advance,aimAt,aimedAtTarget,atReceiver,cancelCast,charge,createEncounter,encounters,nextUndiscovered,sealable,spellNames,readJournal,releaseCast,setArenaSize,startCast} from '../src/spirit.mjs';
import {handPose,previewPoint,SpellHand} from '../src/spirit-gesture.mjs';
import {paintField,specimen} from './spirit-art.mjs';
import {localGameStorage} from './storage.mjs';
const journalKey='spirit-journal-v1';
const $=id=>document.getElementById(id);
const sound=key=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:'spirit-'+key}));
const template='<div class="spirit-field"><video id="spirit-video" muted playsinline hidden></video>'+
  '<canvas id="spirit-field" tabindex="0" aria-label="寻灵场地。按住拖动，松手施法。键盘方向键瞄准，空格蓄力，数字键选择下方的法术。"></canvas>'+
  '<header class="spirit-head"><div class="spirit-place"><span aria-hidden="true">✦</span><h1 id="spirit-location"></h1></div>'+
  '<div class="spirit-controls"><div class="spirit-tools"><button id="spirit-camera" aria-pressed="false">开启手势</button><button id="spirit-log" aria-haspopup="dialog">图鉴 <b id="spirit-count"></b></button></div><small id="spirit-camera-status" role="status" hidden></small></div></header>'+
  '<div class="spirit-dock"><p id="spirit-hint" role="status"></p><div class="spirit-spells" role="group" aria-label="选择法术">'+
  '<button data-spell="gravity" aria-pressed="true"><i aria-hidden="true">✧</i><span>引星</span><small>聚石</small></button>'+
  '<button data-spell="ember" aria-pressed="false"><i aria-hidden="true">☄</i><span>流火</span><small>破藤</small></button>'+
  '<button data-spell="frost" hidden aria-pressed="false"><i aria-hidden="true">❄</i><span>凝霜</span><small>定身</small></button>'+
  '<button data-spell="arc" hidden aria-pressed="false"><i aria-hidden="true">ϟ</i><span>引雷</span><small>连灯</small></button></div></div>'+
  '<section id="spirit-result" hidden aria-label="寻灵结果"><canvas width="164" height="164" aria-hidden="true"></canvas>'+
  '<small id="spirit-award"></small><h2 id="spirit-found"></h2><button id="spirit-next"></button></section></div>'+
  '<aside class="spirit-settings"></aside><dialog id="spirit-journal"><header><h2>寻灵图鉴</h2><button id="spirit-log-close" aria-label="关闭图鉴">×</button></header><div class="spirit-pages"></div></dialog>';
let session=null;
function loadStamps(){try{return readJournal(localGameStorage.getItem(journalKey));}catch{return [];}}
export function openGame(){
  closeGame();
  const root=$('spirit');root.innerHTML=template;
  const field=root.querySelector('.spirit-field'),canvas=$('spirit-field'),video=$('spirit-video'),ctx=canvas.getContext('2d');
  field.style.backgroundImage='url("'+cover+'")';
  const events=new AbortController(),listen=(target,name,handler,opts={})=>target.addEventListener(name,handler,{...opts,signal:events.signal});
  let stamps=loadStamps(),g=createEncounter(nextUndiscovered(stamps)),owner=null,hover=false,
    cam=null,cameraMode='off',lastFrame=0,hand=null,frame=0,previousTime=0,w=1,h=1,lastMessage='',messageUntil=0,
    handVisible=false,readySound=false,firstAward=false;
  const memory=new Map();let cameraError='',cameraDetail='',castFeedback='',feedbackUntil=0,playAction=null;
  const gesture=new SpellHand(),journal=$('spirit-journal'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const result=$('spirit-result'),hint=$('spirit-hint'),cameraButton=$('spirit-camera');
  const obscured=()=>journal.open || document.body.classList.contains('screen-settings-open') || !$('screen-games').hidden;
  function sync(){
    root.dataset.phase=g.phase;root.dataset.covered=String(g.covered);root.dataset.spell=g.spell;
    root.dataset.sealed=String(g.sealed);root.dataset.frozen=String(g.frozenUntil>g.time);root.dataset.encounter=String(g.index+1);
    root.dataset.camera=cameraMode;root.dataset.hand=String(handVisible);
    $('spirit-location').textContent=encounters[g.index].name;$('spirit-count').textContent=stamps.length+'/'+encounters.length;
    for(const b of root.querySelectorAll('[data-spell]')){b.hidden=!encounters[g.index].spells.includes(b.dataset.spell);b.setAttribute('aria-pressed',String(b.dataset.spell===g.spell));}
    syncCamera();
    result.hidden=g.phase!=='caught';field.classList.toggle('spirit-finished',g.phase==='caught');
    updateHint();
  }
  function syncCamera(){
    const isOn=cameraMode!=='off';
    cameraButton.setAttribute('aria-pressed',String(isOn));
    const off=cameraError?'重试手势':'开启手势';
    const labels={off,permission:'等待授权 ×',video:'开启取景 ×',play:'点亮取景',download:'取消加载',starting:'取消加载',compatible:'取消加载',live:'关闭手势'};
    cameraButton.textContent=labels[cameraMode];
    video.hidden=!isOn||cameraMode==='permission';
    let text=cameraError;
    if(cameraMode==='download')text='下载手势 '+cameraDetail+'%';
    if(cameraMode==='starting')text='正在启动识别';
    if(cameraMode==='compatible')text='正在启用兼容识别';
    if(cameraMode==='play')text='点亮取景后继续';
    if(cameraMode==='live'){
      if(g.time<feedbackUntil)text=castFeedback;
      else if(owner==='hand'&&g.cast)text={gravity:'捏合 · 引星',ember:'握拳 · 流火',frost:'双指 · 凝霜',arc:'食指 · 引雷'}[g.cast.spell];
      else text=gesture.armed?'张掌就绪':handVisible?'已看到手 · 张开手掌':'举起手掌';
    }
    const label=$('spirit-camera-status');
    if(label.textContent!==text)label.textContent=text;
    label.hidden=!text;
  }
  function updateHint(){
    let label='';
    if(lastMessage && g.time<messageUntil)label=lastMessage;
    else if(g.phase==='revealing')label='灵印正在凝成';
    else if(g.phase==='caught')label='';
    else if(cameraMode==='live'&&!gesture.armed&&!gesture.held)label=handVisible?'张开手掌，点亮指尖':'向镜头张开手掌';
    else if(g.cast){
      if(g.cast.spell==='arc')label=!g.cast.connected?'从亮灯引出电弧':atReceiver(g)&&charge(g)>=.68?'松手点亮双灯':'沿电弧划到暗灯';
      else if(charge(g)<.68)label='蓄力中…';
      else if(g.cast.spell==='ember')label='松开放出流火';
      else if(g.cast.spell==='frost')label='对准小灵，松手凝霜';
      else label=aimedAtTarget(g)&&sealable(g)?'已锁定 · 松手收服':'把光圈移到小灵身上';
    }
    else if(g.sealed)label=cameraMode==='live'?'伸出食指，从亮灯划到暗灯再张掌':'按住亮灯，划到暗灯松手';
    else if(encounters[g.index].tide&&g.frozenUntil<=g.time)label=cameraMode==='live'?'伸两指瞄准小灵，张掌凝霜':'用凝霜抓住穿浪的小灵';
    else if(g.covered)label=cameraMode==='live'?'对准藤巢 · 握拳再张开':'按住藤巢，松手放出流火';
    else if(g.spell==='ember'&&cameraMode!=='live')label='流火可让小灵停步';
    else label=cameraMode==='live'?'捏合拇指与食指，套住小灵再松手':'按住小灵，等光圈亮起再松手';
    if(hint.textContent!==label)hint.textContent=label;
  }
  function message(text,duration=1.6){lastMessage=text;messageUntil=g.time+duration;updateHint();}
  function drawStamp(el,i,earned){
    const c=el.getContext('2d'),v=el.width,half=v/2;c.clearRect(0,0,v,v);
    c.save();c.translate(half,half);
    const fill=c.createRadialGradient(-v*.10,-v*.12,0,0,0,v*.46);
    fill.addColorStop(0,earned?['#698b79','#9d7455','#51899c','#91729d'][i]:'#526260');fill.addColorStop(1,earned?'#314c48':'#394d4a');
    c.fillStyle=fill;c.strokeStyle=earned?'#e7c68e':'#7a8981';c.lineWidth=v*.016;
    c.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/8;c[j?'lineTo':'moveTo'](Math.cos(a)*v*.46,Math.sin(a)*v*.46);}c.closePath();c.fill();c.stroke();
    if(earned)specimen(c,0,v*.05,v*.268,i,1,'idle',true);
    else {c.fillStyle='#a6b3a9';c.font='32px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText('?',0,0);}
    c.restore();
  }
  function log(){
    stopCast();
    const pages=journal.querySelector('.spirit-pages');pages.replaceChildren();
    encounters.forEach((e,i)=>{
      const earned=stamps.includes(i),entry=document.createElement('button'),icon=document.createElement('canvas'),
        name=document.createElement('b'),where=document.createElement('small');
      icon.width=icon.height=128;icon.setAttribute('aria-hidden','true');drawStamp(icon,i,earned);
      name.textContent=earned?e.spirit:'未发现';where.textContent=e.name;entry.append(icon,name,where);pages.append(entry);
      entry.disabled=!earned&&i!==nextUndiscovered(stamps);
      entry.setAttribute('aria-label',(earned?'重访':'前往')+e.name);
      entry.onclick=()=>{journal.close();enterEncounter(i);};
    });
    journal.showModal();
  }
  function finishFx(event){
    if(!event)return;
    if(event==='stamp'){
      firstAward=!stamps.includes(g.index);
      if(firstAward){
        stamps=[...new Set([...loadStamps(),...stamps,g.index])];
        try{localGameStorage.setItem(journalKey,JSON.stringify(stamps));}catch{/* Remains available this visit. */}
      }
      $('spirit-award').textContent=(firstAward?'已收录 · ':'已重逢 · ')+encounters[g.index].stamp;
      $('spirit-found').textContent=encounters[g.index].spirit;
      $('spirit-next').textContent=encounters[g.index].next;
      drawStamp(result.querySelector('canvas'),g.index,true);sound('stamp');
    }else{
      const cue={fizzle:'miss',blocked:'miss',miss:'miss',launch:'launch',flare:'flare',bloom:'bloom',capture:'capture',frozen:'frozen',linked:'linked',unlinked:'miss',iceMiss:'miss',slipped:'miss',sealed:'miss',thaw:'thaw'}[event];if(cue)sound(cue);
      const msg={fizzle:'再多蓄一点力',blocked:'藤蔓缠住了灵印 · 用流火',miss:'擦肩而过，再试一次',bloom:'藤蔓散开了 · 用引星收服',flare:'余烬落地',frozen:'冻住了！用引星收服',thaw:'冰融了，再用凝霜',iceMiss:'霜花落空，再追上它',slipped:'小灵潜入潮水，先用凝霜',sealed:'先连通两盏雷灯',unlinked:'从亮灯划到暗灯再松手',linked:'双灯已亮！用凝霜截住弦铃'};
      if(msg[event])message(msg[event],event==='bloom'?2:1.4);
      else lastMessage='';
    }
    sync();
  }
  function cast(spell,point,source){
    if(owner!==null || obscured())return;
    if(startCast(g,spell,point)){owner=source;lastMessage='';readySound=false;sound({gravity:'gather',ember:'ignite',frost:'chill',arc:'spark'}[spell]);sync();}
  }
  function stopCast(){cancelCast(g);owner=null;readySound=false;gesture.reset();hand=null;}
  function release(source,point){
    if(owner!==source)return;if(point)aimAt(g,point);owner=null;finishFx(releaseCast(g));
  }
  function choose(spell){
    if(g.phase!=='roaming'||g.flight||!encounters[g.index].spells.includes(spell))return;
    stopCast();g.spell=spell;lastMessage='';sync();
  }
  function localPoint(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};}
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0||!e.isPrimary || owner!==null)return;e.preventDefault();canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);hover=true;cast(g.spell,localPoint(e),e.pointerId);
  });
  listen(canvas,'pointermove',e=>{
    if(owner===e.pointerId || owner===null && e.pointerType==='mouse' && !handVisible){hover=true;aimAt(g,localPoint(e));}
  });
  listen(canvas,'pointerup',e=>{
    const p=localPoint(e);if(owner===e.pointerId && (p.x<0||p.x>1||p.y<0||p.y>1))stopCast();else release(e.pointerId,p);
    if(e.pointerType!=='mouse')hover=false;
  });
  for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,e=>{if(owner===e.pointerId)stopCast();});
  listen(canvas,'pointerleave',()=>{if(owner===null&&!handVisible)hover=false;});
  listen(canvas,'keydown',e=>{
    const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(arrows[e.key] && (owner===null||owner==='key')){e.preventDefault();const [dx,dy]=arrows[e.key],u=Math.min(w,h);aimAt(g,{x:g.aim.x+dx*.029*u/w,y:g.aim.y+dy*.029*u/h});hover=true;}
    else if(e.code==='Space'){e.preventDefault();if(!e.repeat)cast(g.spell,g.aim,'key');}
    else if(/^[1-3]$/.test(e.key))choose(encounters[g.index].spells[Number(e.key)-1]);
  });
  listen(canvas,'keyup',e=>{if(e.code==='Space'){e.preventDefault();release('key');}});
  listen(canvas,'blur',()=>{if(owner==='key')stopCast();});
  for(const b of root.querySelectorAll('[data-spell]'))listen(b,'click',()=>choose(b.dataset.spell));
  listen($('spirit-log'),'click',log);listen($('spirit-log-close'),'click',()=>journal.close());
  function enterEncounter(index){
    stopCast();g=createEncounter(index);setArenaSize(g,w,h);lastMessage='';feedbackUntil=0;hover=false;sync();canvas.focus({preventScroll:true});
  }
  listen($('spirit-next'),'click',()=>enterEncounter((g.index+1)%encounters.length));
  function stopCamera(){
    cam?.abort();cam=null;playAction=null;cameraMode='off';cameraDetail='';handVisible=false;lastFrame=0;feedbackUntil=0;
    if(owner==='hand')stopCast();gesture.reset();hand=null;hover=false;sync();
  }
  function acceptHand(raw,now,vw,vh){
    lastFrame=now;
    if(obscured() || owner!==null&&owner!=='hand' || g.phase!=='roaming'){gesture.reset();return;}
    const pose=handPose(raw,vw,vh);
    const toField=p=>previewPoint(p,vw,vh,w,h);
    // Ignore hands cropped out of the mirrored video, even if the model still sees them.
    const palm=pose&&toField(pose.palm),visible=palm&&palm.x>=-.04&&palm.x<=1.04&&palm.y>=-.04&&palm.y<=1.04;
    const action=gesture.sample(visible?pose:null,now,encounters[g.index].spells);
    handVisible=!!visible;root.dataset.hand=String(handVisible);
    if(action.kind==='absent'||action.kind==='cancel'){if(owner==='hand')stopCast();hand=null;hover=false;}
    if(action.point){
      const target=toField(action.point);
      if(target.x<-.06||target.x>1.06||target.y<-.06||target.y>1.06){if(owner==='hand')stopCast();gesture.reset();hand=null;hover=false;return;}
      const alpha=hand?.point ? .72 : 1;
      const last=hand?.point||target;
      const point={x:last.x+(target.x-last.x)*alpha,y:last.y+(target.y-last.y)*alpha};
      hand={point,open:!!pose?.open};hover=true;
      if(action.kind==='start')cast(action.spell,point,'hand');
      else if(action.kind==='release'&&owner==='hand'){
        const charged=charge(g)>=.68;
        castFeedback=charged?(spellNames[g.spell]+'已释放'):'蓄力太短';
        feedbackUntil=g.time+1.35;release('hand',point);
      }
      else aimAt(g,point);
    }
    updateHint();syncCamera();
  }
  listen(cameraButton,'click',async()=>{
    if(playAction){const play=playAction;playAction=null;play();return;}
    if(cam){stopCamera();return;}
    const controller=new AbortController();cam=controller;cameraMode='permission';cameraError='';lastMessage='';sync();
    try{
      await runCamera(video,controller.signal,{
        memory,points:acceptHand,status:(mode,detail='')=>{
          if(cam!==controller)return;
          if(mode==='compatible'){if(owner==='hand')stopCast();gesture.reset();handVisible=false;hand=null;}
          cameraMode=mode;cameraDetail=detail;root.dataset.camera=mode;
          if(mode==='live')root.dataset.recognizer=detail;
          syncCamera();
        },
        resumeVideo:()=>new Promise((resolve,reject)=>{playAction=()=>video.play().then(resolve,reject);})
      });
    }catch(e){
      if(cam===controller&&!controller.signal.aborted){cameraError=e.message;stopCamera();}
    }
  });
  function resize(){
    const rect=canvas.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);
    const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);setArenaSize(g,w,h);
  }
  function tick(now){
    const dt=previousTime?Math.min(.10,(now-previousTime)/1000):0;previousTime=now;
    if(cameraMode==='live'&&feedbackUntil&&g.time>=feedbackUntil){feedbackUntil=0;syncCamera();}
    if(!obscured()){
      finishFx(advance(g,dt));
      if(lastFrame && now-lastFrame>420 && (handVisible||owner==='hand')){
        if(owner==='hand')stopCast();gesture.reset();handVisible=false;root.dataset.hand='false';hand=null;hover=false;syncCamera();
      }
      if(g.cast && !readySound&&charge(g)>=.68){readySound=true;sound('ready');}
      updateHint();
    }
    paintField(ctx,g,w,h,{live:cameraMode==='live',hover,hand,reduced:reduced.matches});frame=requestAnimationFrame(tick);
  }
  function suspend(){stopCast();if(cam)stopCamera();previousTime=0;}
  listen(window,'glimmer-screen-pause',stopCast);
  listen(window,'pagehide',suspend);
  listen(window,'blur',()=>{if(owner!==null)stopCast();});
  listen(document,'visibilitychange',()=>{if(document.hidden){if(cameraMode==='permission'){stopCast();previousTime=0;}else suspend();cancelAnimationFrame(frame);}else{previousTime=0;cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);}});
  const observer=new ResizeObserver(resize);observer.observe(canvas);sync();resize();frame=requestAnimationFrame(tick);
  session={close(){events.abort();stopCamera();cancelAnimationFrame(frame);observer.disconnect();memory.clear();if(journal.open)journal.close();root.replaceChildren();},playing:()=>g.hasInteracted&&!journal.open&&g.phase!=='caught'};
}
export function closeGame(){session?.close();session=null;}
export const musicActive=()=>!!session?.playing();
