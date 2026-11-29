import {NIGHT_FORK,SEGMENT,nightForkAt} from '../src/kart.mjs';

function shape(c,color,...points){
 c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);
 for(const point of points.slice(1))c.lineTo(...point);
 c.closePath();c.fill();
}

export function nightSky(c,w,h,horizon){
 const sky=c.createLinearGradient(0,0,0,horizon);
 sky.addColorStop(0,'#14233e');sky.addColorStop(1,'#ab6870');c.fillStyle=sky;c.fillRect(0,0,w,horizon);
 c.fillStyle='#fff1c5';c.beginPath();c.arc(w*.73,horizon*.33,horizon*.10,0,7);c.fill();
 for(let i=0;i<30;i++){
  const x=(i*17%31)/31*w,top=horizon*(.54+(i*13%19)/48),width=w*.048;
  c.fillStyle=i%2?'#263549':'#354052';c.fillRect(x,top,width,horizon-top+2);
  c.fillStyle=i%3?'#d49a60':'#75c8bd';c.fillRect(x+width*.25,top+5,width*.22,2);
 }
}

// Local coordinates are in road-world units, projected by the same scale as the kerbs.
function lighthouse(c){
 shape(c,'#57696b',[-13,0],[-9,-3],[10,-3],[14,0]);
 shape(c,'#fff3d9',[-7,-2],[-4,-37],[4,-37],[7,-2]);
 shape(c,'#cf6251',[-6,-9],[-5,-16],[5,-16],[6,-9]);
 shape(c,'#cb6053',[-5,-23],[-4,-29],[4,-29],[5,-23]);
 c.fillStyle='#315260';c.fillRect(-6,-37,12,2);c.fillRect(-4,-43,8,6);
 c.fillStyle='#ffe79b';c.fillRect(-3,-42,6,4);
 shape(c,'#a84e42',[-7,-43],[0,-48],[7,-43]);
 c.fillStyle='#385467';c.fillRect(-1.8,-7,3.6,5);
}
function ridgeGate(c,reverse){
 for(const x of [-38,37]){c.fillStyle='#ad7151';c.fillRect(x,-28,2.5,28);c.fillStyle='#e5ca95';c.fillRect(x-1,-4,4.5,4);}
 c.fillStyle='#c69762';c.fillRect(-40,-26,82,2);
 shape(c,'#384e61',[-45,-32],[-31,-29],[30,-29],[46,-32],[42,-26],[-42,-26]);
 c.fillStyle='#ebd6a4';c.fillRect(-7,-28,14,7);
 const d=reverse?-1:1;
 shape(c,'#5a4441',[-d*3,-26],[d,-26],[d,-27],[d*4,-24.5],[d,-22],[d,-23.5],[-d*3,-23.5]);
}
function stall(c,i){
 c.fillStyle='#613d41';c.fillRect(-8,-13,16,13);c.fillStyle='#402c39';c.fillRect(-6,-11,12,8);
 shape(c,i%2?'#cf6861':'#508b8c',[-10,-12],[-7,-16],[7,-16],[10,-12]);
 for(const x of [-6,5]){
  c.fillStyle='#ffbf69';c.beginPath();c.ellipse(x,-11,1.4,2,0,0,7);c.fill();
 }
 c.fillStyle='#df926d';c.fillRect(-7,-4,14,1.4);
}
export function roadLandmarks(c,track,a){
 const i=a.index,s=a.scale;
 if(track==='harbor'){
  if(i===35||i===63){
   c.save();c.translate(a.x+(i===35?1:-1)*a.width*1.35,a.y);c.scale(s,s);lighthouse(c);c.restore();
  }
  if(i>=64&&i<86&&i%3===0){
   for(const side of [-1,1]){c.fillStyle='#e1d7b8';c.fillRect(a.x+side*a.width*1.15,a.y-6*s,2*s,6*s);}
  }
 }else if(track==='ridge'){
  if(i===23||i===52){c.save();c.translate(a.x,a.y);c.scale(s,s);ridgeGate(c,i===52);c.restore();}
 }else if(i%6===0){
  const side=i%12?-1:1;c.save();c.translate(a.x+side*a.width*1.48,a.y);c.scale(s,s);stall(c,i/6);c.restore();
 }
}

export function nightMedian(c,a,b){
 const fork=nightForkAt(a.index*SEGMENT),next=nightForkAt(b.index*SEGMENT);
 if(!fork&&!next)return;
 const apex={left:NIGHT_FORK.split,right:NIGHT_FORK.split};
 const left=fork||apex,right=next||apex;
 const at=(point,lane)=>point.x+point.scale*26*lane;
 const strip=(fill,leftA,rightA,leftB,rightB)=>shape(c,fill,[at(a,leftA),a.y],[at(a,rightA),a.y],[at(b,rightB),b.y],[at(b,leftB),b.y]);
 strip('#ba8271',left.right,1.12,right.right,1.12);
 strip(a.index%2?'#998174':'#8c766f',left.left,left.right,right.left,right.right);
 strip('#ffe5ab',left.left-.018,left.left+.018,right.left-.018,right.left+.018);
 strip('#ffe5ab',left.right-.018,left.right+.018,right.right-.018,right.right+.018);
 if(fork?.taper>.8&&a.index%5===0){
  const lane=(fork.left+fork.right)/2,x=at(a,lane),s=a.scale;
  c.fillStyle='#5a4243';c.fillRect(x-s*.4,a.y-s*4.8,s*.8,s*4.8);
  c.fillStyle='#ffd183';c.beginPath();c.ellipse(x,a.y-s*5.2,s*1.1,s*1.3,0,0,7);c.fill();
 }
}
