import assert from 'node:assert/strict';
import {chromium} from './playwright.mjs';
import {harborLevel} from '../src/harbor-levels.mjs';
import {delivery,encodePlan} from '../src/harbor.mjs';
import {harborSolutions} from '../test/fixtures/harbor-post-routes.mjs';
import {deliveryProgress,projection} from '../web/harbor-art.mjs';

const base=process.env.ARENA_URL||'http://127.0.0.1:4841/';
const browser=await chromium.launch();
const failures=[],errors=[];

// Check the sprite the player sees, including the different camera on a tall screen.
// The shrimp's coral head and its red tail each have a distinct flat fill.
function paintedHeading(canvas){
  const {width,height}=canvas,data=canvas.getContext('2d').getImageData(0,0,width,height).data;
  const head={x:0,y:0,n:0},tail={x:0,y:0,n:0};
  for(let i=0;i<data.length;i+=4){
    let region;
    if(data[i]===255&&data[i+1]===167&&data[i+2]===126)region=head;
    else if(data[i]===212&&data[i+1]===107&&data[i+2]===80)region=tail;
    else continue;
    const pixel=i/4;region.x+=pixel%width;region.y+=Math.floor(pixel/width);region.n++;
  }
  if(!head.n||!tail.n)return null;
  return [head.x/head.n-tail.x/tail.n,head.y/head.n-tail.y/tail.n];
}
async function watch(page,viewport,id,samples){
  const level=harborLevel(id),plan=harborSolutions[id-1],trip=delivery(plan,level);
  await page.goto(base+'#build?level='+id+'&plan='+encodePlan(plan));
  const board=page.locator('#build[data-level="'+id+'"] .harbor-board');await board.waitFor();
  const box=await board.boundingBox(),v=projection(box.width,box.height,level);
  await page.locator('.harbor-test').tap();
  let elapsed=0;
  for(const [progress,leg] of samples){
    let time=elapsed;
    while(deliveryProgress(trip,time/1000)<progress)time+=16;
    await page.clock.runFor(time+32-elapsed);elapsed=time+32;
    const a=trip.path[leg],b=trip.path[leg+1],dx=b.x-a.x,dy=b.y-a.y;
    const sx=v.u[0]*dx+v.v[0]*dy,sy=v.u[1]*dx+v.v[1]*dy;
    const painted=await board.evaluate(paintedHeading);
    const cosine=painted?(sx*painted[0]+sy*painted[1])/(Math.hypot(sx,sy)*Math.hypot(...painted)):-1;
    if(cosine<.74)failures.push({viewport,id,progress,leg,cosine:cosine.toFixed(2)});
  }
}
try{
  for(const viewport of [{width:390,height:844},{width:844,height:390}]){
    const page=await browser.newPage({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:2});
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date('2026-01-20T00:00:00Z')});
    await page.clock.pauseAt(new Date('2026-01-20T00:00:02Z'));
    const trip=delivery(harborSolutions[11],harborLevel(12));
    const legs=new Map();
    for(let i=0;i<trip.path.length-1;i++){
      const a=trip.path[i],b=trip.path[i+1],kind=trip.sails.includes(i)?'sail':'walk';
      const key=[kind,Math.sign(b.x-a.x),Math.sign(b.y-a.y)].join('/');
      if(!legs.has(key))legs.set(key,[i+.5,i]);
    }
    assert.equal(legs.size,6);
    await watch(page,viewport,12,[...legs.values()]);
    const night=delivery(harborSolutions[6],harborLevel(7)),gate=night.warps[0];
    await watch(page,viewport,7,[[2.5,2],[gate+.14,gate-1],[gate+.86,gate+1],[night.path.length-1.5,night.path.length-2]]);
    await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
  console.log('横竖屏的四向行走、原路折返、双向乘船、过桥、潮门进出和登高朝向均通过');
}finally{await browser.close();}
