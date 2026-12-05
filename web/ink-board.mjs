import {INK_RULES as R,INK_MAPS,inkStride,recentInkReclaims} from '../src/ink.mjs';
import {clamp} from '../src/common.mjs';
import {localGameStorage} from './storage.mjs';
export const INK_COLORS=['#13bdb2','#ff795b'];
const edges=['#057d81','#ba392e'];
export function inkView(width,height,focus=null,mode='auto',previous=null){
  const turn=height>width*1.15,ww=turn?R.height:R.width,hh=turn?R.width:R.height;
  const full=Math.max(.01,Math.min((width-12)/ww,(height-12)/hh));
  const compact=width<=600||height<=500;
  const near=focus&&(mode==='near'||mode==='auto'&&compact);
  let scale=full;
  if(near)scale=Math.min(full*1.8,Math.max(.98,mode==='near'?full*1.35:full));
  const following=scale>full+.001;
  const reuse=previous?.width===width&&previous.height===height&&previous.scale===scale;
  function origin(size,world,at,old){
    if(size>=world*scale)return (size-world*scale)/2;
    // Keep the view steady inside the central band, and stop the camera at the edge of the arena.
    const start=reuse?old:size*.5-at*scale;
    const offset=clamp(start,size*.42-at*scale,size*.58-at*scale);
    return clamp(offset,size-6-world*scale,6);
  }
  const x=following?origin(width,ww,turn?focus.y:focus.x,previous?.x):(width-ww*scale)/2;
  const y=following?origin(height,hh,turn?R.width-focus.x:focus.y,previous?.y):(height-hh*scale)/2;
  return {width,height,turn,scale,x,y,following};
}
export function inkWorldPoint(view,x,y){x=(x-view.x)/view.scale;y=(y-view.y)/view.scale;return view.turn?{x:R.width-y,y:x}:{x,y};}
export function inkScreenVector(view,x,y){return view.turn?{x:-y,y:x}:{x,y};}
export function inkPointerAngle(view,fraction,player,fallback){
  if(!fraction||!view)return fallback;
  const at=inkWorldPoint(view,fraction.x*view.width,fraction.y*view.height);
  const dx=at.x-player.x,dy=at.y-player.y;
  return Math.hypot(dx,dy)>4?Math.atan2(dy,dx):fallback;
}
// The collision grid stores one owner per cell. Draw contours between cell
// centres so the colour under each player stays faithful to the simulation.
function makeInkTiles() {
  const tiles = new Map();
  const palettes = ['#21aa9e', '#e97b62'];
  const corners = [[0, 0], [12, 0], [12, 12], [0, 12]];
  const edges = [[6, 0], [12, 6], [6, 12], [0, 6]];

  function paintPatch(ctx, values, owner) {
    const active = values.map(value => value === owner);
    const count = active.filter(Boolean).length;
    if (!count) return;
    ctx.fillStyle = palettes[owner - 1];
    if (count === 4) { ctx.fillRect(0, 0, 12, 12); return; }
    // For diagonal pairs use two separate corner patches: two distant splashes
    // only visually join once the connecting cell is actually captured.
    for (let start = 0; start < 4; start++) {
      if (!active[start] || active[(start + 3) % 4]) continue;
      const firstEdge = edges[(start + 3) % 4];
      ctx.beginPath();
      ctx.moveTo(...firstEdge);
      let end = start;
      while (active[end]) {
        ctx.lineTo(...corners[end]);
        if (!active[(end + 1) % 4]) break;
        end = (end + 1) % 4;
      }
      ctx.lineTo(...edges[end]);
      ctx.quadraticCurveTo(6, 6, ...firstEdge);
      ctx.fill();
    }
  }
  return function tile(a, b, c, d) {
    const key = a + 3*b + 9*c + 27*d;
    if (!tiles.has(key)) {
      const img = document.createElement('canvas');
      img.width = img.height = 12;
      const ctx = img.getContext('2d');
      ctx.fillStyle = '#e1e7de';
      ctx.fillRect(0, 0, 12, 12);
      paintPatch(ctx, [a,b,c,d], 1);
      paintPatch(ctx, [a,b,c,d], 2);
      tiles.set(key, img);
    }
    return tiles.get(key);
  };
}

