import {COLS, ROWS, terrainAt, elevation, exitHeight, footprint, openings, ferryLanding, sameCell, directions as dirs} from '../src/harbor.mjs';
import {FIRST_HARBOR} from '../src/harbor-levels.mjs';

const tau=2*Math.PI;
const RISE=17;
export const SIGN_AT=.7, CELEBRATION_END=2.85;
const clamp=n=>Math.max(0,Math.min(1,n));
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
  }else if(ground==='f'){
    poly(c,[[cx-10,cy+2],[cx,cy-3],[cx+10,cy+1],[cx,cy+6]],'#dcbc89','#9b7651',1);
    for(const dx of [-9,9]){
      line(c,[[cx+dx,cy+3],[cx+dx,cy-4]],'#765344',3);
      oval(c,cx+dx,cy-4,2.4,1.3,'#fdf0c0');
    }
    line(c,[[cx-9,cy-2],[cx,cy+2],[cx+9,cy-2]],'#b47654',1.7);
  }else if(ground==='t'||ground==='T'){
    oval(c,cx,cy,14,8,'#97703e');oval(c,cx,cy-1,10,5,'#f2d08b');
    for(let i=0;i<8;i++)oval(c,cx+11*Math.cos(i*tau/8),cy-1+5.5*Math.sin(i*tau/8),1.5,1.1,'#745a39');
  }else if(ground==='x'||ground==='X'){
    for(const dx of [-.22,.22])for(const dy of [-.22,.22]){const p=point(v,x+dx,y+dy);oval(c,...p,3.8,2.4,'#82768c');}
  }else if(ground==='o'||ground==='O'){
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
function routeTicket(c,ride){
  c.save();c.translate(13,-12);
  const ink=ride==='ferry'?'#25655f':'#785372';
  c.fillStyle='#fff1bf';c.strokeStyle=ink;c.lineWidth=1.8;
  c.beginPath();c.roundRect(-8,-9,16,17,3);c.fill();c.stroke();
  if(ride==='ferry'){
    poly(c,[[-5,2],[5,2],[2,5],[-3,5]],ink);
    poly(c,[[-4,0],[1,-6],[1,0]],ink);
  }else line(c,[[-4,4],[-4,-2],[0,-6],[4,-2],[4,4]],ink,2.5);
  c.restore();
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
function courier(c,x,y,walk,facing,cheer=0){
  c.save();c.translate(x,y);
  // Turn on the ground plane. Gravity, the legs and the satchel stay upright.
  const length=Math.hypot(...facing),fx=facing[0]/length,fy=facing[1]/length;
  const pt=(ahead,side,height)=>[fx*ahead-fy*side,fy*ahead+fx*side*.68-height];
  const nearSide=fx<0?-1:1,stride=Math.sin(walk);
  oval(c,0,2,8.5,3.2,'#4b717650');
  c.translate(0,-Math.abs(stride)*2.1-cheer*7);
  for(const side of [-1,1]){
    line(c,[pt(0,side*2.5,4),pt(stride*side*2,side*3.6,0)],'#914e41',1.7);
  }
  function tail(){
    const fin=(ahead,side)=>[fx*ahead-fy*side,fy*ahead+fx*side-7.8];
    poly(c,[fin(-4,0),fin(-10,-3.4),fin(-13,-3.1),fin(-11,0),fin(-13,3.4),fin(-9,3.8),fin(-4,1.8)],'#d46b50','#b56049',.65);
  }
  function head(){
    for(const side of [-1,1]){
      line(c,[pt(5,side*2,12),pt(8,side*2.5,17),pt(11+side,side*3.8,18)],'#8f5545',1.1);
    }
    oval(c,...pt(5,0,9.5),5.3,5.5,'#ffa77e');
    const eyes=fy>.55?[-1,1]:Math.abs(fx)>.44||fy>=0?[nearSide]:[];
    for(const side of eyes)oval(c,...pt(7,side*2.45,10.5),1.15,1.4,'#244b4e');
  }
  if(fy<0)head();else tail();
  oval(c,0,-7.4,6.8,5.4,'#ef9872');
  if(fy<0)tail();
  const [bx,by]=pt(-2,nearSide*2,9);
  poly(c,[[bx-3.3,by-3.8],[bx+2.8,by-3.4],[bx+3.2,by+1.9],[bx-3.2,by+2.4]],'#e3b353','#906a45',.8);
  line(c,[[bx-2.4,by-2.5],[bx,by-.7],[bx+2.1,by-2.3]],'#fff0bb',.9);
  if(fy>=0)head();
  if(cheer>0)line(c,[pt(3,nearSide*2,6),pt(8,nearSide*2,7+cheer*7),pt(10,nearSide*2,8+cheer*7)],'#b96448',1.8);
  c.restore();
}
function highlight(c,v,tile,color,fill) {poly(c,corners(v,tile.x,tile.y,RISE*elevation(v.level,tile.x,tile.y)),fill,color,2.8);}
function canvasBoat(c,facing,furled=false){
  const length=Math.hypot(...facing),fx=facing[0]/length,fy=facing[1]/length;
  const at=(fore,side,z=0)=>[fx*fore-fy*side,fy*fore+fx*side-z];
  const rim=[[-12,-4],[-5,-6],[6,-5],[16,0],[6,5],[-5,6],[-12,4]];
  c.save();
  poly(c,rim.map(([a,b])=>at(a,b,-3)),'#51889266');
  poly(c,rim.map(([a,b])=>at(a,b,0)),'#925738','#66493c',1.3);
  poly(c,rim.map(([a,b])=>at(a,b,3.1)),'#f0ce90','#795940',1.1);
  line(c,[at(-11,-4,4),at(-11,4,4)],'#734938',2.2);
  const mast=at(-3,0,4),peak=at(-3,0,25);
  line(c,[mast,peak],'#485748',1.85);
  if(furled){
    line(c,[at(-9,0,10),at(5,0,10)],'#876b56',3.6);
    line(c,[at(-9,0,11),at(5,0,11)],'#f9dfaa',2.5);
  }else{
    poly(c,[at(-2,0,23),at(9,0,7),at(-2,0,8)],'#fff0bf','#ae8057',.85);
    poly(c,[at(-5,0,21),at(-12,0,7),at(-5,0,8)],'#d96c51');
  }
  poly(c,[peak,at(4,0,24),at(-3,0,21)],'#e48453','#96573e',.65);
  // A pointed coral bow and a square transom stay visible with the sails furled.
  poly(c,[at(6,-4,3.4),at(16,0,3.4),at(6,4,3.4),at(8,0,3.4)],'#de6346','#794b40',.85);
  c.restore();
}
function sailArrow(c,v,p,selected=false){
  const [dx,dy]=dirs[p.r],at=(t,side)=>point(v,p.x+dx*t-dy*side,p.y+dy*t+dx*side);
  if(selected){
    const tip=at(.69,0),arrow=[tip,at(.43,-.16),at(.46,-.052),at(.3,-.052),at(.3,.052),at(.46,.052),at(.43,.16)];
    poly(c,arrow,'#fff1ac','#314d54',3);poly(c,arrow,'#ffcb62','#fff3bf',.9);
  }else poly(c,[at(.61,0),at(.34,-.13),at(.37,0),at(.34,.13)],'#fff1ac','#427c79',1.3);
}
function quaySignal(c,center,open){
  const [x,y]=center;
  line(c,[[x+11,y+2],[x+11,y-10]],'#645b48',1.7);
  const end=open?[x+17,y-15]:[x+18,y-9];
  line(c,[[x+11,y-9],end],open?'#2e7865':'#a14937',4);
  oval(c,...end,1.4,1.4,'#fff0bf');
}
function mechanism(c,v,p,turns){
  const center=point(v,p.x,p.y);
  if(p.type==='ferry'){c.save();c.translate(...center);canvasBoat(c,point(v,...dirs[p.r]));c.restore();sailArrow(c,v,p);return;}
  if(p.type==='dial'){
    const angle=(p.r+turns)*Math.PI/2;
    const exit=(a)=>point(v,p.x+.49*Math.cos(a),p.y+.49*Math.sin(a),2);
    oval(c,...center,17,10,'#865d3e');oval(c,center[0],center[1]-2,16,9,'#dfb56c');
    for(const a of [angle,angle+Math.PI/2]){
      line(c,[center,exit(a)],'#86664c',9);line(c,[center,exit(a)],'#fff0b7',5.5);
    }
    const [x,y]=center;
    c.beginPath();c.ellipse(x,y-2,12,6,0,-2.55,-.5);c.lineWidth=1.4;c.strokeStyle='#875b36';c.stroke();
    poly(c,[[x+8,y-7],[x+12,y-4],[x+11,y-9]],'#875b36');
    oval(c,x,y-2,4,2.7,'#487875');return;
  }
  arcade(c,v,p);
}
function arcade(c,v,p,frontOnly=false){
  const [dx,dy]=dirs[p.r];
  const pt=(along,across,z)=>point(v,p.x+dx*along-dy*across,p.y+dy*along+dx*across,z);
  const front=pt(0,.19,0)[1]>pt(0,-.19,0)[1] ? .19 : -.19;
  if(!frontOnly){
    line(c,[pt(0,-.50,0),pt(0,.50,0)],'#82738a',11);line(c,[pt(0,-.50,0),pt(0,.50,0)],'#edd7ba',7);
  }
  for(const side of frontOnly?[front]:[-front,front]){
    c.beginPath();c.moveTo(...pt(-.5,side,1));c.lineTo(...pt(-.5,side,RISE));c.lineTo(...pt(.5,side,RISE));
    c.lineTo(...pt(.5,side,1));c.lineTo(...pt(.34,side,1));
    c.bezierCurveTo(...pt(.32,side,RISE-3),...pt(-.32,side,RISE-3),...pt(-.34,side,1));
    c.closePath();c.fillStyle=side===front?'#bea2a1':'#947d89';c.fill();c.lineWidth=.8;c.strokeStyle='#826e77';c.stroke();
  }
  poly(c,[pt(-.51,-.21,RISE),pt(.51,-.21,RISE),pt(.51,.21,RISE),pt(-.51,.21,RISE)],'#efcfab','#907a7c',1.5);
  for(const s of [-.22,.22])line(c,[pt(-.47,s,RISE+3),pt(.47,s,RISE+3)],'#b88379',2);
}
function boardPiece(c,v,p,lit=false,pulse=0,turns=0){
  if(p.type==='bridge'){bridge(c,v,p);return;}
  if(p.type==='ramp'){stairs(c,v,p);return;}
  if(p.type==='gate'){tideGate(c,v,p,lit,pulse);return;}
  if(['dial','viaduct','ferry'].includes(p.type)){mechanism(c,v,p,turns);return;}
  c.save();c.translate(...point(v,p.x,p.y));
  if(p.type==='booth')booth(c,p.r);else if(p.type==='tree')tree(c,p.r);
  c.restore();
}
// Give each postal stamp a beat and each pair of tide gates time to signal the crossing.
export function deliveryProgress(trip,elapsed){
  let time=elapsed-.22;
  if(time<=0)return 0;
  const last=trip.path.length-1;
  for(let step=0;step<=last;step++){
    const dwell=step===trip.turnaround ? .85 : trip.stampSteps.includes(step) ? .44 : 0;
    if(time<dwell)return step;
    time-=dwell;
    if(step===last)break;
    const a=trip.path[step],b=trip.path[step+1];
    const duration=trip.warps.includes(step) ? .8 : trip.sails?.includes(step) ? .46*(Math.abs(b.x-a.x)+Math.abs(b.y-a.y)) : 1/2.45;
    if(time<duration)return step+time/duration;
    time-=duration;
  }
  return last+time*2.45;
}
function pathLift(level,plan,trip,index){
  const t=trip.path[index],p=plan.find(piece=>piece.x===t.x&&piece.y===t.y);
  if(p?.type==='viaduct'){
    const from=trip.path[index-1]||trip.path[index+1];
    return RISE*Number((from.x===t.x?1:0)===p.r%2);
  }
  if(terrainAt(level,t.x,t.y)==='~')return 7;
  return p?.type==='ramp'?RISE/2:RISE*elevation(level,t.x,t.y);
}
function routeHeading(plan,trip,index,mix){
  const {path,warps,stampSteps}=trip,warping=warps.includes(index);
  let leg=index;
  if(warping)leg+=mix<.5?-1:1;
  else if(index===path.length-1||(!mix&&index>0&&(stampSteps.includes(index)||index===trip.turnaround)))leg--;
  const from=path[leg],to=path[leg+1];
  if(from&&to&&!warps.includes(leg))return [Math.sign(to.x-from.x),Math.sign(to.y-from.y)];
  const tile=path[warping&&mix>=.5?index+1:index];
  const gate=plan.find(p=>p.type==='gate'&&sameCell(p,tile));
  if(gate)return dirs[(gate.r+(warping&&mix<.5?2:0))%4];
  if(trip.gap&&!sameCell(tile,trip.gap))return [Math.sign(trip.gap.x-tile.x),Math.sign(trip.gap.y-tile.y)];
  return dirs[0];
}
export function courierPose(level,plan,trip,progress){
  const last=trip.path.length-1,at=Math.max(0,Math.min(last,Math.floor(progress)));
  const a=trip.path[at],b=trip.path[Math.min(last,at+1)],mix=Math.max(0,Math.min(1,progress-at));
  const sail=trip.sails?.filter(i=>i<=at).at(-1);
  const sailing=sail===at,moored=sail===undefined?trip.path[trip.sails?.[0]]:trip.path[sail+1];
  const heading=routeHeading(plan,trip,at,mix);
  if(trip.warps.includes(at)){
    const end=mix<.5?a:b;
    return {...end,lift:0,size:Math.abs(mix*2-1),warping:true,emerging:mix>=.5,pulse:Math.sin(Math.PI*mix),boat:moored,heading};
  }
  const z=pathLift(level,plan,trip,at),endZ=pathLift(level,plan,trip,Math.min(at+1,last));
  const x=a.x+(b.x-a.x)*mix,y=a.y+(b.y-a.y)*mix;
  const near=mix<.34&&z===0?a:mix>.66&&endZ===0?b:null;
  const under=near&&plan.find(p=>p.type==='viaduct'&&sameCell(p,near));
  return {x,y,lift:z+(endZ-z)*mix,size:1,warping:false,under,sailing,heading,boat:sailing?{x,y}:moored};
}
// The reply travels back over the itinerary that actually earned the receipt.
export function deliveryLights(level,plan,trip){
  const stops=[level.post,level.pier,...level.stamps];
  return trip.path.map((p,i)=>{
    const z=pathLift(level,plan,trip,i),ground=terrainAt(level,p.x,p.y);
    return {...p,z,stop:stops.some(t=>sameCell(t,p))||ground==='o'||(ground==='x'&&z===0),
      jump:trip.warps.includes(i-1),sea:trip.sails?.includes(i-1)};
  }).reverse();
}
function lightRoute(c,v,{age,lights}){
  const reach=clamp((age-SIGN_AT)/1.35)*(lights.length-1);
  for(let i=0;i<reach;i++){
    const a=lights[i],b=lights[i+1];if(a.jump)continue;
    const [ax,ay]=point(v,a.x,a.y,a.z),[bx,by]=point(v,b.x,b.y,b.z);
    const start=a.stop ? .29 : 0,end=Math.min(b.stop ? .71 : 1,reach-i);
    if(end<=start)continue;
    const along=t=>[ax+(bx-ax)*t,ay+(by-ay)*t];
    const segment=[along(start),along(end)];
    if(a.sea)c.setLineDash([2,5]);
    line(c,segment,a.sea?'#508b89':'#bc833f',a.sea?3.8:4.4);line(c,segment,'#ffeda0',2.4);
    if(a.sea)c.setLineDash([]);
    if(end<.99&&reach<i+1)oval(c,...segment[1],4.2,3.2,'#fff9c5');
  }
}
function letter(c,x,y,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);
  poly(c,[[-6,-4],[6,-4],[6,4],[-6,4]],'#fff3c6','#915f48',1.1);
  line(c,[[-5,-3],[0,.5],[5,-3]],'#ad7754',1);oval(c,0,1,1.4,1.3,'#c65e47');c.restore();
}
function keeper(c,age){
  const wave=age<SIGN_AT?0:Math.sin(clamp((age-SIGN_AT)/1.35)*Math.PI*3)**2;
  c.save();c.translate(15,4);
  oval(c,0,2,7,2.6,'#526d6754');
  line(c,[[-3,-2],[-4,1]],'#564e48',2.3);line(c,[[3,-2],[4,1]],'#564e48',2.3);
  poly(c,[[-4,-12],[4,-12],[7,-2],[-6,-2]],'#397c79','#3e6663',1);
  line(c,[[4,-9],[8,-10-wave*6]],'#397c79',2.8);
  oval(c,8,-10-wave*6,1.7,1.7,'#e8ae81');
  oval(c,0,-16,4.8,5.2,'#f2c497');oval(c,-2,-16,.85,1,'#3d5352');
  poly(c,[[-7,-19],[-4,-23],[2,-24],[6,-20],[3,-18],[-7,-18]],'#fff4cf','#526a69',1);
  line(c,[[-4,-12],[1,-10],[3,-13]],'#d87058',1.9);c.restore();
}
const flagColors=['#db6854','#448d87','#ecc15f','#7796ad'];
function salutingBeacon(c,age){
  if(age<SIGN_AT)return;
  const t=age-SIGN_AT,rise=clamp(t/.25),fade=Math.sin(Math.PI*clamp(t/1.55));
  c.save();c.translate(0,-28);
  if(fade>.01){
    const ray=c.createRadialGradient(0,0,1,0,0,92);
    ray.addColorStop(0,'#fff2ad');ray.addColorStop(1,'#ffe8a000');
    c.save();c.globalAlpha=.6*fade;c.rotate(-.4+.36*clamp(t/1.5));
    poly(c,[[0,0],[-91,-25],[-90,6]],ray);poly(c,[[0,0],[91,25],[90,-6]],ray);c.restore();
  }
  oval(c,0,0,8*rise,8*rise,'#ffedac9c');oval(c,0,0,3.5*rise,3.5*rise,'#fff8c3');
  c.globalAlpha=rise;
  line(c,[[-32,13],[-32,-2]],'#85694d',1.5);line(c,[[-32,-2],[-24,1],[-15,2],[-5,-2]],'#886a4e',1);
  for(let i=0;i<4;i++){
    const x=-31+6.5*i,y=i===0?-1:1;poly(c,[[x,y],[x+5.5,y+.2],[x+2.8,y+6]],flagColors[i]);
  }
  c.restore();
}
function handoff(c,receipt){
  const {age,grand}=receipt,toss=clamp((age-.12)/(SIGN_AT-.12));
  const cheer=Math.sin(Math.PI*clamp((age-SIGN_AT)/1.0)*2)**2;
  const x=-17*clamp(age/.27);
  courier(c,x,4,0,[1,0],cheer);
  if(age>=.12)letter(c,x+6+(9-x-6)*toss,-8-26*Math.sin(Math.PI*toss),-.18+.30*toss);
  if(age<=SIGN_AT||age>=CELEBRATION_END)return;
  const count=grand?34:23;
  for(let i=0;i<count;i++){
    const t=(age-SIGN_AT-(i%4)*.055)/1.60;if(t<=0||t>=1)continue;
    const fan=-2.79+(i*.618034%1)*2.43,speed=55+(i*19%51);
    c.save();c.globalAlpha=Math.min(1,(1-t)*3);
    c.translate(Math.cos(fan)*speed*t,-24+Math.sin(fan)*speed*t+51*t*t);
    c.rotate(i+4*t);c.fillStyle=flagColors[i%4];c.fillRect(-1.6,-2.6,3.2,5.2);c.restore();
  }
}
function showFailedWalk(c,v,plan,trip){
  // Dots stay on the actual floor. A tide gate must never paint a trail across the sea.
  const pt=i=>{const t=trip.path[i];return point(v,t.x,t.y,pathLift(v.level,plan,trip,i)+1);};
  c.save();
  for(let i=1;i<trip.path.length;i++){
    if(trip.warps.includes(i-1))continue;
    const [x,y]=pt(i-1),[toX,toY]=pt(i);
    for(const t of [.33,.67])oval(c,x+(toX-x)*t,y+(toY-y)*t,1.8,1.3,'#835735b5');
  }
  if(trip.gap){
    const {x,y}=trip.gap,[cx,cy]=point(v,x,y,RISE*elevation(v.level,x,y));
    c.translate(cx+10,cy-11);oval(c,0,0,5.2,5.2,'#a54e3c');
    for(const s of [-1,1])line(c,[[-2,-2*s],[2,2*s]],'#fff1d4',1.3);
  }
  c.restore();
}
export function drawHarbor(c,w,h,v,{plan,ghost,selected,gap,traveler,travelClock=0,focus,stamped=0,turns=stamped,receipt,quiet,showSites,service='normal',services,previewMark=0,failedTrip}){
  const level=v.level,theme=themes[service==='night'?'night':level.theme];
  const ferriesOpen=service!=='night'&&services?.ferries!==false;
  c.fillStyle=theme.sky;c.fillRect(0,0,w,h);
  c.lineWidth=1;c.strokeStyle=theme.grid;
  for(let x=14;x<w;x+=28)for(let y=14;y<h;y+=28){c.beginPath();c.moveTo(x-1.6,y);c.lineTo(x+1.6,y);c.stroke();}
  c.save();c.translate(v.ox,v.oy);c.scale(v.s,v.s);c.lineCap='round';c.lineJoin='round';
  const coords=[];for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)coords.push({x,y});
  const depth=p=>point(v,p.x,p.y)[1];
  const socket={ferry:'f',dial:'t',viaduct:'x',gate:'o'}[showSites];
  coords.sort((a,b)=>depth(a)-depth(b));
  for(const t of coords){
    tile(c,v,t.x,t.y,theme);
    const p=plan.find(p=>p.x===t.x&&p.y===t.y);
    const ground=terrainAt(level,t.x,t.y);
    if(socket&&ground.toLowerCase()===socket&&(!p||['T','X','O'].includes(ground))){
      const ring=corners(v,t.x,t.y);
      for(let i=0;i<4;i++){
        const [x,y]=ring[i],arm=j=>[x+(ring[j][0]-x)*.23,y+(ring[j][1]-y)*.23];
        line(c,[arm((i+3)%4),[x,y],arm((i+1)%4)],'#497d70',2.6);
      }
    }
    if(p&&['road','bend','plaza'].includes(p.type)){
      c.save();c.translate(0,-RISE*elevation(level,p.x,p.y));route(c,v,p.x,p.y,p);c.restore();
    }
    if(ground==='f'&&level.timetable&&(level.timetable.ferryUntil||level.timetable.ferryFrom)){
      quaySignal(c,point(v,t.x,t.y),ferriesOpen);
    }
  }
  for(const end of [level.post,level.pier,...level.stamps]){
    c.save();c.translate(0,-RISE*elevation(level,end.x,end.y));
    const center=point(v,end.x,end.y);
    for(const [i,[dx,dy]] of dirs.entries()){
      const x=end.x+dx,y=end.y+dy;
      const neighbor=plan.find(p=>footprint(p).some(t=>t.x===x&&t.y===y));
      const nextStop=[level.post,level.pier,...level.stamps].some(t=>t.x===x&&t.y===y);
      if(!nextStop&&(!neighbor||!openings(neighbor,previewMark||stamped).includes((i+2)%4))&&terrainAt(level,x,y)!=='f')continue;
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
  const gatesLit=service!=='day'&&services?.gatesOpen!==false&&plan.filter(p=>p.type==='gate').length===2;
  const objects=[...plan.filter(p=>['bridge','tree','booth','ramp','gate','dial','viaduct','ferry'].includes(p.type)),
    {...level.post,type:'post'},{...level.pier,type:'pier'},...level.stamps.map((p,i)=>({...p,type:'stamp',number:i+1}))];
  objects.sort((a,b)=>depth(a)-depth(b));
  for(const p of objects){
    c.save();c.translate(0,-RISE*elevation(level,p.x,p.y));
    if(['post','pier','stamp'].includes(p.type)){
      c.translate(...point(v,p.x,p.y));
      if(p.type==='post'){
        booth(c,0,true);
        if(receipt&&receipt.age>1.88){
          const lit=clamp((receipt.age-1.88)/.28);
          c.save();c.globalAlpha=lit;oval(c,-5,-8,4,2.5,'#ffdb85');
          line(c,[[12,-33],[20,-29],[25,-28],[31,-30]],'#8d7152',1.1);
          for(let j=0;j<3;j++){const x=13+j*5,y=-32+Math.min(j,1)*3;poly(c,[[x,y],[x+5,y+1],[x+2,y+6]],flagColors[j]);}
          c.restore();
        }
      }
      else if(p.type==='stamp')stampPost(c,p.number,p.number<=stamped);
      else lighthouse(c);
      const ride=p.type==='post'?null:level.via?.[p.type==='pier'?level.stamps.length:p.number-1];
      if(ride)routeTicket(c,ride);
    }else if(p.type==='ferry'){
      const far=ferryLanding(level,p),boat=traveler?.boat||p,isSelected=plan[selected]===p;
      const heading=point(v,...dirs[p.r]);
      if(far&&(ferriesOpen||isSelected)){
        const route=[point(v,p.x,p.y),point(v,far.x,far.y)];
        c.setLineDash(isSelected?[4,4]:[1,7]);
        if(isSelected)line(c,route,'#405860',3.7);
        line(c,route,isSelected?'#ffe5a2':'#e3fbeb',isSelected?1.9:2);c.setLineDash([]);
        if(isSelected){
          const [x,y]=route[1];c.beginPath();c.ellipse(x,y,12,6,0,0,tau);
          c.strokeStyle='#915f35';c.lineWidth=3;c.stroke();c.strokeStyle='#ffe5a2';c.lineWidth=1.5;c.stroke();
        }
      }
      for(const dock of [p,far].filter(Boolean)){
        const at=point(v,dock.x,dock.y);line(c,[[at[0]-9,at[1]+2],[at[0]+9,at[1]+2]],'#a3764c',4);
      }
      if(!traveler?.sailing){
        c.save();c.translate(...point(v,boat.x,boat.y));
        canvasBoat(c,far&&sameCell(boat,far)?heading.map(n=>-n):heading,!ferriesOpen);c.restore();
      }
      if(ferriesOpen&&!isSelected)sailArrow(c,v,p);
    }else boardPiece(c,v,p,gatesLit,quiet?0:traveler?.pulse,turns);
    c.restore();
  }
  // A bridge deck or rising stair can span the courier's drawing order.
  // Keep the traveler visible along the whole walk, including the back edge.
  if(failedTrip)showFailedWalk(c,v,plan,failedTrip);
  if(receipt)lightRoute(c,v,receipt);
  const pier=level.pier,dock=service==='night'?level.post:pier;
  if(receipt){
    const tower=point(v,pier.x,pier.y,RISE*elevation(level,pier.x,pier.y));
    c.save();c.translate(...tower);c.scale(v.ox+tower[0]*v.s<w/2?-1:1,1);salutingBeacon(c,receipt.age);c.restore();
  }
  const landing=point(v,dock.x,dock.y,RISE*elevation(level,dock.x,dock.y));
  c.save();c.translate(...landing);c.scale(v.ox+landing[0]*v.s<w/2?-1:1,1);
  keeper(c,receipt?.age??0);
  if(receipt)handoff(c,receipt);
  c.restore();
  if(!receipt&&traveler&&traveler.size>0){
    c.save();c.translate(...point(v,traveler.x,traveler.y,traveler.lift));
    const facing=point(v,...traveler.heading);
    if(traveler.sailing){canvasBoat(c,facing);c.translate(2*Math.sign(facing[0]),-3);}
    c.scale(traveler.size,traveler.size);courier(c,0,0,traveler.sailing?0:travelClock,facing);
    if(service==='night'&&sameCell(traveler,level.pier))letter(c,6,-24,.12);
    c.restore();
    if(traveler.under)arcade(c,v,traveler.under,true);
  }
  if(plan[selected]?.type==='ferry'&&!ghost){
    const boat=plan[selected];c.save();c.translate(0,-RISE*elevation(level,boat.x,boat.y));
    sailArrow(c,v,boat,true);c.restore();
  }
  if(ghost&&!ghost.error){
    const p=ghost.part;c.save();c.translate(0,-RISE*elevation(level,p.x,p.y));c.globalAlpha=.68;
    if(['road','bend','plaza'].includes(p.type))route(c,v,p.x,p.y,p);else boardPiece(c,v,p,gatesLit,0,turns);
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
  else if(['dial','viaduct','ferry'].includes(type)){c.translate(0,4);mechanism(c,v,p,0);}
  else{poly(c,corners(v,0,0),'#bdd39a');route(c,v,0,0,p);}
}
