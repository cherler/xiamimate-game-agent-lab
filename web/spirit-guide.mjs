import {clamp,spellNames} from '../src/spirit.mjs';
import {light,line,oval,ring,spark} from './spirit-drawing.mjs';

const gestures={
  gravity:{step:'捏合',color:'#a6edd6',label:'拇指和食指捏合，另外三指舒展'},
  ember:{step:'握拳',color:'#ffc283',label:'五指收拢握拳'},
  frost:{step:'双指',color:'#adeaff',label:'伸出食指和中指，分开成 V 形'},
  arc:{step:'引线',color:'#e7c1ff',label:'只伸食指，从亮灯划到暗灯'}
};
const open=[
  [[17,35],[15,24],[13,15],[12,9]],[[25,32],[24,21],[23,10],[23,4]],
  [[34,33],[36,21],[37,12],[37,8]],[[42,36],[46,29],[48,21],[49,17]],
  [[14,47],[9,41],[3,35],[0,31]]
];
const curled=[
  [[17,35],[15,25],[18,22],[20,31]],[[25,32],[24,23],[28,21],[30,30]],
  [[34,33],[34,25],[38,24],[39,32]],[[42,36],[43,29],[46,28],[46,35]],
  [[14,47],[11,39],[19,34],[29,33]]
];
const pinchIndex=[[17,35],[15,21],[8,19],[5,27]];
const pinchThumb=[[14,47],[5,43],[0,35],[5,27]];
const lerp=(a,b,t)=>a+(b-a)*t;
function smooth(t){t=clamp(t,0,1);return t*t*(3-2*t);}
function fingerPose(spell,i){
  if(spell==='gravity')return i===0?pinchIndex:i===4?pinchThumb:open[i];
  if(spell==='arc'&&i===0||spell==='frost'&&i<2)return open[i];
  return curled[i];
}
function palm(c){
  c.beginPath();c.moveTo(15,33);c.bezierCurveTo(20,28,33,29,43,32);
  c.bezierCurveTo(48,34,47,43,43,49);c.lineTo(37,57);c.lineTo(37,63);
  c.quadraticCurveTo(28,68,18,62);c.lineTo(18,56);c.bezierCurveTo(13,53,8,48,9,42);
  c.quadraticCurveTo(10,36,15,33);c.closePath();c.fillStyle='#ead4aa';c.strokeStyle='#443e3d';c.lineWidth=2.5;c.fill();c.stroke();
}
function hand(c,spell,flex,x,y,scale){
  c.save();c.translate(x,y);c.scale(scale,scale);palm(c);
  const fingers=open.map((f,i)=>f.map(([px,py],j)=>[lerp(px,fingerPose(spell,i)[j][0],flex),lerp(py,fingerPose(spell,i)[j][1],flex)]));
  for(const i of [3,2,1,0,4]){
    const f=fingers[i],width=[7.7,8.3,7.6,6.5,8.2][i];
    line(c,f,'#504747',width+2.5);line(c,f,i===4?'#f3d8a8':'#ebcfa0',width);
    const [[bx,by],[kx,ky],,tip]=f;
    line(c,[[bx,by],[lerp(bx,kx,.48),lerp(by,ky,.48)]],'#ebcfa0',width-.4);
    if(flex>.65&&spell!=='gravity'&&fingerPose(spell,i)===curled[i]&&i<4){
      line(c,[[tip[0]-1.4,tip[1]-1.1],[tip[0]+1.6,tip[1]-1.1]],'#aa816d',.9);
    }
  }
  line(c,[[14,46],[19,49],[21,53]],'#b48a75',1.1);
  line(c,[[26,44],[33,43],[38,40]],'#bb9278',1);
  line(c,[[20,60],[28,62],[36,60]],'#b68c73',1.1);
  c.restore();
  const tip=fingers[0][3];return {x:x+scale*tip[0],y:y+scale*tip[1]};
}
function effect(c,spell,x,y,r,t){
  const tint=gestures[spell].color;
  light(c,x,y,r*1.61,tint+'70',tint+'00');
  if(spell==='gravity'){
    for(let i=0;i<3;i++){
      const a=i*2.1+t;ring(c,x,y,r*.84,r*.40,tint,1.5,0,Math.PI*1.75,a);
      oval(c,x+Math.cos(a)*r*.86,y+Math.sin(a)*r*.52,r*.12,r*.10,'#edd1a0');
    }
  }else if(spell==='ember'){
    oval(c,x,y,r*.57,r*.84,'#f69956',.16);oval(c,x-r*.08,y+r*.14,r*.32,r*.52,'#ffe5a0',-.14);
  }else if(spell==='frost'){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      line(c,[[x,y],[x+r*Math.cos(a),y+r*Math.sin(a)]],tint,1.7);
      for(const s of [-1,1])line(c,[[x+r*.52*Math.cos(a),y+r*.52*Math.sin(a)],[x+r*.52*Math.cos(a)+r*.38*Math.cos(a+s*.70),y+r*.52*Math.sin(a)+r*.38*Math.sin(a+s*.70)]],tint,1.2);
    }
  }else spark(c,x,y,r,tint);
}
function drawGuide(c,spell,time,still){
  c.clearRect(0,0,192,74);
  if(still){
    for(let i=0;i<3;i++){hand(c,spell,i===1?1:0,7+63*i,7,.85);if(i<2)line(c,[[55+i*63,34],[59+i*63,37],[55+i*63,40]],'#ceb792',1.5);}
    if(spell==='arc'){line(c,[[69,12],[79,12],[76,9],[83,11]],'#e7c1ff',1.7);}
    effect(c,spell,174,17,8,0);return;
  }
  const p=(time%4.4)/4.4,flex=smooth((p-.19)/.15)*(1-smooth((p-.70)/.14)),sweep=smooth((p-.38)/.31);
  const moving=spell==='arc',x=24+(moving?72*sweep*(1-smooth((p-.90)/.10)):0);
  const tip=hand(c,spell,flex,x,3,1);
  if(moving){
    const a={x:36,y:12},b={x:108,y:12};
    c.save();c.setLineDash([2,4]);line(c,[[a.x,a.y],[b.x,b.y]],'#ddc8ef80',1);c.restore();
    if(p>.35&&p<.85)line(c,[[a.x,a.y],[lerp(a.x,tip.x,.45),a.y+4],[tip.x,tip.y]],'#e8c8ff',2);
    for(const [i,m] of [a,b].entries()){ring(c,m.x,m.y,5,5,i&&!sweep?'#aa8eb5':'#e9cf9a',1.4);}
  }
  if(flex>.2||p>.69){
    const k=smooth((p-.29)/.33),released=smooth((p-.70)/.15),radius=5+8*k+5*released;
    effect(c,spell,moving?160:137,moving?36:35,radius,time*2);
    if(p>.75)ring(c,moving?160:137,35,16+6*released,16+6*released,gestures[spell].color,1.1);
  }
  if(p>.23&&p<.74&&spell==='gravity')ring(c,tip.x,tip.y,4.7,4.7,'#9ce9ce',1.6);
}
export function createGuide(panel,toggle,close){
  const canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d'),title=panel.querySelector('strong');
  const steps=[...panel.querySelectorAll('li')],seen=new Set();
  ctx.setTransform(canvas.width/192,0,0,canvas.height/74,0,0);
  let spell='',elapsed=0,lastPaint=-1,wasStill=false,manual=false;
  function visible(on){
    panel.hidden=!on;toggle.setAttribute('aria-expanded',String(on));elapsed=0;lastPaint=-1;
  }
  toggle.onclick=()=>{manual=panel.hidden;seen.add(spell);visible(manual);};
  close.onclick=()=>{manual=false;seen.add(spell);visible(false);toggle.focus({preventScroll:true});};
  function update(next,withCamera,roaming){
    toggle.hidden=!roaming;
    if(!roaming){visible(false);manual=false;return;}
    if(next!==spell){
      spell=next;title.textContent=spellNames[spell];steps[1].textContent=gestures[spell].step;
      canvas.setAttribute('aria-label','张掌准备，'+gestures[spell].label+'，再张掌施放'+spellNames[spell]);
      panel.dataset.guideSpell=spell;elapsed=0;lastPaint=-1;
      if(!manual)visible(false);
    }
    if(withCamera&&!seen.has(spell)){seen.add(spell);visible(true);}
  }
  function paint(dt,still){
    if(panel.hidden)return;
    elapsed+=dt;
    if(lastPaint>=0&&wasStill===still&&(still||elapsed-lastPaint<1/24))return;
    lastPaint=elapsed;wasStill=still;
    const p=(elapsed%4.4)/4.4,current=p<.23?0:p<.72?1:2;
    steps.forEach((step,i)=>step.classList.toggle('current',!still&&i===current));
    drawGuide(ctx,spell,elapsed,still);
  }
  return {update,paint,cast(){manual=false;visible(false);},cameraOff(){if(!manual)visible(false);}};
}
