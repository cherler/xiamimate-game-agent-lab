import {bellShells,clamp,flowerWicks,harborLights,reflection,spiritPosition} from '../src/spirit.mjs';
import {light,line,oval,poly,ring,spark} from './spirit-drawing.mjs';

const turn=Math.PI*2;
export const voyagePalettes={
  bells:['#54453e','#bb8654','#edbd79','#ffe8b0'],
  wicks:['#60423f','#d98352','#ffbc71','#fff0b1'],
  mirror:['#284e62','#529b9f','#b1ded3','#ffdc91'],
  home:['#324b64','#668ba3','#b9dbdb','#ffdc8b']
};

function bronzeShell(c,tucked){
  const head=tucked?.32:.53;
  if(!tucked)for(const d of [-1,1])for(let j=0;j<2;j++){
    const x=d*(.40+j*.18);line(c,[[x,.28],[x+d*.19,.48],[x+d*.25,.40]],'#8d5546',.095);
  }
  oval(c,-.10,.03,.78,.62,'#594b42',-.16);
  oval(c,-.13,-.03,.73,.59,'#b98559',-.15);
  oval(c,-.20,-.12,.58,.44,'#d6a869',-.18);
  const spiral=[];
  for(let n=0;n<=34;n++){const a=n/34*turn*1.45,r=.035+.033*a;spiral.push([-.23+r*Math.cos(a),-.13+r*.80*Math.sin(a)]);}
  line(c,spiral,'#8b5f47',.068);
  for(const x of [-.48,-.26,-.04])line(c,[[x,.38],[x+.09,.48]],'#f5d697',.04);
  if(tucked){oval(c,.43,.20,.24,.22,'#574d43');return;}
  oval(c,.47,.23,head,.31,'#bf704c');oval(c,.53,.31,.33,.14,'#efab72');
  for(const x of [.37,.66]){
    line(c,[[x,.18],[x+.025,-.07]],'#8f5b44',.065);oval(c,x+.025,-.10,.082,.11,'#493d3c');oval(c,x+.046,-.13,.029,.035,'#fff0c4');
  }
  poly(c,[[.74,.29],[1.01,.09],[.97,.28],[1.11,.22],[1.01,.43],[.78,.45]],'#df9166');
}
function wickMouse(c,t,sleep){
  const swish=Math.sin(t*2.4)*.065;
  line(c,[[-.48,.27],[-.85,.24],[-1.00,-.07],[-.92,-.42+swish]],'#714b47',.13);
  line(c,[[-.50,.27],[-.85,.21],[-.96,-.06],[-.90,-.42+swish]],'#e29b65',.066);
  const tx=-.90,ty=-.60+swish;
  poly(c,[[tx-.17,ty+.04],[tx-.09,ty-.10],[tx+.025,ty-.35],[tx+.08,ty-.15],[tx+.17,ty-.19],[tx+.18,ty+.04],[tx,ty+.21]],sleep?'#ac7f5b':'#ffb24e');
  if(!sleep){oval(c,tx+.019,ty+.04,.075,.119,'#fff0a1');spark(c,tx+.07,ty-.38,.06,'#ffda91');}
  oval(c,-.13,.19,.70,.45,'#9f6954',-.14);oval(c,-.19,.11,.62,.35,'#d9915f',-.15);
  oval(c,-.52,.45,.22,.095,'#735047');oval(c,.31,.46,.23,.10,'#7e5246');
  oval(c,.35,-.21,.24,.28,'#a25d4c',-.20);oval(c,.47,-.33,.21,.24,'#d98b67',.16);
  oval(c,.43,-.35,.112,.144,'#f5bd91');
  poly(c,[[.06,-.09],[.43,-.23],[.66,-.11],[1.03,.13],[.70,.32],[.29,.33],[.07,.17]],'#e7a66e');
  poly(c,[[.41,.23],[.78,.19],[.97,.14],[.72,.32],[.43,.35]],'#f8d2a0');
  oval(c,.99,.13,.065,.064,'#71484b');
  if(sleep)line(c,[[.58,.028],[.65,.057],[.72,.019]],'#493e40',.046);
  else{oval(c,.63,.01,.08,.101,'#423d40');oval(c,.655,-.018,.028,.034,'#fff3bc');}
  for(let i=0;i<2;i++)line(c,[[.76,.19+i*.035],[1.13,.23+i*.065]],'#806652',.017);
}
function mirrorRay(c,t){
  const rise=Math.sin(t*3.4)*.13;
  line(c,[[0,.13],[-.09,.46],[-.21,.69],[-.28,.86],[-.16,.99]],'#5e9a9f',.067);
  poly(c,[[0,-.62],[.22,-.49],[.53,-.35],[1.15,-.34+rise],[.83,.15+rise],[.55,.31],[.25,.21],[0,.49],[-.25,.21],[-.55,.31],[-.83,.15-rise],[-1.15,-.34-rise],[-.52,-.35],[-.22,-.49]],'#284e62');
  for(const d of [-1,1]){
    poly(c,[[0,-.52],[d*.28,-.40],[d*.56,-.27],[d*1.02,-.27+d*rise],[d*.64,.14],[d*.28,.10],[0,.34]],'#529b9f');
    line(c,[[d*.30,-.22],[d*.56,-.12],[d*.74,-.16+d*rise]],'#b1ded3',.050);
  }
  poly(c,[[0,-.51],[.20,-.28],[.16,.08],[0,.36],[-.15,.08],[-.20,-.28]],'#8ec5bc');
  line(c,[[-.39,-.01],[.02,-.22],[.40,-.06]],'#d1d4a0',.018);
  for(const [x,y] of [[-.39,-.01],[.02,-.22],[.40,-.06]])spark(c,x,y,.067,'#ffdf99');
  for(const x of [-.15,.15])oval(c,x,-.30,.043,.057,'#293f53');
}
function whale(c,t){
  const fin=Math.sin(t*2.9)*.12;
  poly(c,[[-.60,.18],[-.94,.04],[-1.26,-.33+fin],[-1.18,-.44+fin],[-.92,-.37+fin],[-.76,-.15],[-.72,-.42+fin],[-.53,-.57+fin],[-.54,-.16]],'#47667e');
  oval(c,.04,.02,.84,.48,'#324b64',-.07);oval(c,.07,-.035,.80,.415,'#668ba3',-.065);
  oval(c,.20,.19,.62,.22,'#b9dbdb',-.09);
  poly(c,[[-.23,.22],[-.04,.55+fin],[.14,.62+fin],[.17,.44],[.09,.25]],'#476d88');
  oval(c,.49,-.07,.074,.091,'#283e52');oval(c,.509,-.096,.023,.026,'#fff9d6');
  line(c,[[.55,.14],[.67,.16],[.77,.11]],'#527789',.030);
  for(const [x,y] of [[-.41,-.14],[-.27,-.24],[-.11,-.17]])spark(c,x,y,.046,'#ffdfa0');
  line(c,[[-.19,-.39],[-.19,-.59],[-.27,-.67]],'#46697d',.045);
  poly(c,[[-.30,-.73],[-.19,-.85],[-.07,-.73],[-.10,-.56],[-.25,-.55]],'#edb96e');
  oval(c,-.185,-.68,.053,.086,'#fff3b4');
}
export function voyageSpirit(c,x,y,s,kind,t,emotion){
  c.save();c.translate(x,y);c.scale(s,s);
  if(kind==='bells')bronzeShell(c,false);
  else if(kind==='wicks')wickMouse(c,t,emotion==='sleep');
  else if(kind==='mirror')mirrorRay(c,t);
  else whale(c,t);
  c.restore();
}
function flower(c,x,y,r,lit,t){
  c.save();c.translate(x,y);c.scale(r,r);
  oval(c,0,.85,.98,.20,'#554d4b60');
  line(c,[[0,.86],[.04,.30],[0,-.05]],'#486a59',.103);
  for(const dir of [-1,1]){
    poly(c,[[0,.65],[dir*.27,.35],[dir*.76,.24],[dir*.59,.62],[dir*.24,.73]],'#759478');
    oval(c,dir*(lit?.37:.19),-.04,.26,.54,lit?'#eaa264':'#977c70',dir*(lit?.92:.33));
  }
  oval(c,0,.08,.47,.23,lit?'#b87448':'#72675b');line(c,[[0,.06],[0,-.31]],'#5b4a44',.081);
  if(lit){
    const a=Math.sin(t*5)*.07;light(c,0,-.37,1.50,'#ffca725c','#ffd99400');
    poly(c,[[-.22,-.16],[-.26,-.39],[-.11,-.66],[.05+a,-.95],[.15,-.62],[.26,-.43],[.22,-.21],[.05,-.09]],'#ffae54');
    oval(c,.01,-.32,.12,.19,'#fff3b0');
  }else{
    const smoke=[[0,-.33],[-.09,-.47],[-.04,-.63]];
    line(c,smoke,'#e6ddc9bb',.035);ring(c,0,-.08,.72,.72,'#f6d0a4',.04,3.5,5.8);
  }
  c.restore();
}
function harborGlyph(c,x,y,s,i,lit){
  const color=lit?'#ffdf91':'#9cb4c0';
  c.save();c.translate(x,y);c.scale(s,s);
  oval(c,0,.74,.76,.24,'#334f61');poly(c,[[-.56,.59],[-.40,.31],[.39,.31],[.56,.59],[0,.82]],'#61818b');
  ring(c,0,-.12,.69,.69,color,.058);
  if(i===0){
    poly(c,[[-.38,.05],[-.26,-.14],[-.20,-.37],[0,-.51],[.21,-.37],[.27,-.16],[.37,.05]],color);oval(c,0,.12,.09,.08,color);
  }else if(i===1){
    poly(c,[[-.25,.08],[-.28,-.17],[-.04,-.53],[.03,-.29],[.17,-.36],[.28,-.07],[.19,.14],[-.05,.26]],color);
  }else spark(c,0,-.11,.45,color);
  c.restore();
}
export function shoreObjects(c,g,w,h,t,reduced){
  if(!g.kind)return;
  const u=Math.min(w,h),size=u*.101;
  if(g.kind==='bells'&&g.phase==='roaming'){
    bellShells(g).forEach((p,i)=>{
      const x=p.x*w,y=p.y*h,s=size*.93,paired=i===g.variant;
      c.save();c.translate(x,y);c.scale(s,s);bronzeShell(c,true);c.restore();
      for(let k=0;k<(paired?2:1);k++){
        const phase=reduced?.62:(t*.56-k*.28+1)%1;
        c.save();c.globalAlpha=reduced?.86:1-phase*.82;
        const r=s*(.75+phase*.77-(reduced?k*.34:0));
        ring(c,x,y+s*.42,r,r*.32,paired?'#fff0b8':'#b5d5d0',paired?2.2:1.4);c.restore();
      }
      if(paired){line(c,[[x+s*.36,y-s*.46],[x+s*.44,y-s*.65]],'#fff3c2',2);line(c,[[x+s*.47,y-s*.40],[x+s*.60,y-s*.55]],'#fff3c2',2);}
    });
  }else if(g.kind==='wicks'){
    flowerWicks(g).forEach((p,i)=>flower(c,p.x*w,p.y*h,size*.86,!!(g.wicks&(1<<i)),t));
  }else if(g.kind==='mirror'&&g.phase==='roaming'){
    const p=spiritPosition(g),other=reflection(g),age=g.lastFx?.type==='mirage'?g.time-g.lastFx.start:5;
    c.save();c.globalAlpha=age<.8?.10:.51;c.translate(other.x*w,other.y*h);c.scale(-1,1);voyageSpirit(c,0,0,size*.96,'mirror',t,'idle');c.restore();
    for(let i=0;i<3;i++){
      const phase=reduced?(i+1)/4:(t*.62+i/3)%1;
      c.save();c.globalAlpha=1-phase*.72;ring(c,p.x*w,p.y*h+size*.49,size*(.66+.85*phase),size*(.12+.23*phase),'#d4fff2',2,0,Math.PI*.97);c.restore();
    }
  }else if(g.kind==='home'){
    const pts=harborLights(g).map(p=>[p.x*w,p.y*h]);
    for(let i=0;i<2;i++){
      c.save();const lit=g.legs>i;
      if(!lit)c.setLineDash([3,8]);line(c,[pts[i],pts[i+1]],lit?'#ffdc92':'#cadad895',lit?3:1.6);c.restore();
      if(g.legs===i){
        const k=reduced?.53:(t*.62)%1;
        spark(c,pts[i][0]*(1-k)+pts[i+1][0]*k,pts[i][1]*(1-k)+pts[i+1][1]*k,u*.012,'#fff2b7');
      }
    }
    if(g.legs===2){
      const [x,y]=pts[2];const grad=c.createLinearGradient(x,y,w*.12,h*.35);
      grad.addColorStop(0,'#ffe5a75c');grad.addColorStop(1,'#ffecaf00');
      poly(c,[[x,y-u*.034],[w*.06,h*(.27+.027*Math.sin(t))],[w*.03,h*.56],[x,y+u*.035]],grad);
    }
    pts.forEach(([x,y],i)=>{if(i<=g.legs)light(c,x,y,u*.079,'#ffd37b65','#ffc29600');harborGlyph(c,x,y,u*.053,i,i<=g.legs);});
  }
}
export function whaleReunion(c,g,w,h,reduced){
  const u=Math.min(w,h),age=g.time-g.capture.start,p=clamp(age/2.45,0,1),s=p*p*(3-2*p);
  const from=g.capture.at,end={x:.5+.18*u/w,y:.565-.17*u/h};
  const x=(from.x*(1-s)+end.x*s)*w,y=(from.y*(1-s)+end.y*s)*h-(reduced?0:Math.sin(p*Math.PI)*u*.056);
  const mx=end.x*w+u*.129,my=end.y*h-u*.035;
  c.save();c.globalAlpha=.18+.72*s;c.translate(mx,my);c.scale(-1,1);voyageSpirit(c,0,0,u*.094,'home',reduced?0:g.time,'idle');c.restore();
  voyageSpirit(c,x,y,u*(.10-.045*s),'home',reduced?0:g.time,'idle');
  if(p>.72)for(let i=0;i<4;i++){const a=-2.4+i*.53;spark(c,x+Math.cos(a)*u*.061,y+Math.sin(a)*u*.078,u*.008*s,'#fff0af');}
}
