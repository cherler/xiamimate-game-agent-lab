import {runCamera} from './spirit-camera.mjs';
import {createRealScene} from './spirit-reality.mjs';
import {stageTransform,toStage} from '../src/spirit-tracking.mjs';
import cover from '../assets/spirit/cove.webp';
import {advance,aimAt,aimedAtTarget,atReceiver,cancelCast,charge,createEncounter,encounters,journeys,nextUndiscovered,sealable,spellNames,readJournal,releaseCast,setArenaSize,startCast} from '../src/spirit.mjs';
import {handPose,previewPoint,SpellHand} from '../src/spirit-gesture.mjs';
import {paintField,specimen} from './spirit-art.mjs';
import {createGuide} from './spirit-guide.mjs';
import {localGameStorage} from './storage.mjs';
const journalKey='spirit-journal-v1';
const $=id=>document.getElementById(id);
const sound=key=>window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:'spirit-'+key}));
const template='<div class="spirit-field">'+
  '<video id="spirit-world-video" hidden autoplay muted playsinline webkit-playsinline aria-hidden="true"></video>'+
  '<canvas id="spirit-field" tabindex="0" aria-label="寻灵场地。按住拖动，松手施法。键盘方向键瞄准，空格蓄力，数字键选择下方的法术。"></canvas>'+
  '<div id="spirit-sight" aria-hidden="true" hidden></div>'+
  '<header class="spirit-head"><div class="spirit-place"><span aria-hidden="true">✦</span><h1 id="spirit-location"></h1></div>'+
  '<div class="spirit-controls"><div class="spirit-tools"><button id="spirit-world" aria-pressed="false">实景寻灵</button><button id="spirit-camera" aria-pressed="false">开启手势</button><button id="spirit-log" aria-haspopup="dialog">图鉴 <b id="spirit-count"></b></button></div><small id="spirit-camera-status" role="status" hidden></small></div></header>'+
  '<p id="spirit-arrival" hidden></p>'+
  '<div class="spirit-viewfinder" hidden><video id="spirit-video" muted playsinline aria-label="镜像手势取景"></video><i class="spirit-fingertip" aria-hidden="true" hidden></i></div>'+
  '<aside class="spirit-guide" id="spirit-guide" aria-label="手势示范" hidden><header><strong></strong><button type="button" aria-label="收起手势示范">×</button></header>'+
  '<canvas width="384" height="148" role="img"></canvas><ol aria-hidden="true"><li>张掌</li><li></li><li>张掌施放</li></ol></aside>'+
  '<div class="spirit-dock"><div class="spirit-prompts"><p id="spirit-hint" role="status"></p><button id="spirit-world-place" hidden></button><button id="spirit-demo" aria-controls="spirit-guide" aria-expanded="false"><span aria-hidden="true">▷</span> 手势示范</button></div><div class="spirit-spells" role="group" aria-label="选择法术">'+
  '<button data-spell="gravity" aria-pressed="true"><i aria-hidden="true">✧</i><span>引星</span><small>聚石</small></button>'+
  '<button data-spell="ember" aria-pressed="false"><i aria-hidden="true">☄</i><span>流火</span><small>破藤</small></button>'+
  '<button data-spell="frost" hidden aria-pressed="false"><i aria-hidden="true">❄</i><span>凝霜</span><small>定身</small></button>'+
  '<button data-spell="arc" hidden aria-pressed="false"><i aria-hidden="true">ϟ</i><span>引雷</span><small>连灯</small></button></div></div>'+
  '<section id="spirit-result" hidden aria-label="寻灵结果"><canvas width="164" height="164" aria-hidden="true"></canvas>'+
  '<small id="spirit-award"></small><h2 id="spirit-found"></h2><p id="spirit-note"></p><button id="spirit-next"></button></section></div>'+
  '<aside class="spirit-settings"></aside><dialog id="spirit-journal" aria-labelledby="spirit-journal-title"><header><h2 id="spirit-journal-title">寻灵图鉴</h2><button id="spirit-log-close" aria-label="关闭图鉴">×</button></header><div class="spirit-pages"></div></dialog>';
