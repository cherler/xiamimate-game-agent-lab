import {COLS, ROWS, terrainAt, elevation, exitHeight, footprint, openings, directions as dirs} from '../src/harbor.mjs';
import {FIRST_HARBOR} from '../src/harbor-levels.mjs';

const tau=2*Math.PI;
const RISE=17;
const themes={
  harbor:{sky:'#d7ebe5',grid:'#bad9d4',grass:['#b6cc88','#c6d99b','#afc987','#c3d39a'],sea:['#89d0c9','#80c8c4']},
  coral:{sky:'#f2dfce',grid:'#dfc8b2',grass:['#dace9a','#e6d6a5'],sea:['#7dbab9','#88c7c3']},
  market:{sky:'#f6e7ce',grid:'#dfd1b5',grass:['#d6c594','#e4d4a5'],sea:['#83c5bd','#8bcfc3']},
  terrace:{sky:'#dbe6de',grid:'#c0d0c7',grass:['#b7c99b','#c8d6aa'],sea:['#84bdb9','#90cbc3']},
  tide:{sky:'#dce3ed',grid:'#c3ccdc',grass:['#c1c5aa','#d1d4b8'],sea:['#7fa9bf','#8bb5c6']},
  lagoon:{sky:'#dae9e8',grid:'#c1d5d3',grass:['#b8cd93','#cbdba7'],sea:['#69afb5','#7bbfbd']},
  night:{sky:'#293e53',grid:'#465d72',grass:['#9ba99c','#aab7a2'],sea:['#528da0','#659bad']}
};
export function projection(w,h,level=FIRST_HARBOR) {
  const tall=h>w*.98;
  const u=tall?[14,43]:[42,19],v=tall?[-43,12]:[-36,22];
  const left=(ROWS-.5)*v[0]-.5*u[0],right=(COLS-.5)*u[0]-.5*v[0];
  const high=level.map.some(row=>row.includes('^'));
  const top=-.5*(v[1]+u[1])-40-(high?RISE:0),bottom=(COLS-.5)*u[1]+(ROWS-.5)*v[1]+15;
  const s=Math.max(.01,Math.min((w-16)/(right-left),(h-16)/(bottom-top)));
  return {s,u,v,level,high,ox:(w-(right-left)*s)/2-left*s,oy:(h-(bottom-top)*s)/2-top*s};
}
export function screenCell(view,x,y) {
  const {s,ox,oy,u,v}=view;
  return {x:ox+s*(x*u[0]+y*v[0]),y:oy+s*(x*u[1]+y*v[1]-RISE*elevation(view.level,x,y))};
}
export function pickCell(view,px,py){
  const {s,ox,oy,u,v}=view, x=(px-ox)/s, y=(py-oy)/s;
  const det=u[0]*v[1]-u[1]*v[0];
  const at=height=>({x:Math.floor((x*v[1]-(y+height)*v[0])/det+.5),y:Math.floor(((y+height)*u[0]-x*u[1])/det+.5)});
  if(view.high){const top=at(RISE);if(elevation(view.level,top.x,top.y))return top;}
  return at(0);
}
function point(view,x,y,z=0){return [x*view.u[0]+y*view.v[0],x*view.u[1]+y*view.v[1]-z];}
function poly(c,points,fill,stroke,width=1){
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function line(c,points,color,width){
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function oval(c,x,y,rx,ry,color){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=color;c.fill();
}
function corners(v,x,y,z=0){return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([dx,dy])=>point(v,x+dx,y+dy,z));}
function tile(c,v,x,y,theme){
  const ground=terrainAt(v.level,x,y),sea=ground==='~',cliff=ground==='^',reef=ground==='#';
  const z=cliff?RISE:0,ps=corners(v,x,y,z),lip=sea?4:8+z;
  for(const [a,b,tone] of [[1,2,sea?'#559d9e':cliff?'#c49d7e':'#ad9569'],[2,3,sea?'#428d92':cliff?'#a97f66':'#917e58']]){
    const p=ps[a],q=ps[b];poly(c,[p,q,[q[0],q[1]+lip],[p[0],p[1]+lip]],tone);
  }
  const face=sea?theme.sea[(x+y)%2]:cliff?['#efd4a5','#f6ddb7'][(x+y)%2]:reef?'#b9b7a9':theme.grass[(x*3+y*5)%theme.grass.length];
  poly(c,ps,face,sea?'#75b9b6':cliff?'#c3a283':'#97b47b',.85);
  const [cx,cy]=point(v,x,y,z);
  if(sea){
    line(c,[[cx-12,cy+3],[cx-7,cy+4],[cx-2,cy+3]],'#c0e7d9',1.7);
    line(c,[[cx+5,cy-4],[cx+11,cy-4]],'#69afae',1.3);
  }else if(reef){
    poly(c,[[cx-15,cy+3],[cx-8,cy-7],[cx-2,cy-9],[cx+5,cy+3],[cx-5,cy+6]],'#7c8885');
    poly(c,[[cx-8,cy-7],[cx-2,cy-9],[cx+5,cy+3],[cx,cy+2]],'#a2aca1');
    poly(c,[[cx+2,cy+6],[cx+8,cy-1],[cx+13,cy],[cx+16,cy+6],[cx+9,cy+8]],'#8e9894');
  }else if(ground==='o'){
    oval(c,cx,cy,15,8,'#776f86');oval(c,cx,cy-1,12,6,'#f3e2b7');oval(c,cx,cy-1,8,4,'#9f82a6');
    line(c,[[cx-5,cy],[cx,cy-3],[cx+5,cy]],'#ffefcc',1.4);
  }else{
    for(const [dx,dy] of [[-8,1],[9,3],[1,-6]])oval(c,cx+dx,cy+dy,1.2,.65,'#9eb97c');
  }
}
function route(c,v,x,y,part){
  const center=point(v,x,y);
  const ends=openings(part).map(d=>point(v,x+dirs[d][0]*.51,y+dirs[d][1]*.51));
  for(const [width,color] of [[16,'#8d795e'],[12,'#eed9aa']]){
    for(const p of ends)line(c,[p,center],color,width);
  }
  for(const p of ends){c.setLineDash([2,5]);line(c,[center,p],'#b99770',1.35);c.setLineDash([]);}
  if(part.type==='plaza'){
    oval(c,...center,8,5,'#c6926a');oval(c,...center,4,2.4,'#f8dfac');
  }
}
function bridge(c,v,part){
  const [dx,dy]=dirs[part.r];
  function pt(t,z,side){const a=point(v,part.x+dx*t-dy*side,part.y+dy*t+dx*side);a[1]-=z;return a;}
  const height=t=>2+7*Math.sin((t+.5)*Math.PI/2);
  const steps=10;
  for(let i=0;i<steps;i++){
    const a=-.5+2*i/steps,b=-.5+2*(i+1)/steps;
    poly(c,[pt(a,height(a),-.27),pt(b,height(b),-.27),pt(b,height(b),.27),pt(a,height(a),.27)],i%2?'#e6b079':'#f0c591','#a57455',.65);
  }
  for(const side of [-.29,.29]){
    for(const t of [-.45,.48,1.45])line(c,[pt(t,height(t),side),pt(t,height(t)+8,side)],'#785743',2.6);
    const points=[-.45,.03,.49,.99,1.45].map(t=>pt(t,height(t)+7,side));
    line(c,points,'#80543c',2.4);line(c,points.map(([x,y])=>[x,y-.7]),'#f0c18a',1);
  }
}
function stairs(c,v,p){
  const [dx,dy]=dirs[p.r];
  const pt=(t,side,z)=>point(v,p.x+dx*t-dy*side,p.y+dy*t+dx*side,z);
  for(let i=0;i<5;i++){
    const a=-.5+i/5,b=a+.20,z=RISE*(i+1)/5;
    poly(c,[pt(a,-.31,z-RISE/5),pt(a,.31,z-RISE/5),pt(a,.31,z),pt(a,-.31,z)],'#ac7c55','#92694e',.7);
    poly(c,[pt(a,-.31,z),pt(b,-.31,z),pt(b,.31,z),pt(a,.31,z)],i%2?'#f1d4a1':'#ffe7b6','#ad8d6d',.8);
  }
  for(const t of [-.44,.44]){
    const z=RISE*(t+.5);line(c,[pt(t,-.35,z),pt(t,-.35,z+8)],'#965b4e',2.3);
  }
  line(c,[pt(-.44,-.35,9),pt(.44,-.35,RISE+7)],'#a86450',2.8);
  poly(c,[pt(.43,0,RISE+1),pt(.22,-.12,RISE+1),pt(.22,.12,RISE+1)],'#92614e');
}
function tideGate(c,v,p,lit=false,pulse=0){
  const center=point(v,p.x,p.y),[dx,dy]=dirs[p.r];
  const end=point(v,p.x+dx*.48,p.y+dy*.48);
  line(c,[center,end],'#755e77',13);line(c,[center,end],'#e6c9ae',9);
  // The open mouth is an arrow on the ground; the shell above it stays visible from either shore.
  poly(c,[end,point(v,p.x+dx*.26-dy*.11,p.y+dy*.26+dx*.11),point(v,p.x+dx*.26+dy*.11,p.y+dy*.26-dx*.11)],'#805780');
  c.save();c.translate(...center);
  if(pulse){
    c.save();c.globalAlpha=.45+.35*pulse;
    oval(c,0,-11,13+8*pulse,15+8*pulse,'#e6faff');
    c.beginPath();c.ellipse(0,-1,11+13*pulse,5+7*pulse,0,0,tau);c.lineWidth=1.6;c.strokeStyle='#ffe3aa';c.stroke();
    c.restore();
  }
  oval(c,0,1,12,5,'#876c83');oval(c,0,-2,10,4,'#dfc8a8');
  c.beginPath();c.moveTo(-10,0);c.lineTo(-9,-12);c.quadraticCurveTo(-9,-20,0,-25);c.quadraticCurveTo(9,-20,9,-12);c.lineTo(10,0);
  c.closePath();c.fillStyle=lit?'#83c2c0':'#c3b6c5';c.fill();c.lineWidth=3.2;c.strokeStyle='#765979';c.stroke();
  line(c,[[-7,-11],[-6,-16],[0,-21],[6,-16],[7,-11]],'#ffe1ad',1.6);
  poly(c,[[0,-16],[3,-11],[0,-7],[-3,-11]],lit?'#fff4c1':'#887d91');
  c.restore();
}
function stampPost(c,n,marked){
  oval(c,1,3,14,5,'#697b6955');
  poly(c,[[-9,1],[-8,-13],[7,-13],[9,1],[0,4]],'#b4784f','#8b664e');
  c.fillStyle='#f6d3a0';c.fillRect(-6,-11,11,9);
  oval(c,0,-20,11,11,'#8b674d');oval(c,0,-21,9.4,9.4,marked?'#426f65':'#ffe4a5');
  c.fillStyle=marked?'#fff4d7':'#755336';c.font='bold 13px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(marked?'✓':String(n),0,-20);
}
function booth(c,r=0,post=false){
  c.save();c.scale(r%2?-1:1,1);
  oval(c,1,3,16,5,'#617e6750');
  poly(c,[[-13,-13],[4,-10],[4,2],[-13,-1]],'#f4d59d');
  poly(c,[[4,-10],[13,-16],[13,-3],[4,2]],'#c99a69');
  c.fillStyle='#44666a';c.fillRect(-9,-10,8,6);
  poly(c,[[-16,-14],[-8,-24],[11,-22],[4,-12]],post?'#c56853':'#e6a15c','#92684e',1);
  poly(c,[[4,-12],[11,-22],[16,-16],[11,-12]],post?'#9d5347':'#b8794c');
  if(post){
    poly(c,[[-9,-11],[-1,-10],[-1,-5],[-9,-6]],'#fff1bf');
    line(c,[[-9,-11],[-5,-7],[-1,-10]],'#93664c',.8);
    line(c,[[12,-21],[12,-34]],'#6e6550',1.7);poly(c,[[12,-34],[22,-32],[12,-28]],'#e67854');
  }else{
    for(let i=0;i<3;i++)poly(c,[[-14+6*i,-14],[-11+6*i,-19],[-8+6*i,-19],[-11+6*i,-14]],'#fff1ce');
  }
  c.restore();
}
function tree(c,r=0){
  c.save();c.scale(r%2?-1:1,1);oval(c,1,3,13,4,'#536e6152');
  poly(c,[[-3,-1],[-2,-15],[2,-15],[4,0]],'#8c6f4d');
  oval(c,1,-18,12,10,'#4c826b');oval(c,-6,-16,9,9,'#66a477');oval(c,2,-23,9,10,'#86b987');
  oval(c,-1,-26,4,2.5,'#a2cd91');c.restore();
}
function lighthouse(c){
  oval(c,0,2,16,5,'#617e6752');
  poly(c,[[-10,1],[-6,-25],[6,-25],[11,2],[1,5]],'#fff1c4','#a69572',.8);
  poly(c,[[-8,-10],[-7,-17],[7,-17],[8,-10],[1,-7]],'#d9755c');
  poly(c,[[-7,-25],[-7,-31],[0,-34],[7,-31],[7,-25],[0,-22]],'#5c8e8f');
  poly(c,[[-9,-31],[0,-39],[9,-31],[0,-28]],'#b85f4e');oval(c,0,-27,2,2,'#ffdf87');
  poly(c,[[-2,2],[-2,-4],[2,-4],[2,3]],'#576b65');
}
function courier(c,x,y,walk){
  c.save();c.translate(x,y);
  const hop=Math.abs(Math.sin(walk))*2.6;
  oval(c,0,2,9,3,'#4b717650');c.translate(0,-hop);
  line(c,[[-2,-3],[-4+Math.sin(walk)*2,0]],'#914e41',1.6);line(c,[[3,-3],[4-Math.sin(walk)*2,0]],'#914e41',1.6);
  poly(c,[[-5,-6],[-11,-11],[-11,-4],[-6,-3]],'#d46b50');
  oval(c,0,-7,7,5,'#ef9872');oval(c,4,-10,5.3,5.6,'#ffa77e');
  poly(c,[[-5,-9],[-3,-14],[1,-13],[1,-8]],'#e3b353','#906a45',.8);
  line(c,[[5,-14],[8,-19],[12,-19]],'#8f5545',1);line(c,[[3,-14],[4,-19],[7,-22]],'#8f5545',1);
  oval(c,6,-11,1.3,1.55,'#244b4e');c.restore();
}
function highlight(c,v,tile,color,fill) {poly(c,corners(v,tile.x,tile.y,RISE*elevation(v.level,tile.x,tile.y)),fill,color,2.8);}
function boardPiece(c,v,p,lit=false,pulse=0){
  if(p.type==='bridge'){bridge(c,v,p);return;}
  if(p.type==='ramp'){stairs(c,v,p);return;}
  if(p.type==='gate'){tideGate(c,v,p,lit,pulse);return;}
  c.save();c.translate(...point(v,p.x,p.y));
  if(p.type==='booth')booth(c,p.r);else if(p.type==='tree')tree(c,p.r);
  c.restore();
}
// Give each postal stamp a beat and each pair of tide gates time to signal the crossing.
export function deliveryProgress(trip,elapsed){
  let time=elapsed-.22;
  if(time<=0)return 0;
  const last=trip.path.length-1;
  for(let step=0;step<last;step++){
    if(trip.stampSteps.includes(step)){
      if(time<.44)return step;
      time-=.44;
    }
    const duration=trip.warps.includes(step) ? .8 : 1/2.45;
    if(time<duration)return step+time/duration;
    time-=duration;
  }
  return last+time*2.45;
}
export function courierPose(level,plan,trip,progress){
  const last=trip.path.length-1,at=Math.max(0,Math.min(last,Math.floor(progress)));
  const a=trip.path[at],b=trip.path[Math.min(last,at+1)],mix=Math.max(0,Math.min(1,progress-at));
  function lift(t){
    if(terrainAt(level,t.x,t.y)==='~')return 7;
    if(plan.some(p=>p.type==='ramp'&&p.x===t.x&&p.y===t.y))return RISE/2;
    return RISE*elevation(level,t.x,t.y);
  }
  if(trip.warps.includes(at)){
    const end=mix<.5?a:b;
    return {...end,lift:lift(end),size:Math.abs(mix*2-1),warping:true,pulse:Math.sin(Math.PI*mix)};
  }
  const z=lift(a);
  return {x:a.x+(b.x-a.x)*mix,y:a.y+(b.y-a.y)*mix,lift:z+(lift(b)-z)*mix,size:1,warping:false};
}
export function drawHarbor(c,w,h,v,{plan,ghost,selected,gap,traveler,travelClock=0,focus,stamped=0,arrived=false}){
  const level=v.level,theme=themes[level.theme];
  c.fillStyle=theme.sky;c.fillRect(0,0,w,h);
  c.lineWidth=1;c.strokeStyle=theme.grid;
  for(let x=14;x<w;x+=28)for(let y=14;y<h;y+=28){c.beginPath();c.moveTo(x-1.6,y);c.lineTo(x+1.6,y);c.stroke();}
  c.save();c.translate(v.ox,v.oy);c.scale(v.s,v.s);c.lineCap='round';c.lineJoin='round';
  const coords=[];for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)coords.push({x,y});
  const depth=p=>point(v,p.x,p.y)[1];
  coords.sort((a,b)=>depth(a)-depth(b));
  for(const t of coords){
    tile(c,v,t.x,t.y,theme);
    const p=plan.find(p=>p.x===t.x&&p.y===t.y);
    if(p&&['road','bend','plaza'].includes(p.type)){
      c.save();c.translate(0,-RISE*elevation(level,p.x,p.y));route(c,v,p.x,p.y,p);c.restore();
    }
  }
  for(const end of [level.post,level.pier,...level.stamps]){
    c.save();c.translate(0,-RISE*elevation(level,end.x,end.y));
    const center=point(v,end.x,end.y);
    for(const [i,[dx,dy]] of dirs.entries()){
      const x=end.x+dx,y=end.y+dy;
      const neighbor=plan.find(p=>footprint(p).some(t=>t.x===x&&t.y===y));
      const nextStop=[level.post,level.pier,...level.stamps].some(t=>t.x===x&&t.y===y);
      if(!nextStop&&(!neighbor||!openings(neighbor).includes((i+2)%4)))continue;
      const farHeight=neighbor?exitHeight(level,{x,y},neighbor,(i+2)%4):elevation(level,x,y);
      if(farHeight!==elevation(level,end.x,end.y))continue;
      const edge=point(v,end.x+dx*.51,end.y+dy*.51);
      line(c,[center,edge],'#8d795e',15);line(c,[center,edge],'#eed9aa',11);
    }
    c.restore();
  }
  if(gap)highlight(c,v,gap,'#b86b49','#fdc78b55');
  if(selected>=0)for(const t of footprint(plan[selected]))highlight(c,v,t,'#406f72','#fff6bd55');
  if(focus)highlight(c,v,focus,'#456d89',null);
  if(ghost)for(const t of footprint(ghost.part))highlight(c,v,t,ghost.error?'#b3574b':'#397c6f',ghost.error?'#e694846b':'#eaf6bfae');
  const gatesLit=plan.filter(p=>p.type==='gate').length===2;
  const objects=[...plan.filter(p=>['bridge','tree','booth','ramp','gate'].includes(p.type)),
    {...level.post,type:'post'},{...level.pier,type:'pier'},...level.stamps.map((p,i)=>({...p,type:'stamp',number:i+1}))];
  objects.sort((a,b)=>depth(a)-depth(b));
  for(const p of objects){
    c.save();c.translate(0,-RISE*elevation(level,p.x,p.y));
    if(['post','pier','stamp'].includes(p.type)){
      c.translate(...point(v,p.x,p.y));
      if(p.type==='post')booth(c,0,true);
      else if(p.type==='stamp')stampPost(c,p.number,p.number<=stamped);
      else{if(arrived)oval(c,0,-28,16,14,'#ffe896a0');lighthouse(c);}
    }else boardPiece(c,v,p,gatesLit,traveler?.pulse);
    c.restore();
  }
  // A bridge deck or rising stair can span the courier's drawing order.
  // Keep the traveler visible along the whole walk, including the back edge.
  if(traveler&&traveler.size>0){
    c.save();c.translate(...point(v,traveler.x,traveler.y,traveler.lift));
    c.scale(traveler.size,traveler.size);courier(c,0,0,travelClock);c.restore();
  }
  if(ghost&&!ghost.error){
    const p=ghost.part;c.save();c.translate(0,-RISE*elevation(level,p.x,p.y));c.globalAlpha=.68;
    if(['road','bend','plaza'].includes(p.type))route(c,v,p.x,p.y,p);else boardPiece(c,v,p);
    c.restore();
  }
  c.restore();
}
export function partIcon(canvas,type,r=0){
  const c=canvas.getContext('2d');canvas.width=96;canvas.height=68;c.scale(2,2);c.lineCap='round';c.lineJoin='round';
  c.translate(24,['tree','booth','gate'].includes(type)?30:type==='ramp'?26:18);c.scale(.86,.86);
  const v={u:[24,9],v:[-21,11]},p={type,x:0,y:0,r};
  if(type==='bridge'){
    c.scale(.82,.82);const [dx,dy]=dirs[r],center=point(v,dx*.5,dy*.5);
    c.translate(-center[0],4-center[1]);bridge(c,v,p);
  }
  else if(type==='booth')booth(c,r);else if(type==='tree')tree(c,r);
  else if(type==='ramp')stairs(c,v,p);else if(type==='gate')tideGate(c,v,p,true);
  else{poly(c,corners(v,0,0),'#bdd39a');route(c,v,0,0,p);}
}