function drawJets(ctx, state, reducedMotion, playerId) {
  // Draw behind the player rings and cover. Width, endpoints and occlusion
  // follow the actual three simulated spray lanes for this frame.
  const phase = reducedMotion ? 0 : state.tick * .44;
  const activeJets = state.jets.filter(Boolean);
  for (const jet of activeJets.sort((a,b) => Number(a.owner === playerId) - Number(b.owner === playerId))) {
    const [left, centre, right] = jet.lanes;
    const hue = INK_COLORS[jet.team];
    const highlight = jet.team ? '#ffd5b4' : '#b7ffdf';
    const gradient = ctx.createLinearGradient(jet.x,jet.y,centre.x,centre.y);
    gradient.addColorStop(0, highlight);
    gradient.addColorStop(.28, hue);
    gradient.addColorStop(.88, hue);
    gradient.addColorStop(1, hue+'99');
    ctx.save();
    ctx.fillStyle = gradient;
    ctx.globalAlpha = jet.owner === playerId ? .96 : .76;
    ctx.beginPath();
    ctx.moveTo(jet.x,jet.y);
    const streamEdge = (end, side, reverse) => {
      const dx=end.x-jet.x, dy=end.y-jet.y, length=Math.hypot(dx,dy);
      if (!length) {ctx.lineTo(end.x,end.y); return;}
      for (let step=1;step<=12;step++) {
        const t = reverse ? 1-step/12 : step/12;
        const wave = (Math.sin(t*16-phase+jet.owner)+.5*Math.sin(t*32-phase))*t*3;
        const offset = side * (1-t + wave);
        ctx.lineTo(jet.x+dx*t-dy/length*offset, jet.y+dy*t+dx/length*offset);
      }
    };
    streamEdge(left,-1,false);
    ctx.quadraticCurveTo(left.x+(centre.x-left.x)*.65,left.y+(centre.y-left.y)*.65,centre.x,centre.y);
    ctx.lineTo(right.x,right.y);
    streamEdge(right,1,true);
    ctx.closePath(); ctx.fill();
    const dx=centre.x-jet.x, dy=centre.y-jet.y, length=Math.hypot(dx,dy);
    if (length>8) {
      const nx=-dy/length, ny=dx/length;
      ctx.lineCap='round'; ctx.lineJoin='round';
      ctx.beginPath(); ctx.moveTo(jet.x,jet.y);
      for (let i=1;i<=13;i++) {
        const t=i/16, wobble=Math.sin(t*12-phase+jet.owner)*t*3.5;
        ctx.lineTo(jet.x+t*dx+nx*wobble,jet.y+t*dy+ny*wobble);
      }
      ctx.lineWidth = jet.owner === playerId ? 3.6 : 2.6;
      ctx.strokeStyle = highlight; ctx.stroke();
    }
    // Impact specks stay at the contact surface; they never travel as bullets.
    ctx.fillStyle=hue;
    for (const [lane,end] of jet.lanes.entries()) {
      const direction=Math.atan2(end.y-jet.y,end.x-jet.x);
      const wobble=Math.sin(phase+lane+jet.owner);
      ctx.beginPath();
      ctx.ellipse(end.x,end.y,5+Math.abs(wobble),3+lane,direction,0,Math.PI*2);
      ctx.fill();
      if (lane===1 || state.players[jet.owner].refilling) continue;
      ctx.beginPath();
      ctx.arc(end.x-Math.sin(direction)*(lane-1)*5,end.y+Math.cos(direction)*(lane-1)*5,1.6,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMyInkGauge(ctx, p) {
  if (!p.refilling && p.ink > 30) return;
  const start = .16*Math.PI, length = .68*Math.PI;
  ctx.lineWidth = 6; ctx.strokeStyle = '#193c42';
  ctx.beginPath(); ctx.arc(0,0,25,start,start+length); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = p.refilling ? '#a7ffdf' : '#ffd077';
  ctx.beginPath(); ctx.arc(0,0,25,start,start+length*p.ink/100); ctx.stroke();
}

function drawMyHit(ctx, event, age) {
  const extent = 13 + age*10;
  ctx.save(); ctx.translate(event.x,event.y);
  ctx.strokeStyle = event.type === 'splat' ? '#ffe696' : '#ffffff';
  ctx.lineWidth = event.type === 'splat' ? 4 : 2.5;
  ctx.lineCap = 'round'; ctx.beginPath();
  for (let i=0;i<4;i++) {
    const a = Math.PI/4 + i*Math.PI/2;
    ctx.moveTo(Math.cos(a)*extent,Math.sin(a)*extent);
    ctx.lineTo(Math.cos(a)*(extent+7),Math.sin(a)*(extent+7));
  }
  ctx.stroke(); ctx.restore();
}

// Outline the connected edge only; drawing a border around every pixel would
// turn the personal capture into another grid over the battlefield.
function drawReclaims(ctx,cells,team){
 if(!cells.length)return;
 const area=new Set(cells), columns=R.width/R.cell;
 ctx.save();
 ctx.strokeStyle=team===0?'#d0fff2':'#ffebc8';ctx.lineWidth=2;
 ctx.lineCap='round';ctx.beginPath();
 for(const index of area){
  const col=index%columns, x=col*R.cell, y=Math.floor(index/columns)*R.cell;
  const r=x+R.cell,b=y+R.cell;
  if(!area.has(index-columns)){ctx.moveTo(x,y);ctx.lineTo(r,y);}
  if(!area.has(index+columns)){ctx.moveTo(x,b);ctx.lineTo(r,b);}
  if(col===0||!area.has(index-1)){ctx.moveTo(x,y);ctx.lineTo(x,b);}
  if(col===columns-1||!area.has(index+1)){ctx.moveTo(r,y);ctx.lineTo(r,b);}
 }
 ctx.stroke();ctx.restore();
}

export function createInkRenderer(canvas,playerId=0,{replay=false,refresh}={}){
 const c=canvas.getContext('2d'),floor=document.createElement('canvas');floor.width=R.width;floor.height=R.height;const f=floor.getContext('2d');let previousFloor = null, previousPaintVersion = -1, view;
 const tile = makeInkTiles();
 const paintCodes = new Int16Array(76*46);
 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
 let mode=replay?'full':'auto';
 if(!replay){try{mode=localGameStorage.getItem('ink-camera')||'auto';}catch{}}
 const camera=document.createElement('button');
 camera.type='button';camera.className='ink-camera';canvas.after(camera);
 camera.onclick=()=>{
  mode=view?.following?'full':'near';
  if(!replay){try{localGameStorage.setItem('ink-camera',mode);}catch{}}
  refresh?.();
 };
 const circle=(ctx,x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
 function draw(s,previous,alpha=1,aim=null,reclaims=recentInkReclaims(s,playerId),motion=null,cursor=null){
  const width=canvas.clientWidth||900,height=canvas.clientHeight||540,dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,width,height);c.fillStyle='#142d3a';c.fillRect(0,0,width,height);
  const me=s.players[playerId],local=motion&&!me.respawn?inkStride(s,me,motion,alpha*R.dt):null;
  view=inkView(width,height,local||me,mode,view);
  aim=inkPointerAngle(view,cursor,local||me,aim);
  const cameraLabel=view.following?'全图':'近景';
  if(camera.textContent!==cameraLabel){camera.textContent=cameraLabel;camera.setAttribute('aria-label','切换到'+cameraLabel);}
  canvas.dataset.scale=String(view.scale);canvas.dataset.camera=view.following?'near':'full';
  if (previousFloor !== s.paint || previousPaintVersion !== s.paintVersion) {
    if (previousFloor !== s.paint) paintCodes.fill(-1);
    previousFloor = s.paint;
    previousPaintVersion = s.paintVersion;
    for (let row=0; row<=45; row++) {
      const top = Math.max(0,row-1)*75, bottom = Math.min(44,row)*75;
      for (let col=0; col<=75; col++) {
        const left = Math.max(0,col-1), right = Math.min(74,col);
        const a=Math.max(0,s.paint[top+left]), b=Math.max(0,s.paint[top+right]);
        const d=Math.max(0,s.paint[bottom+left]), e=Math.max(0,s.paint[bottom+right]);
        const index=row*76+col, code=a+3*b+9*e+27*d;
        if (paintCodes[index] === code) continue;
        paintCodes[index] = code;
        f.drawImage(tile(a,b,e,d),col*12-6,row*12-6);
      }
    }
  }
  c.save();c.translate(view.x,view.y);c.scale(view.scale,view.scale);if(view.turn){c.translate(0,R.width);c.rotate(-Math.PI/2);}c.drawImage(floor,0,0);
  c.strokeStyle='#213d491b';c.lineWidth=1;for(let x=0;x<=R.width;x+=36){c.beginPath();c.moveTo(x,0);c.lineTo(x,R.height);c.stroke();}for(let y=0;y<=R.height;y+=36){c.beginPath();c.moveTo(0,y);c.lineTo(R.width,y);c.stroke();}
  // Broad lanes and protected launch markings remain visible beneath the ink.
  for(let team=0;team<2;team++){const x=team?828:72;c.strokeStyle=edges[team];c.lineWidth=3;c.setLineDash([7,7]);c.strokeRect(x-34,184,68,176);c.setLineDash([]);c.fillStyle=edges[team];c.globalAlpha=.28;for(let y=196;y<350;y+=14)c.fillRect(x-26,y,52,3);c.globalAlpha=1;}
  drawReclaims(c,reclaims,s.players[playerId].team);
  canvas.dataset.reclaimed=String(reclaims.length);
  if (s.jets) drawJets(c,s,reducedMotion,playerId);
  for(const [x,y,w,h] of INK_MAPS[s.map].walls){c.fillStyle='#18344266';c.fillRect(x+5,y+7,w,h);c.fillStyle='#607c83';c.fillRect(x,y,w,h);c.fillStyle='#91a6a7';c.fillRect(x+3,y+3,w-6,h-10);c.fillStyle='#b8c7bf';c.fillRect(x+7,y+7,w-14,4);c.strokeStyle='#3c5d68';c.lineWidth=2;c.strokeRect(x+9,y+13,w-18,h-25);c.fillStyle='#d6bf78';for(let i=8;i<w-8;i+=20)c.fillRect(x+i,y+h-9,10,4);}
  if(!me.respawn && !s.jets?.[playerId] && !me.swimming){const angle=aim??me.angle,dx=Math.cos(angle),dy=Math.sin(angle);c.strokeStyle=me.ink<4?'#ffdf99':'#ffffff99';c.lineWidth=2;c.setLineDash([3,7]);c.beginPath();c.moveTo(me.x+dx*23,me.y+dy*23);c.lineTo(me.x+dx*85,me.y+dy*85);c.stroke();c.setLineDash([]);}
  for(const b of s.jets ? [] : s.shots){c.strokeStyle=edges[b.team];c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(b.x-b.vx*.012,b.y-b.vy*.012);c.lineTo(b.x,b.y);c.stroke();circle(c,b.x,b.y,4.4,INK_COLORS[b.team]);circle(c,b.x-1,b.y-1,1.8,'#fff3da');}
  for(const p of s.players){if(p.respawn)continue;const prior=previous?.players[p.id],lerp=prior&&!prior.respawn&&Math.hypot(p.x-prior.x,p.y-prior.y)<40;
   const predicted=p.id===playerId&&local;
   const x=predicted?local.x:lerp?prior.x+(p.x-prior.x)*alpha:p.x,y=predicted?local.y:lerp?prior.y+(p.y-prior.y)*alpha:p.y;
   const a=p.id===playerId&&aim!==null?aim:p.angle;
   c.save();c.translate(x,y);if(p.shield){c.strokeStyle='#fffbd0';c.lineWidth=2;c.beginPath();c.arc(0,0,22,0,Math.PI*2);c.stroke();}
   if(p.id===playerId&&!p.swimming&&aim!==null){
    c.save();c.rotate(a);c.lineJoin='round';c.beginPath();c.moveTo(37,-4);c.lineTo(43,0);c.lineTo(37,4);
    c.strokeStyle='#173744';c.lineWidth=4;c.stroke();c.strokeStyle='#fff7d5';c.lineWidth=2;c.stroke();c.restore();
   }
   if(p.swimming){if(p.team!==me.team&&Math.hypot(p.x-me.x,p.y-me.y)>85)c.globalAlpha=.22;c.strokeStyle=edges[p.team];c.lineWidth=2;for(let j=0;j<2;j++){c.beginPath();c.ellipse(0,0,13+j*5,7+j*4,a,0,Math.PI*2);c.stroke();}circle(c,Math.cos(a)*4,Math.sin(a)*4,4,'#faffee');}
   else{circle(c,2,4,15,'#17364355');c.rotate(a);c.fillStyle='#173944';c.fillRect(5,-5,23,10);c.fillStyle=INK_COLORS[p.team];c.fillRect(13,-3,16,6);circle(c,0,0,14,edges[p.team]);circle(c,-1,-1,11.5,INK_COLORS[p.team]);circle(c,-3,-4,4,'#ffffff55');c.fillStyle='#fff5d7';c.fillRect(3,-8,5,16);c.rotate(-a);}
   if(p.id===playerId){c.strokeStyle='#163940';c.lineWidth=6;c.beginPath();c.arc(0,0,18,0,Math.PI*2);c.stroke();c.strokeStyle='#fff9d5';c.lineWidth=3;c.beginPath();c.arc(0,0,18,0,Math.PI*2);c.stroke();c.save();if(view.turn)c.rotate(Math.PI/2);drawMyInkGauge(c,p);c.fillStyle='#fff2b7';c.strokeStyle='#173842';c.lineWidth=2.5;c.beginPath();c.moveTo(-6,-32);c.lineTo(6,-32);c.lineTo(0,-22);c.closePath();c.stroke();c.fill();c.restore();}
   if(p.hp<100 && (p.id!==playerId || p.ink>30&&!p.refilling)){c.save();if(view.turn)c.rotate(Math.PI/2);c.fillStyle='#173743';c.fillRect(-15,21,30,4);c.fillStyle=p.hp<35?'#ffe0a6':'#fffbdc';c.fillRect(-15,21,30*p.hp/100,4);c.restore();}c.restore();
  }
  for(const e of s.events){const age=(s.tick-e.tick)*R.dt;if(!['splat','hit','respawn'].includes(e.type)||age>.8)continue;if(s.jets && e.type==='hit' && (age>.19 || e.by!==playerId&&e.target!==playerId))continue;const size=e.type==='splat'?40:18;c.globalAlpha=Math.max(0,1-age/.8);if(e.by===playerId&&(e.type==='hit'||e.type==='splat'))drawMyHit(c,e,age);c.strokeStyle=e.type==='hit'?'#fff9e2':INK_COLORS[Math.max(0,e.team)];c.lineWidth=e.type==='splat'?5:2;c.beginPath();c.arc(e.x,e.y,size*(.3+age),0,Math.PI*2);c.stroke();if(e.type==='splat')for(let n=0;n<9;n++){const a=n*Math.PI*2/9;circle(c,e.x+Math.cos(a)*size*age*2,e.y+Math.sin(a)*size*age*2,4*(1-age),INK_COLORS[e.team]);}c.globalAlpha=1;}
  c.restore();if(me.hp<40&&!me.respawn){c.strokeStyle='#ff795b88';c.lineWidth=8;c.strokeRect(4,4,width-8,height-8);}return view;
 }
 return {draw,get view(){return view;}};
}
