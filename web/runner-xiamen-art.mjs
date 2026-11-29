import {box,oval,poly,stroke} from './runner-paint.mjs';

const scenes=new Set(['huandao','boardwalk','shanhai']);
const theme=zone=>typeof zone==='string'?zone:zone?.id;

// Coordinates below are in a 500 × 100 strip. y=100 is the existing horizon.
// A landmark's own transform is uniform, so it reads the same on a wide phone.
function waterline(c,from,to,y,color) {
  poly(c,color,[[from,y],[to,y-.6],[to-4,y+1],[from+2,y+1]]);
}
function coast(c){
  poly(c,'#afcbc4',[[0,82],[32,72],[54,75],[77,64],[91,67],[123,83],[148,87],[180,100],[0,100]]);
  poly(c,'#a7c6c5',[[302,95],[335,89],[351,90],[381,78],[396,77],[418,83],[439,85],[463,91],[500,92],[500,100],[302,100]]);
  box(c,'#8bbfc3',0,94,500,6);
  waterline(c,31,112,96,'#d8e8d9');waterline(c,310,386,98,'#d8e8d9');
}
function sailTowers(c){
  // Two asymmetrical, wind-filled sails over a low coastal podium.
  poly(c,'#7a9fa6',[[-45,0],[-46,-13],[-43,-25],[-36,-44],[-25,-66],[-17,-89],[-16,-25],[-14,0]]);
  poly(c,'#a6c7c9',[[-45,-10],[-40,-28],[-33,-44],[-23,-64],[-19,-72],[-29,-36]]);
  poly(c,'#7497a1',[[-10,0],[-11,-18],[-6,-34],[4,-54],[12,-81],[15,-101],[19,-53],[22,-20],[24,0]]);
  poly(c,'#b6d2cd',[[-8,-15],[-2,-34],[8,-55],[13,-76],[12,-59],[4,-35]]);
  box(c,'#adc1b8',-54,-2,87,4);
}
function boardwalk(c){
  poly(c,'#b1c2ba',[[0,77],[31,70],[53,71],[78,81],[103,80],[133,89],[178,94],[190,100],[0,100]]);
  box(c,'#8bb6bc',0,91,500,9);
  waterline(c,320,375,94,'#dbe2d0');waterline(c,394,476,97,'#dbe2d0');
  // An elevated timber walk winds around a granite headland on slender piles.
  poly(c,'#afaca1',[[0,76],[16,69],[33,69],[48,76],[60,74],[72,80],[90,85],[111,94],[0,99]]);
  const path=[[0,82],[30,80],[59,81],[84,85],[111,86],[134,82],[153,83]];
  for(const [x,y] of path.slice(1,-1))stroke(c,'#899996',1.6,[[x,y+1],[x,y+11]]);
  stroke(c,'#a48770',3.4,path);
  stroke(c,'#cab79a',1.4,path.map(([x,y])=>[x,y-4]));
  for(const [x,y] of path)stroke(c,'#b69e80',1.1,[[x,y-5],[x,y-1]]);
}
function hills(c){
  poly(c,'#b0c6b7',[[0,56],[39,50],[61,42],[85,45],[118,52],[149,65],[178,63],[217,75],[253,72],[290,51],[321,43],[351,35],[377,40],[406,50],[440,47],[475,54],[500,66],[500,100],[0,100]]);
  poly(c,'#8da99a',[[0,75],[33,63],[60,60],[97,68],[135,83],[165,87],[194,92],[242,94],[270,80],[294,74],[325,70],[357,61],[394,60],[432,68],[469,77],[500,74],[500,100],[0,100]]);
  poly(c,'#759786',[[0,89],[25,82],[58,77],[83,82],[114,87],[145,95],[184,100],[0,100]]);
}
function hillsideLookout(c){
  // A helical lookout joined to a high, gently sloping pedestrian bridge.
  stroke(c,'#839b91',2.3,[[-10,0],[-10,-32]]);
  stroke(c,'#839b91',2.3,[[9,-1],[9,-32]]);
  stroke(c,'#829a90',2.5,[[-53,1],[-25,-8],[-9,-10]]);
  for(const y of [-12,-21,-30]){
    oval(c,'#93aaa0',0,y,15,3.9);
    stroke(c,'#dbd6ba',2.1,[[-14,y],[-6,y+2],[4,y+2],[14,y-1]]);
    stroke(c,'#c3c3a9',1.8,[[12,y],[-11,y+7]]);
  }
  oval(c,'#d7d4b7',0,-32,14,3.4);
}

