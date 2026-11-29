import {xy,SIDE} from '../src/snake.mjs';
import {prepareBoard,color,circle,rounded,line} from './arcade-canvas.mjs';

export function snakeGeometry(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(w-23,h-23)/SIDE;
  return {x:(w-SIDE*scale)/2,y:(h-SIDE*scale)/2,scale,w,h};
}
export function drawSnake(canvas,s,{previous=null,progress=1,effects=[],headTrace=[],now=0,reduced=false,player=0}={}){
  const g=snakeGeometry(canvas),c=prepareBoard(canvas,g);
  if(!c)return;
  const a=g.scale,k=SIDE*a;
  rounded(c,g.x-1,g.y-1,k+2,k+2,5,'#638493');
  for(let y=0;y<SIDE;y++)for(let x=0;x<SIDE;x++){
    c.fillStyle=(x+y)%2?'#204357':'#25485a';c.fillRect(g.x+x*a,g.y+y*a,a+.1,a+.1);
    circle(c,g.x+(x+.5)*a,g.y+(y+.5)*a,Math.max(1,a*.036),'#456474');
  }
  if(s.food>=0){
    const [x,y]=xy(s.food),cx=g.x+(x+.5)*a,cy=g.y+(y+.5)*a;
    c.save();c.translate(cx,cy);c.rotate(Math.PI/4);
    rounded(c,-a*.24,-a*.24,a*.48,a*.48,a*.075,'#ffdc80');c.restore();circle(c,cx-a*.07,cy-a*.08,a*.055,'#fff8c8');
  }
  s.bodies.forEach((body,side)=>{
    for(let i=body.length-1;i>=0;i--){
      let [x,y]=xy(body[i]);
      if(previous&&previous.game==='snake'&&previous.bodies[side][i]!=null){
        const [px,py]=xy(previous.bodies[side][i]);
        if(Math.abs(x-px)+Math.abs(y-py)<=1){x=px+(x-px)*progress;y=py+(y-py)*progress;}
      }
      const gap=i===0?.055:i===body.length-1?.17:.095;
      const left=g.x+(x+gap)*a,top=g.y+(y+gap)*a,size=a*(1-gap*2);
      rounded(c,left,top,size,size,a*(i===0?.25:.19),s.alive[side]?color[side]:'#95a4aa');
      if(i===0){
        const dir=s.dirs[side],dx=dir==='right'?1:dir==='left'?-1:0,dy=dir==='down'?1:dir==='up'?-1:0;
        for(const z of [-1,1])circle(c,left+size*(.5+dx*.22+dy*z*.19),top+size*(.5+dy*.22+dx*z*.19),a*.073,'#17354a');
      }
    }
  });
  if(s.tick<4&&s.alive[player]){
    const [x,y]=xy(s.bodies[player][0]),dir=s.dirs[player],dx=dir==='right'?1:dir==='left'?-1:0,dy=dir==='down'?1:dir==='up'?-1:0,cx=g.x+(x+.5)*a,cy=g.y+(y+.5)*a;
    c.save();c.strokeStyle='#fff0ad';c.lineWidth=Math.max(2,a*.08);c.beginPath();c.moveTo(cx+dx*a*.6,cy+dy*a*.6);c.lineTo(cx+dx*a*1.35,cy+dy*a*1.35);c.moveTo(cx+dx*a*1.05+dy*a*.2,cy+dy*a*1.05-dx*a*.2);c.lineTo(cx+dx*a*1.35,cy+dy*a*1.35);c.lineTo(cx+dx*a*1.05-dy*a*.2,cy+dy*a*1.05+dx*a*.2);c.stroke();c.restore();
  }
  if(!s.alive[player]){
    const path=headTrace.length>1?headTrace:s.bodies[player].slice(0,7).reverse();c.save();c.setLineDash([a*.15,a*.15]);c.strokeStyle='#fff0bb';c.lineWidth=Math.max(2,a*.08);c.beginPath();path.forEach((cell,i)=>{const [x,y]=xy(cell);if(i)c.lineTo(g.x+(x+.5)*a,g.y+(y+.5)*a);else c.moveTo(g.x+(x+.5)*a,g.y+(y+.5)*a);});c.stroke();c.setLineDash([]);for(const [i,cell]of path.entries()){const [x,y]=xy(cell);circle(c,g.x+(x+.5)*a,g.y+(y+.5)*a,a*(i===path.length-1?.13:.065),'#fff0bb');}c.restore();
  }
  canvas.dataset.snakeTrace=String(!s.alive[player]?headTrace.length:0);
  for(const crash of s.collisions||[]){
    const cx=g.x+(crash.x+.5)*a,cy=g.y+(crash.y+.5)*a;
    rounded(c,cx-a*.48,cy-a*.48,a*.96,a*.96,5,'#b94e51aa');
    line(c,cx-a*.22,cy-a*.22,cx+a*.22,cy+a*.22,4,'#fff0c9');line(c,cx+a*.22,cy-a*.22,cx-a*.22,cy+a*.22,4,'#fff0c9');
    c.fillStyle='#fff0c9';c.font='bold 13px system-ui';c.textAlign='center';c.fillText(crash.kind,cx,Math.max(g.y+14,cy-a*.6));
  }
  for(const effect of effects){
    const age=(now-effect.at)/800;if(age<0||age>1)continue;const [x,y]=xy(effect.cell),cx=g.x+(x+.5)*a,cy=g.y+(y+.5)*a;
    c.save();c.globalAlpha=1-age;c.strokeStyle=color[effect.actor];c.lineWidth=3;c.beginPath();c.arc(cx,cy,a*(reduced?.45:.24+age*.7),0,Math.PI*2);c.stroke();
    if(!reduced)for(let n=0;n<9;n++){const angle=n*Math.PI*2/9,r=a*(.2+age*.9);circle(c,cx+Math.cos(angle)*r,cy+Math.sin(angle)*r,a*.065*(1-age),'#ffdc80');}
    c.font=`800 ${Math.max(18,a*.55)}px system-ui`;c.textAlign='center';c.strokeStyle='#17354a';c.lineWidth=4;const label='+'+effect.points,ly=cy-a*(reduced?.6:.45+age*.7);c.strokeText(label,cx,ly);c.fillStyle='#fff0a8';c.fillText(label,cx,ly);c.restore();
  }
}
