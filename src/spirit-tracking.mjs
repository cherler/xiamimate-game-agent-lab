// Track a textured spot in the visible camera crop. Features stay relative to the
// first frame so an unrelated patch cannot gradually replace the chosen surface.
import {nest} from './spirit.mjs';

const patchRadius=3, patchSide=2*patchRadius+1, samples=patchSide**2;

export function grayscale({width,height,data}){
  const pixels=new Uint8Array(width*height);
  for(let i=0,j=0;i<pixels.length;i++,j+=4)pixels[i]=(77*data[j]+150*data[j+1]+29*data[j+2])>>8;
  return {width,height,pixels};
}

// Two strong gradient directions distinguish corners from ambiguous straight edges.
function corner(frame,x,y){
  const {width,pixels}=frame;
  let xx=0,xy=0,yy=0;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const i=(y+dy)*width+x+dx,gx=pixels[i+1]-pixels[i-1],gy=pixels[i+width]-pixels[i-width];
    xx+=gx*gx;xy+=gx*gy;yy+=gy*gy;
  }
  return (xx+yy-Math.hypot(xx-yy,2*xy))/50;
}
function descriptor(frame,x,y){
  const values=new Float32Array(samples);
  let n=0,sum=0,energy=0;
  for(let j=-patchRadius;j<=patchRadius;j++)for(let i=-patchRadius;i<=patchRadius;i++){
    const v=frame.pixels[(y+j)*frame.width+x+i];values[n++]=v;sum+=v;
  }
  for(let i=0;i<n;i++){values[i]-=sum/n;energy+=values[i]**2;}
  const norm=Math.sqrt(energy);
  if(norm<7*Math.sqrt(n))return null;
  for(let i=0;i<n;i++)values[i]/=norm;
  return values;
}
export function pinSurface(frame,point){
  const {width,height}=frame,x=Math.round(point.x*(width-1)),y=Math.round(point.y*(height-1));
  const reach=Math.max(14,Math.round(Math.min(width,height)*.18)),margin=patchRadius+1,candidates=[];
  for(let j=Math.max(margin,y-reach);j<=Math.min(height-1-margin,y+reach);j+=2)
    for(let i=Math.max(margin,x-reach);i<=Math.min(width-1-margin,x+reach);i+=2){
      const score=corner(frame,i,j);
      if(score>90)candidates.push({x:i,y:j,score});
    }
  candidates.sort((a,b)=>b.score-a.score);
  const features=[];
  for(const p of candidates){
    const dx=p.x-x,dy=p.y-y;
    if(features.some(f=>Math.hypot(f.dx-dx,f.dy-dy)<Math.max(8,reach*.43)))continue;
    const patch=descriptor(frame,p.x,p.y);
    if(patch)features.push({dx,dy,patch});
    if(features.length===8)break;
  }
  if(features.length<3)return null;
  return {width,height,features,last:{x,y,a:1,b:0},misses:0};
}
function offsetsFor(width,{a,b}){
  const offsets=[];
  for(let j=-patchRadius;j<=patchRadius;j++)for(let i=-patchRadius;i<=patchRadius;i++)
    offsets.push(Math.round(i*a-j*b)+Math.round(i*b+j*a)*width);
  return offsets;
}
function match(frame,feature,last,offsets,radius){
  const {width,height,pixels}=frame;
  const px=Math.round(last.x+last.a*feature.dx-last.b*feature.dy);
  const py=Math.round(last.y+last.b*feature.dx+last.a*feature.dy);
  const margin=Math.ceil(patchRadius*(Math.abs(last.a)+Math.abs(last.b)))+1;
  const left=Math.max(margin,px-radius),right=Math.min(width-1-margin,px+radius);
  const top=Math.max(margin,py-radius),bottom=Math.min(height-1-margin,py+radius);
  let bestScore=.72,bestX,bestY;
  // Small corners can be just one pixel wide, including when the camera
  // returns after an occlusion. Search every pixel in this bounded window.
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    let sum=0,energy=0,dot=0;
    const base=y*width+x;
    for(let k=0;k<samples;k++){
      const v=pixels[base+offsets[k]];sum+=v;energy+=v*v;dot+=feature.patch[k]*v;
    }
    const variance=energy-sum*sum/samples;
    if(variance<samples*25)continue;
    const score=dot/Math.sqrt(variance);
    if(score>bestScore){bestScore=score;bestX=x;bestY=y;}
  }
  return bestX===undefined?null:{x:bestX,y:bestY,score:bestScore,dx:feature.dx,dy:feature.dy};
}
// Least-squares 2D similarity: translation, rotation and uniform scale.
function fit(points){
  let dx=0,dy=0,x=0,y=0;
  for(const p of points){dx+=p.dx;dy+=p.dy;x+=p.x;y+=p.y;}
  const n=points.length;dx/=n;dy/=n;x/=n;y/=n;
  let sum=0,dot=0,cross=0;
  for(const p of points){
    const u=p.dx-dx,v=p.dy-dy,px=p.x-x,py=p.y-y;
    sum+=u*u+v*v;dot+=px*u+py*v;cross+=py*u-px*v;
  }
  if(sum<25)return null;
  const a=dot/sum,b=cross/sum;
  return {x:x-a*dx+b*dy,y:y-b*dx-a*dy,a,b};
}
export function followSurface(anchor,frame){
  if(frame.width!==anchor.width||frame.height!==anchor.height)return null;
  const last=anchor.last,short=Math.min(frame.width,frame.height);
  const radius=anchor.misses?Math.min(40,Math.round(short*.25)):Math.max(10,Math.round(short*.105));
  const offsets=offsetsFor(frame.width,last);
  const matches=anchor.features.map(f=>match(frame,f,last,offsets,radius)).filter(Boolean);
  let inliers=[],quality=0;
  for(let i=0;i<matches.length;i++)for(let j=i+1;j<matches.length;j++){
    const t=fit([matches[i],matches[j]]);
    if(!t)continue;
    const scale=Math.hypot(t.a,t.b),relative=scale/Math.hypot(last.a,last.b);
    if(scale<.4||scale>2.6||relative<.66||relative>1.5)continue;
    const agreeing=matches.filter(p=>Math.hypot(t.x+t.a*p.dx-t.b*p.dy-p.x,t.y+t.b*p.dx+t.a*p.dy-p.y)<2.6);
    const score=agreeing.reduce((s,p)=>s+p.score,0);
    if(score>quality){quality=score;inliers=agreeing;}
  }
  if(inliers.length<Math.max(3,Math.ceil(anchor.features.length*.48))){anchor.misses++;return null;}
  const transform=fit(inliers);
  if(!transform){anchor.misses++;return null;}
  anchor.last=transform;anchor.misses=0;
  return {x:transform.x/(frame.width-1),y:transform.y/(frame.height-1),scale:Math.hypot(transform.a,transform.b)};
}

// The chosen pixel touches the ground below the sprite. The same transform
// is inverted for touch input, including all of the existing puzzle objects.
export function stageTransform(pose,w,h){
  const scale=pose.scale,ground=nest.y*h+.075*Math.min(w,h);
  return {scale,x:pose.x*w-scale*nest.x*w,y:pose.y*h-scale*ground};
}
export function toStage(point,transform,w,h){
  if(!transform)return point;
  return {x:(point.x*w-transform.x)/(transform.scale*w),y:(point.y*h-transform.y)/(transform.scale*h)};
}
