import {rescueMap,lineOfSight,walkable,RESCUE_HZ,rescueRaging,entranceSealed} from '../src/rescue.mjs';
import {rescueMutants} from '../src/rescue-mutants.mjs';
import {screenFraction,rotatedScreen} from './screen-coordinates.mjs';
import {rescueToCanvas,rescueFromCanvas,rescueTransform} from './rescue-view.mjs';
const C={floor:'#dce5e8',wall:'#294957',wallTop:'#395d6a',ink:'#254755',soldier:'#61c2f2',civilian:'#ffd16e',zombie:'#dc7089',exit:'#7bdec0'};
export function rescuePoint(canvas,e){return rescueFromCanvas(screenFraction(canvas.getBoundingClientRect(),e,rotatedScreen(canvas)),canvas.clientWidth,canvas.clientHeight);}
export function drawRescue(canvas,s,{selected='all',selectedIds=null,building=false,support=null,hover=null,reduced=false,selectionBox=null,movePreview=null,orderMarker=null,reinforcementMarks=[]}={}){
 if(!canvas.clientWidth)return;
 const dpr=Math.min(devicePixelRatio||1,2),width=Math.round(canvas.clientWidth*dpr),height=Math.round(canvas.clientHeight*dpr),portrait=height>width;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 const ctx=canvas.getContext('2d'),m=rescueMap(s.level,s.version),mutants=rescueMutants(s.version),unit=width/(portrait?m.h:m.w),raging=rescueRaging(s),evac=s.evac;
 ctx.setTransform(...rescueTransform(width,height));ctx.clearRect(0,0,m.w,m.h);ctx.lineCap='round';ctx.lineJoin='round';
 const circle=(x,y,r,fill,stroke,lw=.05)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}};
 const line=(a,b,color,lw=.05)=>{ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.stroke();};
 const text=(str,x,y,size=.28,color=C.ink,align='center',offsetY=0)=>{const p=rescueToCanvas({x,y},width,height),font=Math.max(size*unit,10*dpr);p.y+=offsetY*unit;ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.font=`600 ${font}px system-ui,"PingFang SC",sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';const length=ctx.measureText(str).width,left=align==='center'?length/2:align==='right'?length:0,right=align==='center'?length/2:align==='left'?length:0;ctx.fillText(str,Math.min(width-right-2,Math.max(left+2,p.x)),Math.min(height-font/2,Math.max(font/2,p.y)));ctx.restore();};
 // Unit labels stay above/below their subject when the map turns upright.
 const label=(str,x,y,offset,size,color)=>text(str,x,y,size,color,'center',offset);
 const chevron=(x,y,color,rotation=0)=>{ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.strokeStyle=color;ctx.lineWidth=.09;ctx.beginPath();ctx.moveTo(-.14,-.16);ctx.lineTo(.08,0);ctx.lineTo(-.14,.16);ctx.stroke();ctx.restore();};
 ctx.fillStyle=m.theme?.floor||C.floor;ctx.fillRect(0,0,24,16);
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  if(m.tiles[y][x]==='#'){ctx.fillStyle=m.theme?.wall||C.wall;ctx.fillRect(x,y,1,1);ctx.fillStyle=C.wallTop;ctx.fillRect(x+.04,y+.04,.92,.16);}
  else{ctx.strokeStyle='#c8d5d9';ctx.lineWidth=.015;ctx.strokeRect(x,y,1,1);if((x*7+y*13)%19===0){ctx.fillStyle='#cfdcdf';ctx.fillRect(x+.25,y+.25,.5,.5);}}
 }
 for(const l of m.labels)if(!(s.objectives||[]).some(o=>Math.hypot(o.x-l.x,o.y-l.y)<3.5))text(l.text,l.x,l.y,.31,'#8aa0a9');
 // The sanctuary is a destination on the map, not a separate counter to decode.
 const ex=m.exit;ctx.fillStyle='#a3dbc9';ctx.fillRect(ex.x,ex.y,ex.w,ex.h);ctx.save();ctx.beginPath();ctx.rect(ex.x,ex.y,ex.w,ex.h);ctx.clip();
 for(let x=ex.x-5;x<ex.x+ex.w+5;x+=.6)line({x,y:ex.y},{x:x+ex.h,y:ex.y+ex.h},'#8acbb855',.11);ctx.restore();
 ctx.strokeStyle='#398f7b';ctx.lineWidth=.07;ctx.setLineDash([.2,.13]);ctx.strokeRect(ex.x,ex.y,ex.w,ex.h);ctx.setLineDash([]);
 if(s.phase==='deploy'&&s.version>=2){ctx.fillStyle='#173e4924';ctx.fillRect(0,0,24,ex.y);ctx.fillRect(0,ex.y,ex.x,ex.h);ctx.fillRect(ex.x+ex.w,ex.y,24-ex.x-ex.w,ex.h);ctx.fillRect(0,ex.y+ex.h,24,16-ex.y-ex.h);}
 if(evac&&evac.phase!=='idle'){
  const blocked=['contested','unguarded'].includes(evac.phase),color=blocked?'#ad3a52':'#267d66';
  text(evac.phase==='complete'?'✓ 已撤离':evac.phase==='unpowered'?'ϟ 等待供电':evac.phase==='gathering'?(s.version>=6?'等待护卫返回':'等待呼叫接驳'):evac.phase==='called'?'准备接驳':blocked?'Ⅱ 读秒暂停':'守住 '+Math.ceil((evac.required-evac.progress)/30)+' 秒',ex.x+ex.w/2,ex.y+.65,.38,color);
  ctx.fillStyle='#518b7833';ctx.fillRect(ex.x+.35,ex.y+1.14,ex.w-.7,.15);ctx.fillStyle=color;ctx.fillRect(ex.x+.35,ex.y+1.14,(ex.w-.7)*evac.progress/evac.required,.15);
 }else{if(!portrait)text('＋',ex.x+ex.w/2,ex.y+1,.8,'#348773');text(s.phase==='deploy'&&s.version>=2?'接 应 区':'撤 离 区',portrait?ex.x+.35:ex.x+ex.w/2,portrait?ex.y+ex.h/2:ex.y+1.75,.36,'#296e5f');}
 for(let i=0;i<3;i++)chevron(ex.x+ex.w+.25+i*.3,ex.y+ex.h/2,'#38977d',Math.PI);
 for(const crate of s.crates||[]){
  if(crate.claimed){if(crate.alertTick>s.tick){circle(crate.x,crate.y,.8,null,'#bf4c5c',.08);label('⚠ '+Math.ceil((crate.alertTick-s.tick)/30)+'s',crate.x,crate.y,-.9,.36,'#a9364e');}continue;}
  const rapid=crate.reward==='overdrive';circle(crate.x,crate.y,.85,null,rapid?'#b1773f88':'#799b8688',.035);if(rapid){const entry=m.entrances.filter((e,i)=>!e.evacOnly&&!entranceSealed(s,i)).sort((a,b)=>Math.hypot(a.x-crate.x,a.y-crate.y)-Math.hypot(b.x-crate.x,b.y-crate.y))[0];if(entry)line(crate,entry,'#b1773f66',.035);}ctx.fillStyle=rapid?'#f1b861':'#f6dc96';ctx.fillRect(crate.x-.33,crate.y-.28,.66,.56);ctx.strokeStyle='#a77935';ctx.lineWidth=.06;ctx.strokeRect(crate.x-.33,crate.y-.28,.66,.56);text(rapid?'ϟ':'+',crate.x,crate.y,.5,'#95692e');label(rapid?'速射 '+crate.seconds+'s · ⚠'+crate.warning+'s':'+1',crate.x,crate.y,.65,.28,'#916832');
 }
 if(s.overdriveUntil>s.tick){const u=s.soldiers.find(u=>u.hp>0&&u.role==='shield');if(u){circle(u.x,u.y,.48,null,'#edaf4b',.08);text('ϟ '+Math.ceil((s.overdriveUntil-s.tick)/30)+'s',u.x,u.y-.8,.32,'#9b630f');}}
 for(const o of s.objectives||[]){
  const color=o.done?'#2b9876':o.type==='nest'?'#9252a2':o.type==='power'?'#887030':'#346e8a';
  if(['seal','turret','radio'].includes(o.type)){
   const broken=o.type==='turret'&&o.hp<=0,tint=broken?'#8d7774':color;
   if(!o.done){circle(o.x,o.y,1.8,o.active?'#a7e0d640':'#d7e8e630',tint+'77',.04);ctx.beginPath();ctx.arc(o.x,o.y,.7,-Math.PI/2,-Math.PI/2+Math.PI*2*o.progress/o.required);ctx.strokeStyle=tint;ctx.lineWidth=.12;ctx.stroke();}
   if(o.type==='turret'){
    ctx.fillStyle=broken?'#a6a09b':o.done?'#85baa9':'#b1bac0';ctx.fillRect(o.x-.45,o.y-.4,.9,.8);circle(o.x,o.y,.3,broken?'#796a66':'#4c7380',tint);
    for(const offset of [-.1,.1])line({x:o.x-Math.sin(o.angle)*offset,y:o.y+Math.cos(o.angle)*offset},{x:o.x+Math.cos(o.angle)*.85-Math.sin(o.angle)*offset,y:o.y+Math.sin(o.angle)*.85+Math.cos(o.angle)*offset},tint,.1);
    if(o.done&&!broken){ctx.fillStyle='#6c8385';ctx.fillRect(o.x-.5,o.y+.6,1,.09);ctx.fillStyle='#4fb28f';ctx.fillRect(o.x-.5,o.y+.6,o.hp/o.maxHp,.09);}
   }else if(o.type==='seal'){
    ctx.fillStyle=o.done?'#91ccb3':'#e3c88e';ctx.fillRect(o.x-.4,o.y-.4,.8,.8);text('▥',o.x,o.y,.65,tint);const entry=m.entrances[o.entry];line(o,entry,tint+'88',.04);
   }else{
    circle(o.x,o.y,.42,o.done?'#a9dbd6':'#d3c5e2',tint,.07);line({x:o.x,y:o.y+.25},{x:o.x,y:o.y-.65},tint,.09);circle(o.x,o.y-.65,.13,'#fff4b6',tint,.05);
    if(o.done&&o.active){const angle=reduced?-.5:s.tick/55;ctx.save();ctx.translate(o.x+Math.cos(angle)*1.1,o.y+Math.sin(angle)*.65);ctx.rotate(angle+Math.PI/2);ctx.beginPath();for(const [i,[x,y]]of [[0,-.45],[.12,-.05],[.46,.15],[.45,.26],[.1,.14],[.1,.35],[-.1,.35],[-.1,.14],[-.45,.26],[-.46,.15],[-.12,-.05]].entries())i?ctx.lineTo(x,y):ctx.moveTo(x,y);ctx.closePath();ctx.fillStyle='#edc578';ctx.fill();ctx.strokeStyle=tint;ctx.lineWidth=.06;ctx.stroke();ctx.restore();}
   }
   const status=broken?'已损毁':!o.done?(o.blocked?'先清敌':o.active?'守住 '+Math.ceil((o.required-o.progress)/30)+'s':'靠近 '+o.seconds+'s'):o.type==='seal'?'已封锁':o.type==='turret'?'自动开火':o.resupply?'补给 '+Math.ceil(o.resupply/30)+'s':'空援就位';
   label(o.name+' · '+status,o.x,o.y,-.95,.32,tint);
  }else if(o.type==='power'){
   circle(o.x,o.y,1.8,o.active?'#fbe5a33b':'#ecdc9720',color+'88',.035);ctx.fillStyle=o.done?'#bde8d2':'#f2d893';ctx.fillRect(o.x-.38,o.y-.45,.76,.9);text('ϟ',o.x,o.y,.8,color);
   ctx.beginPath();ctx.arc(o.x,o.y,.65,-Math.PI/2,-Math.PI/2+Math.PI*2*o.progress/o.required);ctx.strokeStyle=color;ctx.lineWidth=.13;ctx.stroke();
   label(o.done?'✓ 供电恢复':o.blocked?'ϟ 清除周围丧尸':'ϟ 靠近守住 '+Math.ceil((o.required-o.progress)/30)+' 秒',o.x,o.y,-1,.34,color);
  }else if(o.type==='nest'){
   if(o.done){circle(o.x,o.y,.4,'#797d6e55');label('✓ 已摧毁',o.x,o.y,-.7,.3,'#45826b');continue;}
   circle(o.x,o.y,.7,'#b68cbd44',color,.06);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;circle(o.x+Math.cos(a)*.3,o.y+Math.sin(a)*.3,.24,'#ad76a9',color,.04);}circle(o.x,o.y,.25,'#e1b573');
   label(o.name,o.x,o.y,-1,.33,color);label(Math.max(0,Math.ceil((o.nextSpawn-s.tick)/30))+' 秒增援',o.x,o.y,.95,.29,color);
   ctx.fillStyle='#62345e';ctx.fillRect(o.x-.5,o.y+.65,1,.1);ctx.fillStyle='#e49ab5';ctx.fillRect(o.x-.5,o.y+.65,o.hp/o.maxHp,.1);
  }else if(o.type==='convoy'){
   if(!o.done){ctx.save();ctx.setLineDash([.18,.2]);let last=o;for(const target of o.waypoints.slice(o.checkpoint)){line(last,target,'#538f9a77',.055);last=target;}ctx.restore();circle(o.x,o.y,3.6,null,'#36819e55',.035);}
   ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.angle||Math.PI);ctx.fillStyle='#34566a';for(const y of [-.44,.32]){ctx.fillRect(-.38,y,.25,.12);ctx.fillRect(.2,y,.25,.12);}ctx.fillStyle=o.done?'#82c5a5':'#ddbd77';ctx.fillRect(-.6,-.33,1.2,.66);ctx.fillStyle='#5891a3';ctx.fillRect(.15,-.26,.25,.52);ctx.restore();
   label(o.done?'✓ 车队已抵达':o.blocked?'救援车 · 清除堵路敌人':o.active?'救援车 · 行进中':'救援车 · 靠近护送',o.x,o.y,-.95,.33,color);
   ctx.fillStyle='#526d72';ctx.fillRect(o.x-.6,o.y+.55,1.2,.1);ctx.fillStyle='#64bf9b';ctx.fillRect(o.x-.6,o.y+.55,1.2*o.hp/o.maxHp,.1);
  }
 }
 for(const r of s.refuges||[]){
  if(r.released){if(r.breached){ctx.save();ctx.setLineDash([.12,.15]);circle(r.x,r.y,r.r,null,'#ae5e6377',.06);ctx.restore();}continue;}
  const danger=r.blocked||r.hp<r.maxHp*.4,color=danger?'#b44858':'#9d7937';
  circle(r.x,r.y,r.r+.2,danger?'#df71851c':'#efc66f1c',color,.055);
  // A shield outline and health bar mark the refuge as something to defend.
  const x=r.x,y=r.y-r.r-.45;ctx.beginPath();ctx.moveTo(x-.18,y-.18);ctx.lineTo(x+.18,y-.18);ctx.lineTo(x+.15,y+.08);ctx.lineTo(x,y+.22);ctx.lineTo(x-.15,y+.08);ctx.closePath();ctx.fillStyle='#f6e1a4';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=.055;ctx.stroke();
  ctx.fillStyle='#a29578';ctx.fillRect(r.x-.65,r.y+r.r+.25,1.3,.11);ctx.fillStyle=danger?'#d0646c':'#baa055';ctx.fillRect(r.x-.65,r.y+r.r+.25,1.3*r.hp/r.maxHp,.11);
  if(r.active){ctx.beginPath();ctx.arc(r.x,r.y,r.r+.3,-Math.PI/2,-Math.PI/2+Math.PI*2*r.progress/r.required);ctx.strokeStyle='#398e70';ctx.lineWidth=.12;ctx.stroke();}

 }
 for(const d of s.decoys||[]){const time=Math.ceil((d.expires-s.tick)/30);circle(d.x,d.y,.3,'#c5a3da','#7b5494');circle(d.x,d.y,.6+(reduced?0:s.tick%30/35),null,'#9c74b588',.05);text('◉',d.x,d.y,.38,'#684179');text('诱饵 '+time+'s',d.x,d.y-.7,.29,'#74458b');for(const z of s.zombies)if(z.target===d.id)line(z,d,'#9863ad66',.035);}
 if(support&&hover){const artillery=support==='artillery',valid=artillery?walkable(s,hover.x,hover.y):s.soldiers.some(u=>u.hp>0&&Math.hypot(u.x-hover.x,u.y-hover.y)<=4&&lineOfSight(s,u,hover)),color=valid?(artillery?'#b77824':support==='medic'?'#318a63':'#9460ad'):'#af5360';circle(hover.x,hover.y,artillery?3:support==='medic'?2.4:6,color+'18',color+'88',.04);text(artillery?'✦ 炮击':support==='medic'?'+55':'诱敌 6 秒',hover.x,hover.y-.6,.4,color);}
 for(const d of m.doors){
  const g=s.gates.find(g=>g.id===d.id&&g.hp>0),v=d.vertical;
  ctx.fillStyle=g?'#7bbfac':building?'#b6efda':'#b8cbc9';ctx.fillRect(d.x-(v?.21:.49),d.y-(v?.49:.21),v?.42:.98,v?.98:.42);
  if(g){if(g.hitTick>s.tick-6)circle(g.x,g.y,.6,'#ffe4b988');if(g.hp<g.maxHp*.6){line({x:g.x-.13,y:g.y-.3},{x:g.x+.12,y:g.y},'#8b5143',.09);line({x:g.x+.12,y:g.y},{x:g.x-.15,y:g.y+.3},'#8b5143',.09);}line({x:d.x-(v?0:.4),y:d.y-(v?.4:0)},{x:d.x+(v?0:.4),y:d.y+(v?.4:0)},'#32715f',.12);ctx.fillStyle='#244b40';ctx.fillRect(d.x-.4,d.y+.6,.8,.08);ctx.fillStyle=C.exit;ctx.fillRect(d.x-.4,d.y+.6,.8*g.hp/g.maxHp,.08);}
  if(building&&!g){circle(d.x,d.y,.67,'#4ecba52b','#237f68',.055);text('+',d.x,d.y,.7,'#237f68');}
 }
 const chosen=s.soldiers.filter(u=>u.hp>0&&(selectedIds?selectedIds.includes(u.id):selected==='all'||u.group===selected));
 for(const u of s.version>=6?chosen.filter(u=>u.role==='shield').slice(0,1):chosen){
  if(u.path.length){ctx.beginPath();ctx.moveTo(u.x,u.y);for(const p of u.path)ctx.lineTo(p.x,p.y);ctx.strokeStyle='#2787ab88';ctx.lineWidth=.06;ctx.setLineDash([.16,.13]);ctx.stroke();ctx.setLineDash([]);const end=u.path.at(-1);circle(end.x,end.y,.22,null,'#2688b0',.06);}
 }
 if(hover&&!building&&walkable(s,hover.x,hover.y,'human',.3)&&!['ended'].includes(s.phase)){circle(hover.x,hover.y,.25,null,'#2b8ba9',.04);line({x:hover.x-.4,y:hover.y},{x:hover.x+.4,y:hover.y},'#2b8ba9',.025);line({x:hover.x,y:hover.y-.4},{x:hover.x,y:hover.y+.4},'#2b8ba9',.025);}
 for(const [i,e]of m.entrances.entries()){
  if(entranceSealed(s,i)){ctx.fillStyle='#468b79';ctx.fillRect(e.x-.75,e.y>m.h/2?m.h-.96:.2,1.5,.76);text('✓',e.x,e.y>m.h/2?m.h-.58:.58,.48,'#e9fff6');continue;}
  const next=s.schedule.slice(s.spawned).find(w=>w.entry===i),wait=next?(next.tick-s.tick)/RESCUE_HZ:null,imminent=wait!==null&&wait<5;
  const alpha=imminent&&!reduced?.65+.35*Math.sin(s.tick*.25):1;ctx.globalAlpha=alpha;
  const bottom=e.y>m.h/2,edgeY=bottom?m.h-.96:.2,labelY=e.y+(bottom?-.8:.7);ctx.fillStyle=imminent?'#b94762':'#704d60';ctx.fillRect(e.x-.75,edgeY,1.5,.76);text(portrait?(bottom?'▶':'◀'):(bottom?'▲':'▼'),e.x,edgeY+.36,.45,'#fff');
  if(next){text(`${next.assault?'⚠ ':''}${Math.max(0,Math.ceil(wait))}s`,e.x,labelY,.38,imminent?'#a2314e':'#89566a');}else if(e.evacOnly&&!s.evac?.alerts)text('撤离信号',e.x,labelY,.27,'#89566a');ctx.globalAlpha=1;
 }
 for(const c of s.civilians.filter(c=>['sheltered','waiting','following','boarding'].includes(c.status))){
  if(c.status==='following'){const leader=s.soldiers.find(u=>u.id===c.leader&&u.hp>0);if(leader&&Math.hypot(leader.x-c.x,leader.y-c.y)<3&&lineOfSight(s,c,leader))line(c,leader,'#b68b3f55',.035);}
  circle(c.x,c.y+.07,c.r+.04,'#183c4d25');circle(c.x,c.y,c.r,C.civilian,'#9c7538',.035);circle(c.x,c.y-.045,.045,'#fff3cb');
  if(c.avoidingUntil>s.tick){chevron(c.x,c.y-.4,'#b28331',c.angle);}
  else if(c.status==='waiting'){text('·',c.x,c.y-.4,.45,'#b28331');}
  if(c.hp<c.maxHp){ctx.fillStyle='#b76552';ctx.fillRect(c.x-.2,c.y+.32,.4*c.hp/c.maxHp,.055);}
  if(c.status==='boarding')circle(c.x,c.y,.27,null,'#429b83',.045);
  if(c.infection){ctx.beginPath();ctx.arc(c.x,c.y,.32,-Math.PI/2,-Math.PI/2+Math.PI*2*c.infection/(s.difficulty==='challenge'?1:s.version>=7?24:18));ctx.strokeStyle='#c23a5b';ctx.lineWidth=.09;ctx.stroke();text('!',c.x,c.y-.6,.38,'#ad2347');}
 }
 for(const z of s.zombies){
  const mutant=mutants[z.mutation];
  if(s.version===10&&z.aim){
   const bomber=z.mutation==='bomber',color=bomber?'#be542e':'#bd314e';ctx.save();ctx.setLineDash([.16,.14]);line(z,z.aim,color+'bb',.045);ctx.restore();
   if(bomber)circle(z.aim.x,z.aim.y,1.35,'#df76461c',color,.055);
   else{circle(z.aim.x,z.aim.y,.25,null,color,.06);line({x:z.aim.x-.4,y:z.aim.y},{x:z.aim.x+.4,y:z.aim.y},color,.045);}
  }
  if(s.version>=10&&s.achievements.evacuated!==null&&s.zombies.length<=8){circle(z.x,z.y,.5,null,'#bd3b57',.05);label('▼',z.x,z.y,-.65,.32,'#a72e49');}
  if(m.mode==='clear'&&m.seconds-s.tick/30<=20){circle(z.x,z.y,.55,null,'#bd3b57',.08);text('▼',z.x,z.y-.8,.42,'#a72e49');}
  if(raging){circle(z.x,z.y,z.r+.1,null,'#e46d3c',.045);chevron(z.x,z.y-.42,'#bd4629',-Math.PI/2);}
  circle(z.x,z.y+.07,z.r+.06,'#69324424');circle(z.x,z.y,z.r,!reduced&&z.hitTick>s.tick-3?'#fff3cb':mutant?mutant.color:z.brute?'#8a4a6f':raging?'#ec815d':C.zombie,'#973d58',.045);
  const dx=Math.cos(z.angle),dy=Math.sin(z.angle);circle(z.x+dx*.1-dy*.07,z.y+dy*.1+dx*.07,.027,'#613342');circle(z.x+dx*.1+dy*.07,z.y+dy*.1-dx*.07,.027,'#613342');
  if(z.mutation==='breaker'){circle(z.x,z.y,z.r+.07,null,'#e5bd8b',.11);for(const a of [z.angle-.7,z.angle+.7])line({x:z.x+Math.cos(a)*.18,y:z.y+Math.sin(a)*.18},{x:z.x+Math.cos(a)*.43,y:z.y+Math.sin(a)*.43},'#5c3c56',.15);}
  else if(z.brute)circle(z.x,z.y,z.r+.05,null,'#e1ae79',.08);
  if(z.mutation==='gunner'){line({x:z.x+dx*.12,y:z.y+dy*.12},{x:z.x+dx*.65,y:z.y+dy*.65},'#60313e',.14);circle(z.x-dx*.13,z.y-dy*.13,.13,'#d1a778');}
  if(z.mutation==='bomber'){circle(z.x-dx*.19,z.y-dy*.19,.2,'#474a2d','#dbbd60',.07);circle(z.x+dx*.34,z.y+dy*.34,.11,'#f2c46e','#8f5729',.045);}
  if(z.mutation==='runner'||!z.mutation&&z.fast){chevron(z.x-dx*.28,z.y-dy*.28,'#c16e29',z.angle);chevron(z.x-dx*.44,z.y-dy*.44,'#c16e29',z.angle);}

  if(z.hp<z.maxHp){ctx.fillStyle='#ad4962';ctx.fillRect(z.x-.22,z.y-.36,.44*z.hp/z.maxHp,.045);}
 }
 for(const u of s.soldiers){
  if(u.hp<=0){line({x:u.x-.14,y:u.y-.14},{x:u.x+.14,y:u.y+.14},'#668692',.06);line({x:u.x-.14,y:u.y+.14},{x:u.x+.14,y:u.y-.14},'#668692',.06);continue;}
  const picked=chosen.includes(u),dx=Math.cos(u.angle),dy=Math.sin(u.angle);
  if(picked){circle(u.x,u.y,u.r+.16,'#81d6f34d','#f3ffff',.13);circle(u.x,u.y,u.r+.16,null,'#167aaa',.06);}
  circle(u.x,u.y+.08,u.r+.03,'#183c4d35');line(u,{x:u.x+dx*.42,y:u.y+dy*.42},'#224759',.12);
  circle(u.x,u.y,u.r,!reduced&&u.hitTick>s.tick-3?'#fff':C.soldier,'#246785',.05);circle(u.x-dx*.05,u.y-dy*.05,.09,'#a0e0f7');
  if(u.role==='gunner')for(const offset of [-.09,.09])line({x:u.x-dy*offset,y:u.y+dx*offset},{x:u.x+dx*.55-dy*offset,y:u.y+dy*.55+dx*offset},'#275067',.075);if(u.role==='grenadier')circle(u.x+dx*.35,u.y+dy*.35,.14,'#efb364','#675043');
  if(u.role==='shield'){ctx.beginPath();ctx.arc(u.x,u.y,.36,u.angle-.9,u.angle+.9);ctx.lineWidth=.1;ctx.strokeStyle='#e6f5fa';ctx.stroke();}
  ctx.fillStyle='#536f7b';ctx.fillRect(u.x-.25,u.y+.4,.5,.055);ctx.fillStyle='#4fab9c';ctx.fillRect(u.x-.25,u.y+.4,.5*u.hp/u.maxHp,.055);
  if(u.reload){ctx.beginPath();ctx.arc(u.x,u.y,.32,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-u.reload/(s.version>=7?u.role==='gunner'?26:u.role==='grenadier'?32:22:s.version>=5?30:u.role==='rifle'?42:36)));ctx.strokeStyle='#fff6c4';ctx.lineWidth=.05;ctx.stroke();}
  if(s.version<6)text(String(u.group+1),u.x,u.y-.47,.23,'#256584');
  else if(u.intent==='cover'||u.intent==='protect'){circle(u.x,u.y,u.r+.24,null,u.intent==='protect'?'#34876d':'#ba8637',.045);text(u.intent==='protect'?'掩护':'避险',u.x,u.y-.65,.24,u.intent==='protect'?'#28715e':'#996928');}
 }
 for(const b of s.bullets){if(b.kind==='grenade'){circle(b.x,b.y,.14,'#ffc16b','#a26930',.035);}else line({x:b.x-b.dx*(b.kind==='gunner'?.44:.28),y:b.y-b.dy*(b.kind==='gunner'?.44:.28)},b,b.kind==='gunner'?'#ffdb7e':'#fff7c0',b.kind==='gunner'?.09:.065);}
 for(const b of s.version===10?s.enemyBullets:[])line({x:b.x-b.dx*.5,y:b.y-b.dy*.5},b,'#c63a51',.09);
 for(const b of s.version===10?s.enemyBombs:[]){
  const pending=s.tick<b.impact;circle(b.x,b.y,b.radius,pending?'#df764634':'#bd583344',pending?'#bd512b':'#9d5034',.065);
  if(pending){text('! '+Math.max(0,(b.impact-s.tick)/30).toFixed(1),b.x,b.y,.34,'#a33a24');}
  else for(let i=0;i<5;i++){const a=i*Math.PI*2/5;chevron(b.x+Math.cos(a)*.7,b.y+Math.sin(a)*.7,'#d87834',-Math.PI/2);}
 }
 for(const strike of s.airstrikes||[]){
  circle(strike.x,strike.y,strike.radius,'#efba5528','#a76d28',.07);const r=strike.radius;
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])line({x:strike.x+Math.cos(a)*(r-.25),y:strike.y+Math.sin(a)*(r-.25)},{x:strike.x+Math.cos(a)*(r+.25),y:strike.y+Math.sin(a)*(r+.25)},'#a76d28',.08);
  text('✦ '+Math.max(0,(strike.impact-s.tick)/30).toFixed(1),strike.x,strike.y,.38,'#8c5a22');
 }
 for(const e of s.events){
  const age=s.tick-e.tick,p=age/30;if(age<0||age>32)continue;ctx.globalAlpha=Math.max(0,1-p);
  if(e.kind==='shot'&&age<4&&!reduced){const x=e.x+Math.cos(e.angle)*.46,y=e.y+Math.sin(e.angle)*.46;circle(x,y,.12,'#fff6c3');}
  if(['blast','enemyBlast'].includes(e.kind)&&age<16){circle(e.x,e.y,reduced?.45:.25+e.radius*Math.min(1,age/9),'#f8b85555','#e8953d',.09);if(!reduced)for(let i=0;i<8;i++){const a=i*Math.PI/4;line({x:e.x+Math.cos(a)*p,y:e.y+Math.sin(a)*p},{x:e.x+Math.cos(a)*p*3,y:e.y+Math.sin(a)*p*3},'#ffefb3',.08);}}
  if(e.kind==='airBlast'&&age<24){circle(e.x,e.y,reduced?e.radius:.3+e.radius*Math.min(1,age/8),'#f6cf7b66','#cf812e',.12);circle(e.x,e.y,.55,'#fff5ca99');if(age<8&&!reduced)line({x:e.x-1.2,y:e.y-4},{x:e.x,y:e.y},'#fff0b8',.16);}
  if(e.kind==='hit'&&age<10&&!reduced)for(let i=0;i<3;i++){const a=i*2.2+e.id;line({x:e.x+Math.cos(a)*.2,y:e.y+Math.sin(a)*.2},{x:e.x+Math.cos(a)*(.25+p),y:e.y+Math.sin(a)*(.25+p)},'#ffeeb0',.05);}
  if(['death','infection','fallen','rescue','build','order','break','refugeBreach'].includes(e.kind)){
   const color=e.kind==='rescue'?'#218e73':e.kind==='order'?'#2187ad':e.kind==='build'?'#51a58b':'#b64463';circle(e.x,e.y,.18+(reduced?.1:p*.7),null,color,.06);
   if(e.kind==='rescue')text('+1',e.x,e.y-.5-p*.5,.38,'#247e67');
   if(e.kind==='infection')text('感染',e.x,e.y-.5-p*.5,.32,'#aa2d4c');
   if(['death','break','refugeBreach'].includes(e.kind)&&!reduced)for(let i=0;i<4;i++){const a=i*Math.PI/2+.3;circle(e.x+Math.cos(a)*p*.8,e.y+Math.sin(a)*p*.8,.055,'#b5526c');}
  }
  if(e.kind==='overdrive'){circle(e.x,e.y,.4+p*.7,null,'#e9b34c',.08);text('速射 25s',e.x,e.y-.5-p*.4,.4,'#a56712');}
  if(e.kind==='medic'||e.kind==='supply'){circle(e.x,e.y,.4+p*.6,null,'#29946b',.06);text(e.kind==='supply'?'补给 +1':e.amount?'+'+e.amount:'抢救',e.x,e.y-.4-p*.4,.38,'#217b56');}
  ctx.globalAlpha=1;
 }
 // Pin each group above combat effects in screen coordinates, including on the rotated map.
 function pin(label,world,offset,fill,edge,ink){
  const anchor=rescueToCanvas(world,width,height),font=Math.max(12*dpr,Math.min(17*dpr,unit*.35));
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.font=`700 ${font}px system-ui,"PingFang SC",sans-serif`;
  const half=ctx.measureText(label).width/2+font*.56,h=font*1.55;
  const x=Math.max(half+2,Math.min(width-half-2,anchor.x)),y=Math.max(h/2+2,Math.min(height-h/2-2,anchor.y+offset));
  ctx.strokeStyle=edge;ctx.lineWidth=1.5*dpr;ctx.beginPath();
  ctx.moveTo(x,y);ctx.lineTo(anchor.x,anchor.y);ctx.stroke();
  ctx.beginPath();ctx.roundRect(x-half,y-h/2,half*2,h,h/2);
  ctx.fillStyle=fill;ctx.fill();ctx.stroke();ctx.fillStyle=ink;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y);ctx.restore();
 }
 for(const r of s.refuges||[]){
  const people=s.civilians.filter(c=>c.refuge===r.id&&(c.status==='sheltered'||c.status==='waiting'));
  if(!people.length)continue;
  const center={x:0,y:0};
  for(const c of people){center.x+=c.x/people.length;center.y+=c.y/people.length;}
  const urgent=r.blocked||r.breached||r.hp<r.maxHp*.4;
  const label=r.active&&!r.blocked?'接应 '+Math.ceil((r.required-r.progress)/RESCUE_HZ)+'s · '+people.length:'待救 '+people.length;
  pin(label,center,-Math.max(unit*1.65,22*dpr),'#fff1ba',urgent?'#aa412d':'#967030','#4c3925');
 }
 for(const mark of reinforcementMarks){
  const age=s.tick-mark.tick,entrance=m.entrances[mark.entry];
  if(age<0||age>=90||!entrance||entranceSealed(s,mark.entry))continue;
  if(!reduced)circle(entrance.x,entrance.y,0.45+(age%30)/24,null,'#d04c50',.08);
  pin('增援 +'+mark.count,entrance,-Math.max(unit*.8,16*dpr),'#8c3148','#fff1df','#fff6df');
 }
 if(!s.refuges?.length&&s.level===1&&(s.phase==='deploy'||s.phase==='running'&&s.tick<300)&&!orderMarker&&!s.soldiers.some(u=>u.path.length)){
  const civilians=s.civilians.filter(c=>['sheltered','waiting'].includes(c.status)),u=chosen[0];
  if(civilians.length){const x=civilians.reduce((n,c)=>n+c.x,0)/civilians.length,y=Math.min(...civilians.map(c=>c.y))-1;
   circle(x,y,.45,'#fff1caaa','#a77935',.045);text(portrait?'←':'↓',x,y,.6,'#896329');label('接应',x,y,-.8,.42,'#896329');
   if(u)label('你',u.x,u.y,-.85,.4,'#17698a');
  }
 }
 if(selectionBox){const b=selectionBox,x=Math.min(b.x,b.x2),y=Math.min(b.y,b.y2),w=Math.abs(b.x2-b.x),h=Math.abs(b.y2-b.y);ctx.fillStyle='#278db52a';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#eaffff';ctx.lineWidth=.12;ctx.strokeRect(x,y,w,h);ctx.strokeStyle='#157797';ctx.lineWidth=.05;ctx.strokeRect(x,y,w,h);}
 if(movePreview){ctx.setLineDash([.16,.16]);for(const u of chosen)line(u,movePreview,'#2187ad99',.045);ctx.setLineDash([]);circle(movePreview.x,movePreview.y,.36,null,'#187c9f',.07);}
 if(orderMarker){const p=orderMarker,color=p.ok?'#167c9e':'#b63d53';circle(p.x,p.y,.5,'#f5ffffb0',color,.07);text(p.ok?'↓':'×',p.x,p.y,.55,color);text(p.ok?p.count+' 人 →': '不可到达',p.x,Math.max(.6,p.y-.8),.4,color);}
 canvas.dataset.phase=s.phase;canvas.dataset.tick=String(s.tick);canvas.dataset.saved=String(s.saved);canvas.dataset.lost=String(s.lost);canvas.dataset.kills=String(s.kills);
 canvas.dataset.mapOrientation=portrait?'portrait':'landscape';
 canvas.dataset.evac=evac?.phase||'legacy';canvas.dataset.evacProgress=String(evac?.progress||0);canvas.dataset.raging=String(raging);canvas.dataset.boarding=String(s.civilians.filter(c=>c.status==='boarding').length);
 canvas.dataset.supplies=String(s.supplies??0);canvas.dataset.decoys=String(s.decoys?.length||0);
 canvas.dataset.overdrive=String(Math.max(0,(s.overdriveUntil||0)-s.tick));canvas.dataset.version=String(s.version);canvas.dataset.level=String(s.level);canvas.dataset.enemies=String(s.zombies.length);canvas.dataset.objectives=JSON.stringify((s.objectives||[]).map(({id,done,active,progress,hp})=>({id,done,active,progress,hp})));
 canvas.dataset.achievements=JSON.stringify(s.achievements||{});canvas.dataset.artillery=JSON.stringify(s.artillery||{});canvas.dataset.refuges=JSON.stringify((s.refuges||[]).map(({id,hp,released,breached})=>({id,hp,released,breached})));canvas.dataset.mutants=JSON.stringify(Object.fromEntries(Object.keys(mutants).map(k=>[k,s.zombies.filter(z=>z.mutation===k).length])));canvas.dataset.enemyAttacks=String((s.enemyBullets?.length||0)+(s.enemyBombs?.length||0));
 canvas.dataset.selected=chosen.map(u=>u.id).join(',');canvas.dataset.selecting=String(!!selectionBox);canvas.dataset.order=orderMarker?(orderMarker.ok?'accepted':'rejected'):'';
}