let session=null,shoreFile=null;
function loadStamps(){try{return readJournal(localGameStorage.getItem(journalKey));}catch{return [];}}
export function openGame(){
  closeGame();
  const root=$('spirit');root.innerHTML=template;
  const field=root.querySelector('.spirit-field'),canvas=$('spirit-field'),video=$('spirit-video'),ctx=canvas.getContext('2d');
  field.style.backgroundImage='url("'+cover+'")';
  const events=new AbortController(),listen=(target,name,handler,opts={})=>target.addEventListener(name,handler,{...opts,signal:events.signal});
  const viewfinder=root.querySelector('.spirit-viewfinder'),fingertip=viewfinder.querySelector('i');
  const panel=$('spirit-guide'),guide=createGuide(panel,$('spirit-demo'),panel.querySelector('button'));
  let stamps=loadStamps(),g=createEncounter(nextUndiscovered(stamps)),owner=null,hover=false,
    cam=null,cameraMode='off',lastFrame=0,hand=null,frame=0,previousTime=0,w=1,h=1,lastMessage='',messageUntil=0,
    handVisible=false,readySound=false,firstAward=false;
  const memory=new Map();let cameraError='',cameraDetail='',castFeedback='',feedbackUntil=0,playAction=null,shoreUrl='',cameraRatio=0;
  const gesture=new SpellHand(),journal=$('spirit-journal'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const result=$('spirit-result'),hint=$('spirit-hint'),cameraButton=$('spirit-camera');
  const worldButton=$('spirit-world'),placeButton=$('spirit-world-place'),sight=$('spirit-sight');
  let pointerScreen=null;
  const world=createRealScene($('spirit-world-video'),()=>{stopCast();hover=false;sync();});
  const center={x:.5,y:.5};
  const obscured=()=>journal.open || document.body.classList.contains('screen-settings-open') || !$('screen-games').hidden;
  function backdrop(){
    const shore=encounters[g.index].shore;
    if(shore===undefined||!shoreUrl){field.style.backgroundImage='url("'+cover+'")';field.style.backgroundSize='cover';field.style.backgroundPosition='center';return;}
    const panoramaWidth=Math.max(w*2.34,h*3),left=Math.max(0,Math.min(panoramaWidth-w,panoramaWidth*shore-w/2));
    field.style.backgroundImage='url("'+shoreUrl+'")';field.style.backgroundSize=panoramaWidth+'px auto';field.style.backgroundPosition=(-left)+'px 12%';
  }
  function arrive(){
    const chapter=encounters[g.index],line=$('spirit-arrival');
    line.textContent=chapter.arrival||'';line.hidden=!chapter.arrival;
    backdrop();
    if(chapter.shore!==undefined&&!shoreUrl){
      shoreFile??=import('../assets/spirit/homeward-shore.webp');
      shoreFile.then(m=>{if(!events.signal.aborted){shoreUrl=m.default;backdrop();}}).catch(()=>{shoreFile=null;});
    }
  }
  function guideState(){guide.update(g.spell,cameraMode!=='off',g.phase==='roaming'&&world.mode==='off');}
  function sync(){
    root.dataset.phase=g.phase;root.dataset.covered=String(g.covered);root.dataset.spell=g.spell;
    root.dataset.sealed=String(g.sealed);root.dataset.frozen=String(g.frozenUntil>g.time);root.dataset.encounter=String(g.index+1);
    root.dataset.wicks=String(g.wicks);root.dataset.legs=String(g.legs);
    root.dataset.camera=cameraMode;root.dataset.hand=String(handVisible);
    root.dataset.world=world.mode;
    const reality=world.mode!=='off',placing=world.mode==='placing'||world.mode==='lost';
    worldButton.setAttribute('aria-pressed',String(reality));
    worldButton.textContent=reality?(world.mode==='permission'?'取消实景':'退出实景'):'实景寻灵';
    worldButton.disabled=!reality&&g.phase!=='roaming';
    cameraButton.hidden=reality;
    sight.hidden=!placing||g.phase!=='roaming';
    placeButton.hidden=g.phase!=='roaming'||!(placing||world.mode==='tracking'||world.mode==='play');
    placeButton.textContent=world.mode==='tracking'?'换个落点':world.mode==='play'?'点亮镜头':'在准星处寻灵';
    $('spirit-location').textContent=encounters[g.index].name;$('spirit-count').textContent=stamps.length+'/'+encounters.length;
    for(const b of root.querySelectorAll('[data-spell]')){b.hidden=!encounters[g.index].spells.includes(b.dataset.spell);b.setAttribute('aria-pressed',String(b.dataset.spell===g.spell));}
    guideState();syncCamera();
    result.hidden=g.phase!=='caught';field.classList.toggle('spirit-finished',g.phase==='caught');
    updateHint();
  }
  function syncCamera(){
    const isOn=cameraMode!=='off';
    cameraButton.setAttribute('aria-pressed',String(isOn));
    const off=cameraError?'重试手势':'开启手势';
    const labels={off,permission:'等待授权 ×',video:'开启取景 ×',play:'点亮取景',download:'取消加载',starting:'取消加载',compatible:'取消加载',live:'关闭手势'};
    cameraButton.textContent=labels[cameraMode];
    viewfinder.hidden=!isOn||cameraMode==='permission';
    if(viewfinder.hidden||!handVisible)fingertip.hidden=true;
    let text=cameraError || (world.mode==='off' ? world.notice : '');
    if(cameraMode==='download')text='下载手势 '+cameraDetail+'%';
    if(cameraMode==='starting')text='正在启动识别';
    if(cameraMode==='compatible')text='正在启用兼容识别';
    if(cameraMode==='play')text='点亮取景后继续';
    if(cameraMode==='live'){
      if(owner==='hand'&&g.cast)text={gravity:'捏合 · 引星',ember:'握拳 · 流火',frost:'双指 · 凝霜',arc:'食指 · 引雷'}[g.cast.spell];
      else if(g.time<feedbackUntil)text=castFeedback;
      else text=gesture.armed?'张掌就绪':handVisible?'已看到手 · 张开手掌':'举起手掌';
    }
    const label=$('spirit-camera-status');
    if(label.textContent!==text)label.textContent=text;
    label.hidden=!text;
  }
  function updateHint(){
    let label='';
    if(g.phase==='roaming'&&world.mode==='placing')label=world.notice||'轻点书封或桌面上有花纹的地方';
    else if(g.phase==='roaming'&&world.mode==='lost')label=world.notice||'落点暂时看不见了，转回原处或轻点新位置';
    else if(world.mode==='permission')label='允许使用摄像头后即可取景';
    else if(world.mode==='starting'||world.mode==='play')label=world.mode==='play'?'轻点按钮继续取景':'正在打开镜头';
    else if(lastMessage && g.time<messageUntil)label=lastMessage;
    else if(g.phase==='revealing')label=g.kind==='home'?'幼鲸正在入港':'灵印正在凝成';
    else if(g.phase==='caught')label='';
    else if(g.cast){
      if(g.cast.spell==='arc')label=!g.cast.connected?'从亮灯引出电弧':atReceiver(g)&&charge(g)>=.68?(g.kind==='home'?'松手点灯':'松手点亮双灯'):'沿电弧划到暗灯';
      else if(charge(g)<.68)label='蓄力中…';
      else if(g.cast.spell==='ember')label='松开放出流火';
      else if(g.cast.spell==='frost')label='对准小灵，松手凝霜';
      else label=aimedAtTarget(g)&&sealable(g)?(g.kind==='home'?'松手送它回家':'已锁定 · 松手收服'):'把光圈移到小灵身上';
    }
    else if(g.kind==='bells')label='找应两声的铜壳';
    else if(g.kind==='wicks'&&g.wicks!==3)label=g.wicks?'点亮另一朵灯芯':'用流火点亮两朵灯芯';
    else if(g.kind==='mirror'&&g.time>=g.frozenUntil)label='留意谁掀起了水纹';
    else if(g.kind==='home')label=g.sealed?(g.legs?'把灯火接到星标':'沿浮标点亮航道'):'用引星送幼鲸归航';
    else if(g.sealed)label=cameraMode==='live'?'从亮灯划到暗灯':'按住亮灯，划到暗灯松手';
    else if(encounters[g.index].tide&&g.frozenUntil<=g.time)label='用凝霜抓住穿浪的小灵';
    else if(g.covered)label=cameraMode==='live'?'烧开藤巢':'按住藤巢，松手放出流火';
    else if(g.spell==='ember'&&cameraMode!=='live')label='流火可让小灵停步';
    else label=cameraMode==='live'?'用光圈套住小灵':'按住小灵，等光圈亮起再松手';
    if(hint.textContent!==label)hint.textContent=label;
  }
  function message(text,duration=1.6){lastMessage=text;messageUntil=g.time+duration;updateHint();}
  function drawStamp(el,i,earned){
    const c=el.getContext('2d'),v=el.width,half=v/2;c.clearRect(0,0,v,v);
    c.save();c.translate(half,half);
    const fill=c.createRadialGradient(-v*.10,-v*.12,0,0,0,v*.46);
    const ink=['#698b79','#9d7455','#51899c','#91729d'][i]||encounters[i].hue;
    fill.addColorStop(0,earned?ink:'#526260');fill.addColorStop(1,earned?'#314c48':'#394d4a');
    c.fillStyle=fill;c.strokeStyle=earned?'#e7c68e':'#7a8981';c.lineWidth=v*.016;
    c.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/8;c[j?'lineTo':'moveTo'](Math.cos(a)*v*.46,Math.sin(a)*v*.46);}c.closePath();c.fill();c.stroke();
    if(earned)specimen(c,0,v*.05,v*.268,i,1,'idle',true);
    else {c.fillStyle='#a6b3a9';c.font='32px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText('?',0,0);}
    c.restore();
  }
  function log(){
    if(world.mode!=='off')world.stop();
    stopCast();
    const pages=journal.querySelector('.spirit-pages');pages.replaceChildren();
    let group;
    encounters.forEach((e,i)=>{
      const chapter=journeys.find(j=>j.start===i);
      if(chapter){
        const heading=document.createElement('h3');heading.textContent=chapter.name;
        group=document.createElement('div');group.className='spirit-journal-grid';pages.append(heading,group);
      }
      const earned=stamps.includes(i),entry=document.createElement('button'),icon=document.createElement('canvas'),
        name=document.createElement('b'),where=document.createElement('small');
      icon.width=icon.height=128;icon.setAttribute('aria-hidden','true');drawStamp(icon,i,earned);
      name.textContent=earned?e.spirit:'未发现';where.textContent=e.name;entry.append(icon,name,where);group.append(entry);
      if(earned||i===nextUndiscovered(stamps)&&e.arrival){
        const note=document.createElement('p');note.textContent=earned?e.note:e.arrival;
        name.id='spirit-name-'+i;note.id='spirit-page-note-'+i;
        entry.setAttribute('aria-describedby',name.id+' '+note.id);entry.append(note);
      }
      entry.disabled=!earned&&i!==nextUndiscovered(stamps);
      entry.setAttribute('aria-label',(earned?'重访':'前往')+e.name);
      entry.onclick=()=>{journal.close();enterEncounter(i);};
    });
    journal.showModal();
    const current=pages.querySelectorAll('button')[g.index];
    if(current&&!current.disabled)current.focus({preventScroll:true});
    current?.scrollIntoView({block:'nearest'});
  }
  function finishFx(event){
    if(!event)return;
    if(event==='stamp'){
      firstAward=!stamps.includes(g.index);
      if(firstAward){
        stamps=[...new Set([...loadStamps(),...stamps,g.index])];
        try{localGameStorage.setItem(journalKey,JSON.stringify(stamps));}catch{/* Remains available this visit. */}
      }
      $('spirit-award').textContent=(g.kind==='home'?'雾海归航 · ':firstAward?'已收录 · ':'已重逢 · ')+encounters[g.index].stamp;
      $('spirit-found').textContent=encounters[g.index].spirit;
      $('spirit-note').textContent=encounters[g.index].note;
      $('spirit-next').textContent=encounters[g.index].next;
      drawStamp(result.querySelector('canvas'),g.index,true);sound('stamp');
    }else{
      const cue={fizzle:'miss',blocked:'miss',miss:'miss',launch:'launch',flare:'flare',bloom:'bloom',capture:g.kind==='home'?'reunion':'capture',frozen:'frozen',linked:'linked',unlinked:'miss',iceMiss:'miss',slipped:'miss',sealed:'miss',thaw:'thaw',hollow:'knock',kindle:'kindle',awaken:'bloom',mirage:'thaw',waypoint:'linked',homeLit:'harbor',darkHarbor:'miss'}[event];if(cue)sound(cue);
      const msg={fizzle:'再多蓄一点力',blocked:'藤蔓缠住了灵印 · 用流火',miss:'擦肩而过，再试一次',bloom:'藤蔓散开了 · 用引星收服',flare:'余烬落地',frozen:'冻住了！用引星收服',thaw:'冰融了，再用凝霜',iceMiss:'霜花落空，再追上它',slipped:'小灵潜入潮水，先用凝霜',sealed:'先连通两盏雷灯',unlinked:'从亮灯划到暗灯再松手',linked:'双灯已亮！用凝霜截住弦铃',
        hollow:'空壳只响一声',coldWicks:'花灯还冷着',kindle:'一朵亮了',warmWick:'这朵已经亮了',awaken:'芯尾醒了',mirage:'倒影碎了，看看另一边',darkHarbor:'航道还暗着',waypoint:'接上了，再到星标',homeLit:'航道亮了！',alreadyLit:'灯已经亮了'};
      if(msg[event])message(msg[event],event==='bloom'?2:1.4);
      else lastMessage='';
    }
    sync();
  }
  function cast(spell,point,source){
    if(owner!==null || obscured())return;
    if(!startCast(g,spell,point))return;
    owner=source;lastMessage='';readySound=false;$('spirit-arrival').hidden=true;
    if(source!=='hand'){gesture.reset();hand=null;fingertip.hidden=true;}
    sound({gravity:'gather',ember:'ignite',frost:'chill',arc:'spark'}[spell]);sync();
  }
  function stopCast(){cancelCast(g);owner=null;pointerScreen=null;readySound=false;gesture.reset();hand=null;fingertip.hidden=true;}
  function release(source,point){
    if(owner!==source)return;if(point)aimAt(g,point);owner=null;pointerScreen=null;
    const event=releaseCast(g);
    if(source==='hand'&&['launch','capture','frozen','waypoint','homeLit','linked'].includes(event))guide.cast();
    finishFx(event);
  }
  function choose(spell){
    if(g.phase!=='roaming'||g.flight||!encounters[g.index].spells.includes(spell))return;
    stopCast();g.spell=spell;lastMessage='';sync();
  }
  function localPoint(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};}
  function scenePoint(point){return toStage(point,world.pose&&stageTransform(world.pose,w,h),w,h);}
  function canAim(){return world.mode==='off'||world.mode==='tracking';}
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||owner!==null||obscured())return;e.preventDefault();canvas.focus({preventScroll:true});
    const point=localPoint(e);
    if(!canAim()){if(g.phase==='roaming')world.place(point,w,h);return;}
    canvas.setPointerCapture(e.pointerId);hover=true;cast(g.spell,scenePoint(point),e.pointerId);
    if(owner===e.pointerId)pointerScreen=point;
  });
  listen(canvas,'pointermove',e=>{
    if(canAim()&&(owner===e.pointerId || owner===null && e.pointerType==='mouse' && !handVisible)){
      const point=localPoint(e);hover=true;aimAt(g,scenePoint(point));if(owner===e.pointerId)pointerScreen=point;
    }
  });
  listen(canvas,'pointerup',e=>{
    const p=localPoint(e);if(owner===e.pointerId && (p.x<0||p.x>1||p.y<0||p.y>1))stopCast();else release(e.pointerId,scenePoint(p));
    if(e.pointerType!=='mouse')hover=false;
  });
  for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,e=>{if(owner===e.pointerId)stopCast();});
  listen(canvas,'pointerleave',()=>{if(owner===null&&!handVisible)hover=false;});
  listen(canvas,'keydown',e=>{
    if(!canAim()){
      if((e.code==='Space'||e.key==='Enter')&&!e.repeat){e.preventDefault();world.place(center,w,h);}
      return;
    }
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
    stopCast();g=createEncounter(index);setArenaSize(g,w,h);lastMessage='';feedbackUntil=0;hover=false;arrive();sync();canvas.focus({preventScroll:true});
  }
  listen($('spirit-next'),'click',()=>g.index===encounters.length-1?log():enterEncounter(g.index+1));
  function stopCamera(){
    cam?.abort();cam=null;playAction=null;cameraMode='off';cameraDetail='';handVisible=false;lastFrame=0;feedbackUntil=0;
    if(owner==='hand')stopCast();gesture.reset();hand=null;hover=false;guide.cameraOff();sync();
  }
  listen(worldButton,'click',()=>{
    if(world.mode!=='off'){world.stop();return;}
    if(cam)stopCamera();
    cameraError='';lastMessage='';void world.start();
  });
  listen(placeButton,'click',()=>{
    if(world.mode==='play')world.resume();
    else if(world.mode==='tracking')world.repin();
    else world.place(center,w,h);
  });
  function acceptHand(raw,now,vw,vh){
    lastFrame=now;
    if(obscured() || owner!==null&&owner!=='hand' || g.phase!=='roaming'){gesture.reset();fingertip.hidden=true;return;}
    const pose=handPose(raw,vw,vh);
    // The whole mirrored viewfinder maps proportionally to the whole game field.
    const ratio=vw/vh;
    if(cameraRatio!==ratio){viewfinder.style.setProperty('--camera-ratio',String(ratio));cameraRatio=ratio;}
    const fw=video.clientWidth||vw,fh=video.clientHeight||vh;
    const toField=p=>previewPoint(p,vw,vh,fw,fh);
    const palm=pose&&toField(pose.palm),visible=palm&&palm.x>=-.04&&palm.x<=1.04&&palm.y>=-.04&&palm.y<=1.04;
    const action=gesture.sample(visible?pose:null,now,encounters[g.index].spells);
    handVisible=!!visible;root.dataset.hand=String(handVisible);
    if(action.kind==='absent'||action.kind==='cancel'){if(owner==='hand')stopCast();hand=null;hover=false;fingertip.hidden=true;}
    if(action.point){
      const target=toField(action.point);
      if(target.x<-.06||target.x>1.06||target.y<-.06||target.y>1.06){if(owner==='hand')stopCast();gesture.reset();hand=null;hover=false;fingertip.hidden=true;return;}
      const alpha=hand?.point ? .72 : 1;
      const last=hand?.point||target;
      const point={x:last.x+(target.x-last.x)*alpha,y:last.y+(target.y-last.y)*alpha};
      hand={point,open:!!pose?.open};hover=true;
      fingertip.style.left=point.x*100+'%';fingertip.style.top=point.y*100+'%';fingertip.hidden=false;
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
    if(world.mode!=='off'||world.notice)world.stop();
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
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);setArenaSize(g,w,h);backdrop();
  }
  function tick(now){
    const dt=previousTime?Math.min(.10,(now-previousTime)/1000):0;previousTime=now;
    world.update(now,w,h);
    if(pointerScreen&&world.pose)aimAt(g,scenePoint(pointerScreen));
    if(cameraMode==='live'&&feedbackUntil&&g.time>=feedbackUntil){feedbackUntil=0;syncCamera();}
    if(!obscured()&&(canAim()||g.phase!=='roaming')){
      const before=g.time;finishFx(advance(g,dt));
      if(g.kind==='bells'&&g.phase==='roaming'&&Math.floor(before*.56)!==Math.floor(g.time*.56))sound('echo');
      if(g.time>7.5&&!$('spirit-arrival').hidden)$('spirit-arrival').hidden=true;
      guide.paint(dt,reduced.matches);
      if(lastFrame && now-lastFrame>420 && (handVisible||owner==='hand')){
        if(owner==='hand')stopCast();gesture.reset();handVisible=false;root.dataset.hand='false';hand=null;hover=false;syncCamera();
      }
      if(g.cast && !readySound&&charge(g)>=.68){readySound=true;sound('ready');}
      updateHint();
    }
    const real=world.mode!=='off';
    if(real)ctx.clearRect(0,0,w,h);
    if(!real||world.pose){
      ctx.save();
      if(world.pose){
        const t=stageTransform(world.pose,w,h);ctx.translate(t.x,t.y);ctx.scale(t.scale,t.scale);
      }
      paintField(ctx,g,w,h,{live:cameraMode==='live'||real,real,hover,hand,reduced:reduced.matches});
      ctx.restore();
    }
    frame=requestAnimationFrame(tick);
  }
  function suspend(){stopCast();if(cam)stopCamera();if(world.mode!=='off')world.stop();previousTime=0;}
  listen(window,'glimmer-screen-pause',()=>{stopCast();if(world.mode!=='off')world.stop();});
  listen(window,'pagehide',suspend);
  listen(window,'blur',()=>{if(owner!==null)stopCast();});
  listen(document,'visibilitychange',()=>{if(document.hidden){if(cameraMode==='permission'||world.mode==='permission'){stopCast();previousTime=0;}else suspend();cancelAnimationFrame(frame);}else{previousTime=0;cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);}});
  const observer=new ResizeObserver(resize);observer.observe(canvas);arrive();sync();resize();frame=requestAnimationFrame(tick);
  session={close(){events.abort();world.stop();stopCamera();cancelAnimationFrame(frame);observer.disconnect();memory.clear();if(journal.open)journal.close();root.replaceChildren();},playing:()=>g.hasInteracted&&!journal.open&&g.phase!=='caught'};
}
export function closeGame(){session?.close();session=null;}
export const musicActive=()=>!!session?.playing();
