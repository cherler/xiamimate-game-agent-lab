import {COLS, ROWS, water, footprint, openings, POST, PIER} from '../src/harbor.mjs';

const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
const tau=2*Math.PI;
const palettes=['#b6cc88','#c6d99b','#afc987','#c3d39a'];
export function projection(w,h) {
  const tall=h>w*.98;
  const u=tall?[14,43]:[42,19],v=tall?[-43,12]:[-36,22];
  const left=(ROWS-.5)*v[0]-.5*u[0],right=(COLS-.5)*u[0]-.5*v[0];
  const top=-.5*(v[1]+u[1])-40,bottom=(COLS-.5)*u[1]+(ROWS-.5)*v[1]+15;
  const s=Math.max(.01,Math.min((w-16)/(right-left),(h-16)/(bottom-top)));
  return {s,u,v,ox:(w-(right-left)*s)/2-left*s,oy:(h-(bottom-top)*s)/2-top*s};
}
export function screenCell(view,x,y) {
  const {s,ox,oy,u,v}=view;
  return {x:ox+s*(x*u[0]+y*v[0]),y:oy+s*(x*u[1]+y*v[1])};
}
export function pickCell(view,px,py){
  const {s,ox,oy,u,v}=view, x=(px-ox)/s, y=(py-oy)/s;
  const det=u[0]*v[1]-u[1]*v[0];
  return {x:Math.floor((x*v[1]-y*v[0])/det+.5),y:Math.floor((y*u[0]-x*u[1])/det+.5)};
}
function point(view,x,y){return [x*view.u[0]+y*view.v[0],x*view.u[1]+y*view.v[1]];}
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
function corners(v,x,y){return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([dx,dy])=>point(v,x+dx,y+dy));}
function tile(c,v,x,y){
  const sea=water(x),ps=corners(v,x,y),lip=sea?4:8;
  for(const [a,b,tone] of [[1,2,sea?'#559d9e':'#ad9569'],[2,3,sea?'#428d92':'#917e58']]){
    const p=ps[a],q=ps[b];poly(c,[p,q,[q[0],q[1]+lip],[p[0],p[1]+lip]],tone);
  }
  poly(c,ps,sea?((x+y)%2?'#80c8c4':'#89d0c9'):palettes[(x*3+y*5)%4],sea?'#75b9b6':'#97b47b',.85);
  const [cx,cy]=point(v,x,y);
  if(sea){
    line(c,[[cx-12,cy+3],[cx-7,cy+4],[cx-2,cy+3]],'#c0e7d9',1.7);
    line(c,[[cx+5,cy-4],[cx+11,cy-4]],'#69afae',1.3);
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
function highlight(c,v,tile,color,fill) {poly(c,corners(v,tile.x,tile.y),fill,color,2.8);}
function boardPiece(c,v,p){
  if(p.type==='bridge'){bridge(c,v,p);return;}
  c.save();c.translate(...point(v,p.x,p.y));
  if(p.type==='booth')booth(c,p.r);else if(p.type==='tree')tree(c,p.r);
  c.restore();
}
export function drawHarbor(c,w,h,v,{plan,ghost,selected,gap,traveler,travelClock=0,focus}){
  c.fillStyle='#d7ebe5';c.fillRect(0,0,w,h);
  c.lineWidth=1;c.strokeStyle='#bad9d4';
  for(let x=14;x<w;x+=28)for(let y=14;y<h;y+=28){c.beginPath();c.moveTo(x-1.6,y);c.lineTo(x+1.6,y);c.stroke();}
  c.save();c.translate(v.ox,v.oy);c.scale(v.s,v.s);c.lineCap='round';c.lineJoin='round';
  const coords=[];for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)coords.push({x,y});
  const depth=p=>point(v,p.x,p.y)[1];
  coords.sort((a,b)=>depth(a)-depth(b));for(const t of coords)tile(c,v,t.x,t.y);
  for(const p of plan)if(['road','bend','plaza'].includes(p.type))route(c,v,p.x,p.y,p);
  for(const end of [POST,PIER]){
    const center=point(v,end.x,end.y);
    for(const [i,[dx,dy]] of dirs.entries()){
      const x=end.x+dx,y=end.y+dy;
      if(!plan.some(p=>openings(p).includes((i+2)%4)&&footprint(p).some(t=>t.x===x&&t.y===y)))continue;
      const edge=point(v,end.x+dx*.51,end.y+dy*.51);
      line(c,[center,edge],'#8d795e',15);line(c,[center,edge],'#eed9aa',11);
    }
  }
  if(gap)highlight(c,v,gap,'#b86b49','#fdc78b55');
  if(selected>=0)for(const t of footprint(plan[selected]))highlight(c,v,t,'#406f72','#fff6bd55');
  if(focus)highlight(c,v,focus,'#456d89',null);
  if(ghost)for(const t of footprint(ghost.part))highlight(c,v,t,ghost.error?'#b3574b':'#397c6f',ghost.error?'#e694846b':'#eaf6bfae');
  const objects=[...plan.filter(p=>['bridge','tree','booth'].includes(p.type)),{...POST,type:'post'},{...PIER,type:'pier'}];
  if(traveler)objects.push({...traveler,type:'courier'});
  objects.sort((a,b)=>depth(a)-depth(b));
  for(const p of objects){
    if(p.type==='post'||p.type==='pier'){c.save();c.translate(...point(v,p.x,p.y));p.type==='post'?booth(c,0,true):lighthouse(c);c.restore();}
    else if(p.type==='courier'){const [x,y]=point(v,p.x,p.y);courier(c,x,y-(water(Math.round(p.x))?7:1),travelClock);}
    else boardPiece(c,v,p);
  }
  if(ghost&&!ghost.error){
    const p=ghost.part;c.globalAlpha=.68;
    if(['road','bend','plaza'].includes(p.type))route(c,v,p.x,p.y,p);else boardPiece(c,v,p);
    c.globalAlpha=1;
  }
  c.restore();
}
export function partIcon(canvas,type,r=0){
  const c=canvas.getContext('2d');canvas.width=96;canvas.height=68;c.scale(2,2);c.lineCap='round';c.lineJoin='round';
  c.translate(24,type==='tree'||type==='booth'?32:18);c.scale(.86,.86);
  const v={u:[24,9],v:[-21,11]},p={type,x:0,y:0,r};
  if(type==='bridge'){
    c.scale(.82,.82);const [dx,dy]=dirs[r],center=point(v,dx*.5,dy*.5);
    c.translate(-center[0],4-center[1]);bridge(c,v,p);
  }
  else if(type==='booth')booth(c,r);else if(type==='tree')tree(c,r);
  else{poly(c,corners(v,0,0),'#bdd39a');route(c,v,0,0,p);}
}
