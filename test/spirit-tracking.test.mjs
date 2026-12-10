import assert from 'node:assert/strict';
import {test} from 'node:test';
import {nest} from '../src/spirit.mjs';
import {followSurface,grayscale,pinSurface,stageTransform,toStage} from '../src/spirit-tracking.mjs';

const width=160,height=252,point={x:.37,y:.56};
const origin={x:Math.round(point.x*(width-1)),y:Math.round(point.y*(height-1))};
function frame(sample){
  const pixels=Uint8Array.from({length:width*height},(_,i)=>sample(i%width,Math.floor(i/width)));
  return {width,height,pixels};
}
function texture(x,y){
  const a=Math.floor(x/3),b=Math.floor(y/3),f=x/3-a,g=y/3-b;
  function ink(i,j){
    const h=Math.imul(i+271,73856093)^Math.imul(j+73,19349663);
    return 24+((Math.imul(h^(h>>>16),1597334677)>>>21)%205);
  }
  return ((1-f)*ink(a,b)+f*ink(a+1,b))*(1-g)+((1-f)*ink(a,b+1)+f*ink(a+1,b+1))*g;
}
function shifted(dx,dy,scale=1,angle=0,exposure=0){
  const a=Math.cos(angle)/scale,b=Math.sin(angle)/scale;
  return frame((x,y)=>{
    const u=x-origin.x-dx,v=y-origin.y-dy;
    return Math.min(255,texture(origin.x+a*u+b*v,origin.y-b*u+a*v)+exposure);
  });
}
test('tracks a chosen surface through camera translation, zoom, roll and exposure changes',()=>{
  const anchor=pinSurface(shifted(0,0),point);
  assert.ok(anchor);
  for(let i=1;i<=7;i++){
    const pose=followSurface(anchor,shifted(4*i,-2*i,1+i*.035,.022*i,i*1.7));
    assert.ok(pose,'lost the original surface at frame '+i);
    assert.ok(Math.abs(pose.x*(width-1)-origin.x-4*i)<1.6);
    assert.ok(Math.abs(pose.y*(height-1)-origin.y+2*i)<1.6);
    assert.ok(Math.abs(pose.scale-1-i*.035)<.06);
  }
});
test('rejects featureless walls, pure stripes and missing surfaces, then recognizes the original patch',()=>{
  const blank=frame(()=>114),base=shifted(0,0);
  assert.equal(pinSurface(blank,point),null);
  assert.equal(pinSurface(frame(x=>(x%12)*19),point),null);
  const anchor=pinSurface(base,point);
  assert.equal(followSurface(anchor,blank),null);
  assert.equal(followSurface(anchor,frame((x,y)=>texture(x+764,y+539))),null);
  const pose=followSurface(anchor,shifted(15,7));
  assert.ok(pose);
  assert.ok(Math.abs(pose.x*(width-1)-origin.x-15)<1);
  assert.equal(followSurface(anchor,{...base,width:height,height:width}),null);
});
test('touch coordinates invert the rendered placement and scale in portrait and landscape',()=>{
  for(const [w,h] of [[390,804],[980,560]]){
    const pose={x:.28,y:.67,scale:1.35},transform=stageTransform(pose,w,h);
    const floor=toStage(pose,transform,w,h);
    assert.ok(Math.abs(floor.x-nest.x)<1e-10);
    assert.ok(Math.abs(floor.y-nest.y-.075*Math.min(w,h)/h)<1e-10);
    const screen={x:(transform.x+.63*w*transform.scale)/w,y:(transform.y+.29*h*transform.scale)/h};
    const touch=toStage(screen,transform,w,h);
    assert.ok(Math.abs(touch.x-.63)<1e-10 && Math.abs(touch.y-.29)<1e-10);
    assert.equal(toStage(screen,null,w,h),screen);
  }
  assert.deepEqual([...grayscale({width:2,height:1,data:[0,0,0,255,255,255,255,255]}).pixels],[0,255]);
});