export function drawXiamenBackdrop(c,w,h,zone){
  const id=theme(zone);
  if(!scenes.has(id))return false;
  c.save();
  c.scale(w/500,h*.2/100);
  if(id==='huandao')coast(c);
  else if(id==='boardwalk')boardwalk(c);
  else hills(c);
  c.restore();
  if(id!=='boardwalk'){
    const size=Math.min(w*.0021,h*.00136);
    c.save();
    c.translate(w*(id==='huandao'?.20:.76),h*(id==='huandao'?.186:.153));
    c.scale(size,size);
    if(id==='huandao')sailTowers(c);else hillsideLookout(c);
    c.restore();
  }
  return true;
}

const palmLeaves=[
    [[.49,-4.04],[-.22,-4.70],[-1.28,-4.84],[-2.17,-4.55],[-1.32,-4.54],[-.72,-4.25]],
    [[.48,-4.04],[-.46,-4.41],[-1.35,-4.17],[-1.91,-3.63],[-1.08,-3.96],[-.46,-3.97]],
    [[.49,-4.06],[.44,-4.72],[.77,-5.32],[1.09,-5.48],[.88,-4.72]],
    [[.49,-4.03],[1.15,-4.64],[2.10,-4.72],[2.56,-4.44],[1.78,-4.50],[1.00,-4.15]],
    [[.49,-4.02],[1.24,-4.27],[1.98,-3.98],[2.23,-3.41],[1.64,-3.84],[.98,-3.94]]];

function palm(c){
  poly(c,'#aca07c',[[-.16,0],[.20,0],[.33,-2.0],[.63,-4.15],[.41,-4.18],[.08,-2.1]]);
  palmLeaves.forEach((points,i)=>poly(c,i%2?'#759885':'#93ae91',points));
}
function outcrop(c){
  poly(c,'#b3a895',[[-2.8,0],[-2.36,-.72],[-1.6,-1.18],[-.96,-1.30],[-.40,-1.79],[.45,-1.69],[1.0,-1.13],[2.12,-.99],[2.65,-.3],[2.85,0]]);
  poly(c,'#c9bca4',[[-2.35,-.72],[-1.6,-1.18],[-.96,-1.3],[-.45,-1.76],[.36,-1.65],[-.53,-1.26],[-.8,-.93],[-1.5,-.96]]);
  stroke(c,'#cde1d6',.12,[[-3,.05],[-2.6,.13],[-1.4,.13],[-.9,.22],[.5,.19]]);
}
function rail(c,project,z,side){
  const near=project(side*7.1,z),far=project(side*7.1,z+27),u=near.scale,v=far.scale;
  if(v<=0)return;
  // Put every post and rail outside x=±7.1. The road edge is at ±5.3.
  stroke(c,'#a89375',Math.max(.6,v*.14),[[near.x,near.y-u*1.15],[far.x,far.y-v*1.15]]);
  stroke(c,'#c5ad88',Math.max(.55,v*.10),[[near.x,near.y-u*.60],[far.x,far.y-v*.60]]);
  for(const p of [near,far])stroke(c,'#a89070',Math.max(.65,p.scale*.13),[[p.x,p.y],[p.x,p.y-p.scale*1.27]]);
}
function hillsideTree(c){
  stroke(c,'#8c9075',.26,[[0,0],[-.12,-1.05],[.17,-2.42]]);
  oval(c,'#819c7f',-.38,-2.05,1.0,.66);
  oval(c,'#729580',.49,-2.50,1.18,.78);
  oval(c,'#9bae85',.14,-2.91,.93,.58);
}

export function drawXiamenScenery(c,project,z,side,zone){
  const id=theme(zone);
  if(!scenes.has(id))return false;
  const row=Math.floor(z/32),p=project(side*(id==='boardwalk'?12.4:10.4),z);
  if(!(p.scale>0))return true;
  if(id==='boardwalk')rail(c,project,z,side);
  if(id==='huandao'&&side>0&&row%3!==0)return true;
  c.save();
  c.translate(p.x,p.y);
  c.scale(p.scale*side,p.scale);
  if(id==='huandao'){
    if(side<0)palm(c);
    else{
      poly(c,'#92aaa9',[[-1.4,0],[1.4,0],[.99,.32],[-.87,.32]]);
      poly(c,'#edddbb',[[.35,-2.7],[.35,-.12],[-1.12,-.12]]);
      poly(c,'#c0b99b',[[.48,-2.12],[1.25,-.14],[.48,-.14]]);
    }
  }else if(id==='boardwalk'){
    if((row+(side>0?1:0))%2===0)outcrop(c);
  }else hillsideTree(c);
  c.restore();
  return true;
}
