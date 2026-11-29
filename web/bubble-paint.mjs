import { BUBBLE_WIDTH as W, BUBBLE_HEIGHT as H, LAUNCH, nextBubble, bubblesOnBoard } from '../src/bubble.mjs';

const colors = [
  null,
  { body:'#ff846d',top:'#ffcab0', edge:'#b94644', mark:'#9b353c' },
  { body:'#55ccb1',top:'#b0f1c7', edge:'#207e7c', mark:'#106c68' },
  { body:'#ffcb65',top:'#ffe9a6', edge:'#ba8240', mark:'#986633' },
  { body:'#b5a0ed',top:'#eddaff', edge:'#71609c', mark:'#62518b' }
];
function disk(c,x,y,r,fill) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill; c.fill();
}
function stroke(c,points,color,width) {
  c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function star(c,x,y,r,fill) {
  c.beginPath();
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4, z=i%2?r*.26:r;
    const px=x+Math.cos(a)*z, py=y+Math.sin(a)*z;
    i?c.lineTo(px,py):c.moveTo(px,py);
  }
  c.closePath(); c.fillStyle=fill; c.fill();
}
const beads = new Map();
// Cache the glossy bead artwork; scale with the canvas so the markings stay legible.
function bead(c,x,y,color,r=.474) {
  if (!beads.has(color)) {
    const sprite = document.createElement('canvas'); sprite.width=sprite.height=112;
    const b=sprite.getContext('2d'), p=colors[color];
    b.translate(56,56); b.scale(54,54); b.lineJoin=b.lineCap='round';
    disk(b,0,0,1,p.edge);
    const sheen=b.createLinearGradient(0,-1,0,1);
    sheen.addColorStop(0,p.top); sheen.addColorStop(.45,p.body); sheen.addColorStop(1,p.edge);
    disk(b,0,-.035,.935,sheen);
    b.beginPath(); b.arc(0,-.02,.79,3.85,4.72); b.lineWidth=.077; b.strokeStyle='#ffffffbb'; b.stroke();
    if(color===1) star(b,0,.05,.41,p.mark);
    else if(color===2) {
      b.beginPath(); b.moveTo(-.29,.27); b.quadraticCurveTo(-.36,-.27,.32,-.3); b.quadraticCurveTo(.34,.26,-.29,.27); b.fillStyle=p.mark; b.fill();
    } else if(color===3) {
      disk(b,0,.07,.23,p.mark);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;stroke(b,[[Math.cos(a)*.32,.07+Math.sin(a)*.32],[Math.cos(a)*.41,.07+Math.sin(a)*.41]],p.mark,.065);}
    } else {
      for(const y of [-.13,.13]) { b.beginPath(); b.moveTo(-.34,y); b.quadraticCurveTo(-.17,y-.2,0,y); b.quadraticCurveTo(.17,y+.2,.34,y); b.strokeStyle=p.mark; b.lineWidth=.093; b.stroke(); }
    }
    beads.set(color,sprite);
  }
  c.drawImage(beads.get(color),x-r,y-r,2*r,2*r);
}

