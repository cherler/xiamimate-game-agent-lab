import {shoreObjects,voyagePalettes,voyageSpirit,whaleReunion} from './spirit-voyage-art.mjs';
import {oval,poly,line,ring,light,spark} from './spirit-drawing.mjs';
import {aimedAtTarget,atReceiver,beacons,charge,clamp,encounters,freezeSeconds,nest,sealable,spiritPosition} from '../src/spirit.mjs';
const TAU=Math.PI*2, green=['#365853','#699484','#a2c4a4','#d4deb2','#5e877d'], gold=['#674653','#ad715d','#e6a767','#ffe29b','#855964'];
function shard(c,x,y,r,a,palette=green){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
  poly(c,[[-1,.3],[-.63,-.65],[.12,-.91],[.86,-.35],[1,.45],[.16,.82]],palette[0]);
  poly(c,[[-1,.24],[-.61,-.6],[.12,-.9],[.26,.08],[-.16,.47]],palette[2]);
  poly(c,[[.12,-.9],[.84,-.32],[.96,.38],[.26,.08]],palette[1]);c.restore();
}
const ice=['#2c5666','#658fa6','#9ed4db','#dcf8ed','#436a86'];
const storm=['#463e60','#8a759f','#c9a9cf','#ffe8a7','#69587d'];
function tideSpirit(c,x,y,size,index,t,emotion){
  const wing=Math.sin(t*4)*.11,fish=index===2,pal=fish?ice:storm;
  c.save();c.translate(x,y);c.scale(size,size);c.translate(0,wing*.32);
  if(fish){
    // A fan tail stays readable against moving water, with ice-blue fins above the eye.
    poly(c,[[-.57,.06],[-1.1,-.48+wing],[-1.27,-.18],[-1.1,.06],[-1.21,.40+wing],[-.8,.36]],pal[1]);
    poly(c,[[-.57,.06],[-1.04,-.28+wing],[-.91,.06],[-1.11,.28+wing]],pal[2]);
    poly(c,[[-.28,-.37],[-.22,-.91],[.06,-.72],[.18,-.90],[.37,-.43]],pal[2]);
    oval(c,.06,0,.78,.48,pal[0],-.10);oval(c,.09,-.06,.73,.41,pal[1],-.12);
    oval(c,.35,-.03,.40,.32,pal[2]);oval(c,.44,-.10,.086,emotion==='blink' ? .025 : .10,'#273d56');
    oval(c,.465,-.136,.026,.031,'#fff5cb');line(c,[[.54,.11],[.62,.13],[.70,.08]],pal[0],.028);
    poly(c,[[-.14,.05],[-.18,.55+wing],[.14,.33],[.26,.08]],pal[2]);spark(c,-.31,-.17,.12,'#f7f5c4');
  }else{
    for(const dir of [-1,1]){
      poly(c,[[.15*dir,-.20],[.82*dir,-.79+wing],[1.04*dir,-.34],[.77*dir,.05],[.49*dir,.12],[.75*dir,.42],[.31*dir,.29]],pal[1]);
      poly(c,[[.20*dir,-.09],[.79*dir,-.60+wing],[.66*dir,-.19],[.37*dir,-.09]],pal[2]);
      line(c,[[.12*dir,-.45],[.26*dir,-.76],[.41*dir,-.82]],pal[0],.055);spark(c,.43*dir,-.88,.13,'#ffdb87');
    }
    poly(c,[[-.31,-.33],[0,-.52],[.31,-.33],[.39,.18],[.58,.48],[-.58,.48]],pal[0]);
    poly(c,[[-.28,-.29],[0,-.45],[.26,-.29],[.29,.19],[.47,.39],[-.48,.39]],pal[1]);
    oval(c,0,.44,.54,.12,pal[3]);oval(c,0,.51,.13,.16,'#d8a159');
    for(const dx of [-.13,.13])oval(c,dx,-.11,.048,emotion==='blink' ? .018 : .079,'#fff2a9');
    spark(c,0,.19,.081,'#ffe6bc');
  }c.restore();
}
// The same hand-drawn specimen is used in the field, on the seal and inside the journal.
export function specimen(c,x,y,size,index,t,emotion='idle',reduced=false){
  const {kind}=encounters[index];
  if(kind){voyageSpirit(c,x,y,size,kind,reduced?0:t,emotion);return;}
  if(index>=2){tideSpirit(c,x,y,size,index,reduced?0:t,emotion);return;}
  const pal=index?gold:green;
  const bob=reduced?0:Math.sin(t*3.5)*.047;
  c.save();c.translate(x,y);c.scale(size,size);c.translate(0,bob);
  const step=reduced?0:Math.sin(t*5)*.10;
  oval(c,-.39,.68+step,.22,.17,pal[0],-.25);oval(c,.40,.68-step,.23,.16,pal[0],.25);
  oval(c,-.79,.13,.22,.33,pal[1],.48);oval(c,.78,.13,.21,.33,pal[1],-.53);
  poly(c,[[-.87,.29],[-.83,-.17],[-.64,-.62],[-.25,-.78],[.17,-.79],[.67,-.54],[.84,-.08],[.8,.34],[.49,.58],[-.12,.72],[-.61,.61]],pal[0]);
  poly(c,[[-.83,.19],[-.76,-.2],[-.57,-.59],[-.20,-.72],[.28,-.67],[.65,-.48],[.76,-.13],[.71,.28],[.45,.53],[-.12,.62],[-.57,.52]],pal[1]);
  poly(c,[[-.76,-.2],[-.55,-.58],[-.2,-.72],[.25,-.65],[.05,-.37],[-.43,-.29]],pal[3]);
  poly(c,[[.05,-.37],[.25,-.65],[.63,-.48],[.75,-.17],[.47,-.19]],pal[2]);
  poly(c,[[-.77,.15],[-.47,.29],[-.10,.61],[-.56,.52]],pal[4]);
  // Two asymmetric rock cheeks frame a recessed, luminous face.
  oval(c,.07,.045,.48,.278,index?'#553c48':'#2f5353',-.055);
  const shut=emotion==='blink'||(!reduced&&emotion==='idle'&&t%4.7<.13);
  for(const u of [-.15,.27]){
    if(shut)line(c,[[u-.049,.04],[u,.065],[u+.049,.04]],'#fff2b2',.034);
    else{oval(c,u,.019,emotion==='surprise' ? .061:.055,emotion==='surprise' ? .104:.079,'#ffe9a0');oval(c,u-.012,-.011,.017,.021,'#ffffdc');}
  }
  if(emotion==='surprise')oval(c,.079,.13,.043,.048,'#192e38');
  else line(c,[[.034,.141],[.077,.162],[.125,.138]],'#a8bb94',.021);
  for(const [a,b] of [[-.51,.19],[.54,.11],[-.35,.42]])spark(c,a,b,.048,pal[3]);
  if(index){
    for(const [dx,dy,ang] of [[-.35,-.75,-.6],[-.12,-1.02,-.17],[.15,-.82,.32]]){
      line(c,[[0,-.57],[dx*.6,dy],[dx,dy-.05]],pal[0],.046);
      oval(c,dx,dy-.13,.105,.22,'#d89053',ang);oval(c,dx-.016,dy-.17,.058,.12,'#ffe3a0',ang);
    }
    spark(c,-.13,-1.33,.092,'#fff3bc');
  }else{
    line(c,[[-.14,-.61],[-.22,-.84],[-.16,-1.02]],'#35645b',.048);
    oval(c,-.33,-.91,.128,.245,'#59876b',-.95);oval(c,-.078,-1.024,.131,.249,'#8fb774',.8);
    line(c,[[-.18,-.9],[.035,-1.08]],'#d6d99a',.023);oval(c,.37,-.59,.115,.085,'#698d65');
  }
  c.restore();
}
function vines(c,x,y,s,age,t){
  const burnt=age!==null, lift=burnt?clamp(1-age/.53,0,1):1;
  c.save();c.translate(x,y);c.scale(s,s);
  for(let i=0;i<9;i++){
    const dir=i%2?1:-1, off=(i-4)*.22;
    const root=[off*1.38,.65], turn=[off*.88+dir*.27,.27];
    const end=[off*.84-dir*.28, .29-(1.0+(i%3)*.18)*lift];
    line(c,[root,turn,[off*.64,.12],end],burnt?'#504747':'#3e5c50',.105);
    if(lift>.02){
      const tipY=end[1];line(c,[turn,[off*.64-.032,.12],[end[0]-.03,tipY]],burnt?'#ffab60':'#a1a774',.035);
      const leafColor=burnt?'#ec9954':i%2?'#698766':'#809773';
      oval(c,end[0]+dir*.07,tipY,.10*lift,.24*lift,leafColor,dir*.64+Math.sin(t*2+i)*.06);
    }else if(i===4||i===5)oval(c,off*.55,-.01,.09,.13,'#a6bc76',dir*.62);
  }c.restore();
}
function gravityWake(c,x,y,u,t,p,reduced){
  const r=u*(.105+.028*p),spin=reduced?0:t*.92;
  light(c,x,y,r*2.6,'rgba(29,75,87,'+(.09+p*.22)+')','rgba(33,76,88,0)');
  // Trails travel from the surrounding sand into the moving well.
  for(let i=0;i<(reduced?3:7);i++){
    const a=i*TAU/7+.55,pts=[];
    for(let j=0;j<=12;j++){
      const v=j/12,rad=r*(2.25-1.5*v),angle=a+v*.9+spin*.18;
      pts.push([x+Math.cos(angle)*rad,y+Math.sin(angle)*rad*.69+u*.04*(1-v)]);
    }
    const trail=c.createLinearGradient(...pts[0],...pts.at(-1));
    trail.addColorStop(0,'#f9dfaf00');trail.addColorStop(.45,'rgba(244,235,176,'+p*.32+')');trail.addColorStop(1,'rgba(180,255,230,'+p*.85+')');
    line(c,pts,trail,u*.0035);
    const dot=pts[reduced?8:Math.floor((t*9+i*2)%12)];spark(c,...dot,u*(.004+.003*p),'#efffe0');
  }
}
function shellBreak(c,x,y,u,t,reduced,index){
  if(t<.27 || t>1.32)return;
  const age=(t-.27)/1.05,k=1-(1-age)**2;
  c.save();c.globalAlpha=Math.min(1,(1-age)*2);
  for(let i=0;i<(reduced?4:8);i++){
    const a=-Math.PI*.91+i*.37,dx=Math.cos(a)*u*(.052+k*(reduced ? .085:.17)),
      dy=Math.sin(a)*u*(.045+k*.14)+age*age*u*.115;
    shard(c,x+dx,y+dy,u*(.024+i%3*.007)*(1-age*.42),a+k*(i%2?2:-2),(voyagePalettes[encounters[index].kind]||[green,gold,ice,storm][index]));
    if(i%2===0)spark(c,x+dx*.83,y+dy*.86,u*.012*(1-age),'#fff7c6');
  }c.restore();
}
function circleMagic(c,x,y,u,t,p,ready,reduced){
  const r=u*(.128+.013*(1-p)),spin=reduced ? .2:t*.8;
  light(c,x,y,r*1.55,'rgba(130,248,223,'+(.12+.16*p)+')','rgba(32,101,133,0)');
  ring(c,x,y,r*1.06,r*1.06,'#20474c90',3);
  ring(c,x,y,r,r,ready?'#fff1b8':'#b2f6e2',1.7);
  ring(c,x,y,r*.91,r*.91,'#406e70a8',1);
  for(let i=0;i<12;i++){
    const a=i*TAU/12+spin,major=i%3===0;
    const point=k=>[x+Math.cos(a)*r*k,y+Math.sin(a)*r*k];
    line(c,[point(1.01),point(major?1.16:1.07)],major?'#fff2ba':'#d0f6df',major?2:1);
    if(major)spark(c,...point(1.18),u*.008,'#fff3ba');
  }
  ring(c,x,y,r*.99,r*.99,'#fff5c0',Math.max(2,u*.006),-Math.PI/2,-Math.PI/2+TAU*Math.max(.004,p));
  for(let i=0;i<3;i++)ring(c,x,y,r*(.75+i*.05),r*(.21+i*.09),'#d9ffe397',1.2,spin+i,spin+i+4,spin*.3+i*.96);
}
function fireball(c,x,y,r,t){
  light(c,x,y,r*2.2,'#ffb348a0','#f37c3400');
  for(let k=0;k<8;k++){
    const a=k*TAU/8+t*1.7,rr=r*(.72+.15*Math.sin(3*t+k));
    oval(c,x+Math.cos(a)*rr*.55,y+Math.sin(a)*rr*.55,rr*.7,rr*.45,k%2?'#ff9148':'#e96e40',a);
  }
  oval(c,x,y,r*.66,r*.74,'#ffc960',-.4);oval(c,x-r*.08,y-r*.05,r*.34,r*.48,'#fff3b5',-.5);
}
function flake(c,x,y,r,tint){
  for(let i=0;i<6;i++){
    const a=i*TAU/6-Math.PI/2,at=(d,side=0)=>[x+r*(Math.cos(a)*d-Math.sin(a)*side),y+r*(Math.sin(a)*d+Math.cos(a)*side)];
    line(c,[at(.06),at(1)],tint,Math.max(1,r*.068));
    for(const dir of [-1,1])line(c,[at(.48),at(.72,dir*.20)],tint,Math.max(1,r*.047));
  }
}
function lightning(c,a,b,t,width){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,pts=[];
  for(let i=0;i<=9;i++){
    const k=i/9,bend=Math.sin(i*2.3+t)*Math.sin(k*Math.PI)*Math.min(14,len*.09);
    pts.push([a.x+k*dx-dy/len*bend,a.y+k*dy+dx/len*bend]);
  }
  line(c,pts,'#695885',width*2.6);line(c,pts,'#cfb3ff',width*1.5);line(c,pts,'#fff5d8',Math.max(1,width*.58));
}
function tidalScene(c,g,w,h,u,t,real){
  const chapter=encounters[g.index];if(!chapter.tide||g.kind)return;
  c.save();
  if(!real){
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,chapter.beacons?'#24244978':'#2c677140');grad.addColorStop(1,chapter.beacons?'#666a9b52':'#68cdd27a');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let j=0;j<4;j++){
      const pts=[];
      for(let i=0;i<=32;i++){const k=i/32;pts.push([k*w,nest.y*h+u*(.115+(j-1)*.062+.018*Math.sin(k*9+j+t*.7))]);}
      line(c,pts,chapter.beacons?'#ebe0ff5c':'#d7fff2a0',j%2?1.2:2.2);
    }
  }
  if(chapter.beacons){
    const lamps=beacons(g).map(p=>({x:p.x*w,y:p.y*h})),done=!g.sealed;
    if(done)lightning(c,lamps[0],lamps[1],t*.9,u*.0033);
    else{c.setLineDash([3,8]);line(c,lamps.map(p=>[p.x,p.y]),'#eddfd394',1.7);c.setLineDash([]);}
    lamps.forEach(({x,y},i)=>{
      const lit=i===0||done,r=u*.043,tint=lit?'#ffe7a1':'#ab9cc7';
      if(lit)light(c,x,y,2*r,'#fff0a980','#fff1b000');
      oval(c,x,y+r*.8,r*.83,r*.29,'#534d68');poly(c,[[x-r*.32,y+r*.64],[x-r*.30,y],[x+r*.29,y],[x+r*.36,y+r*.64]],'#aa8272');
      poly(c,[[x,y-r],[x+r*.46,y-r*.12],[x,y+r*.34],[x-r*.48,y-r*.12]],tint);
      line(c,[[x,y-r*.84],[x-r*.09,y-r*.19],[x+r*.05,y+r*.09]],lit?'#fffbe1':'#6b6884',2);
      if(!done){ring(c,x,y,r*1.36,r*1.36,tint,1.4);if(i===1)ring(c,x,y,r*.86,r*.86,tint,1,.1,4.3);}
    });
  }
  c.restore();
}
function effects(c,g,w,h,u,reduced){
  const f=g.lastFx;if(!f)return;
  const age=g.time-f.start,fire=['bloom','flare','kindle','awaken'].includes(f.type),cap=f.type==='capture';
  const life=cap?1.48:fire ? .87:.55;if(age>life||f.type==='launch')return;
  const k=age/life,x=f.at.x*w,y=f.at.y*h;
  c.save();c.globalAlpha=1-k;
  if(cap){
    const r=(k<.45 ? .16*(1-k/.55):.022+(k-.45)*.39)*u;
    ring(c,x,y,r,r,'#edffdd',3);ring(c,x,y,r*1.09,r*.77,'#c9ffea',1.5,0,TAU,-.28);
    light(c,x,y,u*(.13+.14*k),'#fff8cf88','#bcffda00');
  }
  if(['frozen','iceMiss','thaw'].includes(f.type)){
    for(let i=0;i<6;i++){
      const a=i*TAU/6-Math.PI/2,d=u*(.035+.12*k);
      flake(c,x+Math.cos(a)*d,y+Math.sin(a)*d,u*.021*(1-k*.6),'#dffbff');
    }
  }
  if(f.type==='linked'){
    const [a,b]=beacons(g).map(p=>({x:p.x*w,y:p.y*h}));lightning(c,a,b,age*12,u*.008);
  }
  const count=reduced?8:cap?32:fire?27:12;
  for(let i=0;i<count;i++){
    const a=i*2.39996,d=(.025+((i*17)%23)/150)*u*(1-(1-k)**2),
      dx=Math.cos(a)*d,dy=Math.sin(a)*d+(fire?k*k*.04*u:0);
    if(fire && i%4===0)shard(c,x+dx,y+dy,u*.012*(1-k*.6),a+k,gold);
    else spark(c,x+dx,y+dy,u*(fire ? .014:.009)*(1-k*.5),fire?(i%2?'#ffc987':'#fff5b7'):f.type==='blocked'?'#ffcb99':i%2?'#ffefae':'#d3ffeb');
  }
  if(fire){
    const reach=u*(.04+.16*k);
    for(let i=0;i<(reduced?4:9);i++){
      const a=Math.PI*2*i/9+.15,dx=Math.cos(a)*reach,dy=Math.sin(a)*reach*.7;
      const pts=[[x+dx*.18,y+dy*.18],[x+dx*.54-dy*.15,y+dy*.47-u*.023],[x+dx*.87+dy*.07,y+dy*.72],[x+dx,y+dy-u*.021]];
      line(c,pts,'#c7613aae',u*.011*(1-k)+1);line(c,pts,'#ffdf91',u*.005*(1-k)+.6);
      if(i%2===0)oval(c,x+dx,y+dy-u*(.03+k*.055),u*.012*(1-k),u*.029*(1-k),'#ffb65f',a*.3);
    }
  }
  if(!cap)ring(c,x,y,u*(.03+.17*k),u*(.015+.073*k),fire?'#ffe0a8':'#e9fae1',2);
  c.restore();
}
export function paintField(c,g,w,h,{live,hover,hand,reduced,real=false}) {
  const u=Math.min(w,h),t=g.time,motion=reduced?0:t,p=charge(g);
  if(!real){
    c.clearRect(0,0,w,h);
    if(p){c.fillStyle='rgba(19,38,51,'+p*.19+')';c.fillRect(0,0,w,h);}
    const edge=c.createLinearGradient(0,h*.68,0,h);edge.addColorStop(0,'#14272b00');edge.addColorStop(1,'#1b303456');c.fillStyle=edge;c.fillRect(0,h*.68,w,h*.32);
  }
  tidalScene(c,g,w,h,u,motion,real);
  shoreObjects(c,g,w,h,motion,reduced);
  const pos=spiritPosition(g),x=pos.x*w,y=pos.y*h,s=u*.101;
  const cx=g.aim.x*w,cy=g.aim.y*h,gravitating=g.cast?.spell==='gravity';
  // Splinters start at visible places in the sand and converge on the aimed ring.
  if(gravitating)gravityWake(c,cx,cy,u,motion,p,reduced);
  const pre=(!g.cast && hand?.open) ? .24 : 0;
  const orbitStrength=Math.max(pre,gravitating?Math.sqrt(p):0);
  const stones=(real||g.kind)&&orbitStrength===0?0:13;
  for(let i=0;i<stones;i++){
    const a=i*2.39996,baseX=nest.x*w+Math.cos(a)*u*(.19+i%3*.04),baseY=nest.y*h+u*.08+Math.sin(a)*u*.103;
    const orbit=a+motion*(1.7+(i%3)*.17),rx=cx+Math.cos(orbit)*u*(.105+.025*(i%2)),ry=cy+Math.sin(orbit)*u*.083;
    const rockX=baseX+(rx-baseX)*orbitStrength,rockY=baseY+(ry-baseY)*orbitStrength;
    oval(c,baseX,baseY+3,u*.013,u*.004,'#38484532');
    if(orbitStrength>.3&&!reduced)line(c,[[rockX-Math.sin(orbit)*u*.018,rockY+Math.cos(orbit)*u*.013],[rockX,rockY]],'#e4ffe399',1);
    shard(c,rockX,rockY,u*(.009+(i%4)*.0026)*(1+orbitStrength*.98),a+orbitStrength*motion,i%3?green:gold);
  }
  const reveal=g.capture?g.time-g.capture.start:0;
  if(g.kind==='home'&&g.capture){
    whaleReunion(c,g,w,h,reduced);
  }else if(g.phase!=='caught'&&(g.kind!=='bells'||g.capture)){
    const rise=reveal?Math.min(reveal,.95)*s*.76:0;
    if(real){
      c.save();c.translate(x,y+s*.78);c.scale(1,.24);
      light(c,0,0,s*1.15,'#17282292','#17282200');c.restore();
    }else oval(c,x,y+s*.74,s*.81,s*.19,'#354e4b43');
    if(g.covered||g.charredAt!==null)vines(c,nest.x*w,nest.y*h+s*.18,s*.94,g.charredAt===null?null:t-g.charredAt,motion);
    if(!g.covered||g.phase==='revealing'){
      if(reveal>.42){const fade=clamp((1.48-reveal)/.26,0,1);c.save();c.globalAlpha=fade;}
      if(reveal>.35)light(c,x,y-rise,s*1.65,'#fbfad599','#f7f2b300');
      const squash=reveal && reveal<.37?1-.23*Math.sin(reveal/.37*Math.PI):1;
      const sleeping=g.kind==='wicks'&&g.wicks!==3;
      const mood=sleeping?'sleep':g.fleeUntil>t||gravitating&&aimedAtTarget(g)?'surprise':'idle';
      specimen(c,x,y-rise,s*squash,g.index,motion,mood,reduced);
      if(reveal>.42)c.restore();
      if(reveal)shellBreak(c,x,y-rise*.36,u,reveal,reduced,g.index);
    }else {
      for(const dx of [-.12,.12])oval(c,x+dx*s,y+s*.08,s*.043,s*.063,'#fff49f');
    }
  }
  if(g.phase==='roaming'&&g.sealed){
    for(let i=0;i<3;i++)ring(c,x,y,s*1.12,s*.54,'#e6c8ff',2,0,TAU,i*Math.PI/3+motion*.12);
  }
  if(g.phase==='roaming'&&g.frozenUntil>t){
    const r=s*1.19,pts=Array.from({length:6},(_,i)=>[x+r*Math.cos(i*TAU/6),y+r*Math.sin(i*TAU/6)]);
    poly(c,pts,'#96ddf42d');line(c,[...pts,pts[0]],'#e1fcff',2);
    ring(c,x,y,r*1.1,r*1.1,'#baf8ff',3,-Math.PI/2,-Math.PI/2+TAU*(g.frozenUntil-t)/freezeSeconds);
  }
  // Drifting motes and a faint ground circle guide the first cast without an overlay.
  if(g.phase==='roaming'&&g.kind!=='bells'&&g.kind!=='mirror'){
    for(let i=0;i<(reduced?3:8);i++){
      const a=i*2.4+motion*.32,d=u*(.12+.037*Math.sin(motion*.7+i));
      spark(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.7,u*(.003+.002*(1+Math.sin(motion*2+i))),i%2?'#fff0af':'#eff4c4');
    }
    if(!g.hasInteracted){
      const rr=u*(.109+.009*Math.sin(motion*2));
      ring(c,x,y+s*.76,rr,rr*.32,'#f9efc7ae',1.5,.3,5.1);
    }
  }
  if(gravitating)circleMagic(c,cx,cy,u,motion,p,p>=.68 && aimedAtTarget(g) && sealable(g),reduced);
  else if(g.cast?.spell==='ember'){
    const r=u*(.018+.038*p),source=live?{x:cx,y:cy}:{x:w*.5,y:h*.79};
    ring(c,cx,cy,r*1.65,r*1.65,'#fff4bc',1.5);
    for(let i=0;i<(reduced?3:8);i++){
      const a=i*2.4+motion*3,dist=r*(1.4+.6*Math.sin(motion*4+i));
      const px=source.x+Math.cos(a)*dist,py=source.y+Math.sin(a)*dist;
      line(c,[[px,py],[px-Math.sin(a)*r*.25,py+Math.cos(a)*r*.25]],'#ffdb91',2);
    }
    fireball(c,source.x,source.y,r,motion);
  }else if(g.cast?.spell==='frost'){
    light(c,cx,cy,u*.14,'#cdf8ff83','#78a9c800');ring(c,cx,cy,u*.133,u*.133,'#dff7ff',2);
    flake(c,cx,cy,u*(.017+.046*p),'#ecffff');
  }else if(g.cast?.spell==='arc'){
    const [source,middle]=beacons(g),from=g.cast.via?middle:source;
    if(g.cast.via)lightning(c,{x:source.x*w,y:source.y*h},{x:middle.x*w,y:middle.y*h},motion*4,u*.0033);
    if(g.cast.connected)lightning(c,{x:from.x*w,y:from.y*h},{x:cx,y:cy},motion*4,u*.0045);
    ring(c,cx,cy,u*.052,u*.052,atReceiver(g)?'#fff2ac':'#e8d7ff',2);spark(c,cx,cy,u*(.018+.02*p),'#fff2cf');
  }else if(hover && g.phase==='roaming'){
    const col={ember:'#ffd79d',gravity:'#e8ffe4',frost:'#d7f8ff',arc:'#efceff'}[g.spell];
    ring(c,cx,cy,u*.025,u*.025,'#385755ad',3);ring(c,cx,cy,u*.025,u*.025,col,1.4);
    spark(c,cx,cy,u*.011,col);
  }
  if(g.flight){
    const f=g.flight,k=clamp((t-f.start)/f.duration,0,1);
    const from=live?f.to:{x:.5,y:.79};
    const at=v=>({x:w*(from.x+(f.to.x-from.x)*v)+Math.sin(v*Math.PI)*u*(live ? .095:.018),
      y:h*(from.y+(f.to.y-from.y)*v)-Math.sin(v*Math.PI)*u*.15});
    const tail=at(Math.max(0,k-.29)),tip=at(k);
    line(c,[[tail.x,tail.y],[tip.x,tip.y]],'#ff984a95',u*.033);
    line(c,[[tail.x,tail.y],[tip.x,tip.y]],'#ffe5a5',u*.012);
    fireball(c,tip.x,tip.y,u*.035,motion);
  }
  effects(c,g,w,h,u,reduced);
  if(live&&hand?.point&&g.phase==='roaming'){
    const a=hand.point,x=a.x*w,y=a.y*h;ring(c,x,y,7.5,7.5,'#294d59',3);ring(c,x,y,7.5,7.5,'#fce4a4',1.5);oval(c,x,y,2.8,2.8,'#fff1be');
  }
}
