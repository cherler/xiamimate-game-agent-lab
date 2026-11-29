const PI = Math.PI, TAU = PI * 2;
export const juices = ['#ed524c','#f8a239','#b1ce48','#cd5982'];
const peel = ['#47876a','#ee9030','#bbbc54','#d55072'];
const dark = ['#275d4c','#b55921','#73813b','#8b3854'];
const flesh = ['#ff796c','#ffbb62','#efeaae','#fae3df'];
const spans = [[1.06,.93],[.98,.96],[.9,1.05],[.91,1.03]];
function oval(c,x,y,rx,ry,color,angle=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fillStyle=color;c.fill();
}
function rind(c,k) {
  c.beginPath();
  if (k===2) {
    c.moveTo(-.06,-1.04);c.bezierCurveTo(.40,-1.05,.38,-.57,.60,-.30);
    c.bezierCurveTo(1.27,.50,.65,1.06,0,1.06);c.bezierCurveTo(-.88,1.09,-1.15,.42,-.68,-.20);
    c.bezierCurveTo(-.48,-.48,-.46,-1,-.06,-1.04);
  } else if (k===3) {
    c.moveTo(0,1.02);c.bezierCurveTo(-.34,.97,-1.05,.07,-.92,-.44);
    c.bezierCurveTo(-.86,-1.08,-.35,-.96,0,-.86);c.bezierCurveTo(.36,-.97,.86,-1.04,.94,-.43);
    c.bezierCurveTo(1,.10,.33,.97,0,1.02);
  } else c.ellipse(0,0,...spans[k],0,0,TAU);
  c.closePath();
}
export function drawFruit(c,k,x,y,r,angle=0) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
  rind(c,k);c.fillStyle=peel[k];c.fill();c.lineWidth=.065;c.strokeStyle=dark[k];c.stroke();
  c.save();c.clip();
  if (k===0) {
    c.strokeStyle='#245f53';c.lineWidth=.14;
    for (const n of [-.8,-.31,.22,.73]) {
      c.beginPath();c.moveTo(n*.60,-1.1);c.bezierCurveTo(n*1.6-.14,-.5,n*1.45+.1,.31,n*.7,1.1);c.stroke();
    }
  } else if (k===1) {
    for(let i=0;i<16;i++) oval(c,.77*Math.sin(i*2.4)*Math.sqrt(i/16),.78*Math.cos(i*2.4)*Math.sqrt(i/16),.026,.034,'#c77326');
  } else if (k===3) {
    for(let row=0;row<4;row++) for(let col=0;col<5;col++) {
      const px=(col-2)*.33+(row%2)*.13,py=-.49+row*.34;
      oval(c,px,py,.037,.074,'#ffe4a4',-.22);
    }
  } else {
    for(let i=0;i<20;i++) oval(c,.80*Math.sin(i*2.4)*Math.sqrt(i/20),.73*Math.cos(i*2.4)*Math.sqrt(i/20)+.16,.020,.025,'#899642');
  }
  oval(c,-.38,-.37,.12,.25,'#fff7d488',.65);
  c.restore();
  if(k!==0) {
    c.lineWidth=.08;c.lineCap='round';c.strokeStyle='#674a37';c.beginPath();c.moveTo(0,-.82);c.quadraticCurveTo(.04,-1.1,.20,-1.22);c.stroke();
    oval(c,.27,-.96,.28,.10,'#447e54',-.34);
    if(k===3){oval(c,-.26,-.80,.32,.09,'#396c50',-.3);oval(c,.01,-.77,.1,.25,'#497b47',-.2);}
  }
  c.restore();
}
export function drawHalf(c,h) {
  c.save();c.translate(h.x,h.y);c.rotate(h.angle);c.scale(h.radius,h.radius);
  const k=h.kind,s=h.side;
  c.beginPath();c.arc(0,0,1,s>0?0:PI,s>0?PI:TAU);c.closePath();c.fillStyle=peel[k];c.fill();
  c.beginPath();c.arc(0,0,.87,s>0?0:PI,s>0?PI:TAU);c.closePath();c.fillStyle=flesh[k];c.fill();
  for(let i=0;i<5;i++) {
    const a=(i+.5)*PI/5,dx=Math.cos(a),dy=s*Math.sin(a);
    if(k===1){c.beginPath();c.moveTo(.14*dx,.14*dy);c.lineTo(.78*dx,.78*dy);c.lineWidth=.045;c.strokeStyle='#ffe1ab';c.stroke();}
    else oval(c,.55*dx,.48*dy,.042,k===0?.098:.055,k===3?'#b35a66':'#63432c',-a*s);
  }
  c.restore();
}