export function bubbleViewport(rect) {
  const unit=Math.min(rect.width/W,rect.height/H);
  return { unit, left:(rect.width-unit*W)/2, top:(rect.height-unit*H)/2 };
}
function harbor(c) {
  const water=c.createLinearGradient(0,0,0,H);
  water.addColorStop(0,'#224d5a');water.addColorStop(.48,'#143b49');water.addColorStop(1,'#102b39');
  c.fillStyle=water;c.fillRect(0,0,W,H);
  // Bands of refracted light descend from the surface.
  for(let i=0;i<7;i++) {
    c.fillStyle=i%2?'#c3f3cf07':'#c3f3cf04';
    c.beginPath();c.moveTo(i*1.8-.8,0);c.lineTo(i*1.8-.18,0);c.lineTo(i*1.8-2.7,11-i%3);c.lineTo(i*1.8-3,11-i%3);c.fill();
  }
  for(let i=0;i<45;i++) disk(c,(i*2.77+.23)%W,(i*1.423+2.8)%H,i%3===0?.023:.012,'#e5f7df54');
  for(const side of [0,1]) {
    c.save();c.translate(side?W:0,H-.3);c.scale(side?-1:1,1);
    c.fillStyle='#183c48'; c.beginPath();c.moveTo(0,-2.8);c.lineTo(.35,-2);c.lineTo(.55,-2.15);c.lineTo(1,-1.25);c.lineTo(1.5,-1.12);c.lineTo(2.4,0);c.lineTo(0,0);c.fill();
    for(let i=0;i<5;i++) {
      c.beginPath();const x=.18+i*.22,h=1.5-i*.15;c.moveTo(x,0);c.bezierCurveTo(x+.36,-.6,x-.3,-h+.4,x+.05,-h);c.strokeStyle='#64a29740';c.lineWidth=.055;c.stroke();
    } c.restore();
  }
  stroke(c,[[.03,0],[.03,H]],'#93c9bd6e',.05);
  stroke(c,[[W-.03,0],[W-.03,H]],'#93c9bd6e',.05);
  stroke(c,[[0,.035],[W,.035]],'#d0e9bf',.07);
}
function launcher(c,angle,color) {
  c.save();c.translate(LAUNCH.x,LAUNCH.y);
  c.fillStyle='#9e8b67'; c.beginPath();c.moveTo(-.58,.85);c.lineTo(-.34,.12);c.lineTo(.34,.12);c.lineTo(.58,.85);c.fill();
  c.rotate(angle);
  c.fillStyle='#b28658';c.beginPath();c.moveTo(-.51,.15);c.lineTo(-.44,-.85);c.lineTo(.44,-.85);c.lineTo(.51,.15);c.fill();
  c.fillStyle='#f6d398';c.fillRect(-.52,-.88,1.04,.2);
  c.fillStyle='#446a74';c.fillRect(-.37,-.75,.74,.28);
  bead(c,0,0,color,.48);
  c.restore();
}
function drawGuide(c,projection,color,pulse) {
  const path=projection.path.slice(0,3);
  c.save();c.lineWidth=.055;c.lineCap='round';c.setLineDash([.045,.17]);c.strokeStyle='#e9f3dd90';
  c.beginPath();path.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();c.setLineDash([]);
  if (path.length>2) star(c,path[1].x,path[1].y,.18,'#fff2b5');
  if(projection.target && path.length===projection.path.length){
    const {x,y}=projection.target;
    c.beginPath();c.arc(x,y,.43+pulse*.027,0,Math.PI*2);c.lineWidth=.052;c.strokeStyle=colors[color].top;c.stroke();
    c.globalAlpha=.27;bead(c,x,y,color,.42);
  }
  c.restore();
}
export function flightAt(path,travel) {
  for(let i=1;i<path.length;i++) {
    const p=path[i-1],q=path[i],length=Math.hypot(q.x-p.x,q.y-p.y);
    if(travel<length) return {x:p.x+(q.x-p.x)*travel/length,y:p.y+(q.y-p.y)*travel/length,leg:i};
    travel-=length;
  }
  return {...path.at(-1),ended:true,leg:path.length-1};
}
export function paintBubble(canvas,game,view) {
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const ratio=Math.min(globalThis.devicePixelRatio||1,2), width=Math.round(rect.width*ratio), height=Math.round(rect.height*ratio);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const c=canvas.getContext('2d'), {unit,left,top}=bubbleViewport(rect);
  c.setTransform(ratio,0,0,ratio,0,0);c.fillStyle='#102f3c';c.fillRect(0,0,rect.width,rect.height);
  c.translate(left,top);c.scale(unit,unit);c.save();c.beginPath();c.rect(0,0,W,H);c.clip();harbor(c);
  const cells=view.flight?view.flight.before:bubblesOnBoard(game);
  for(const p of cells)bead(c,p.x,p.y,p.color);
  if(view.guide&&!view.flight&&game.phase==='play')drawGuide(c,view.guide,nextBubble(game),view.pulse);
  launcher(c,view.angle,view.flight?view.flight.result.color:nextBubble(game));
  if(view.flight){const p=flightAt(view.flight.result.path,view.flight.travel);bead(c,p.x,p.y,view.flight.result.color);}
  if(view.burst) {
    const {popped,dropped}=view.burst.result,t=view.burst.age;
    c.save();
    if(t<.35) for(const p of popped) {
      c.globalAlpha=Math.max(0,1-t/.35); c.strokeStyle=colors[p.color].top;c.lineWidth=.09;
      c.beginPath();c.arc(p.x,p.y,.29+t*1.85,0,Math.PI*2);c.stroke();
      for(let i=0;i<4;i++){const a=i*1.57+p.col*.8;star(c,p.x+Math.cos(a)*t*3,p.y+Math.sin(a)*t*3,.095,colors[p.color].top);}
    }
    c.globalAlpha=Math.max(0,1-t/.75);
    for(const p of dropped)bead(c,p.x+Math.sin(p.col+p.row)*t*.9,p.y+10*t*t-t*.7,p.color);
    c.restore();
  }
  c.restore();
}