export function drawStall(c,left,right,top,bottom) {
  const width=right-left;
  c.fillStyle='#f6e7ca';c.fillRect(left,top,width,bottom-top);
  c.lineWidth=1;c.strokeStyle='#dccbaa';
  for(let x=Math.floor(left/57)*57;x<right;x+=57) {
    c.beginPath();c.moveTo(x,top);c.lineTo(x,bottom);c.stroke();
  }
  for(let y=top+35;y<bottom;y+=57) {
    c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke();
  }
  c.fillStyle='#fff5dd';c.fillRect(left,top,width,19);
  for(let x=Math.floor(left/40)*40,i=Math.floor(left/40);x<right;x+=40,i++){
    c.fillStyle=i%2?'#f9ddad':'#d1634b';
    c.beginPath();c.moveTo(x,top);c.lineTo(x+40,top);c.lineTo(x+40,top+13);c.quadraticCurveTo(x+20,top+34,x,top+13);c.closePath();c.fill();
  }
}
export const counterTop=bottom=>Math.min(500,bottom-21);
export function drawCounter(c,left,right,bottom,drinks) {
  const top=counterTop(bottom),width=right-left;
  c.fillStyle='#c88a59';c.fillRect(left,top,width,6);
  c.fillStyle='#e6b87f';c.fillRect(left,top+6,width,5);
  c.fillStyle='#557d6b';c.fillRect(left,top+11,width,bottom-top);
  c.strokeStyle='#789581';c.lineWidth=1.4;
  for(let x=Math.floor(left/36)*36;x<right;x+=36){
    c.beginPath();c.moveTo(x,top+14);c.lineTo(x,bottom);c.stroke();
  }
  // The crates mark where the next toss comes from. The filled glasses
  // accumulate at the counter, so a three-colour cut leaves a visible reward.
  c.save();c.translate(left+34,top);
  drawFruit(c,1,-12,-8,10,.15);drawFruit(c,2,4,-9,10,-.24);drawFruit(c,3,19,-7,8,.13);
  c.fillStyle='#aa7250';c.fillRect(-27,-5,56,11);c.fillStyle='#e8bd86';c.fillRect(-29,-6,60,4);
  c.restore();
  const count=Math.min(5,drinks.length);
  for(let i=0;i<count;i++){
    const x=right-21-(count-i-1)*22,y=top-1,colors=drinks[drinks.length-count+i];
    c.save();c.translate(x,y);c.beginPath();c.moveTo(-8,-20);c.lineTo(8,-20);c.lineTo(5.5,0);c.lineTo(-5.5,0);c.closePath();
    c.fillStyle='#fff3cc';c.fill();c.save();c.clip();
    colors.forEach((k,j)=>{c.fillStyle=juices[k];c.fillRect(-8,-5.8*(j+1),16,5.8);});
    c.restore();c.strokeStyle='#79664f';c.lineWidth=1.1;c.stroke();
    c.beginPath();c.moveTo(2,-19);c.lineTo(5,-25);c.lineTo(8,-26);c.stroke();c.restore();
  }
}
export function drawSwipe(c,t) {
  c.save();c.translate(200,259);
  const dx=-67+134*((t%2.3)/2.3);
  c.strokeStyle='#fff9de';c.lineWidth=4;c.setLineDash([6,7]);c.lineCap='round';
  c.beginPath();c.moveTo(-67,28);c.lineTo(68,-29);c.stroke();
  c.setLineDash([]);oval(c,dx,-dx*.42,6.5,6.5,'#fffbed');
  c.beginPath();c.moveTo(54,-31);c.lineTo(69,-29);c.lineTo(61,-17);c.stroke();c.restore();
}
