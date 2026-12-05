import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from './playwright.mjs';
import {project} from './paths.mjs';
import {harborLevel,firstEdition} from '../src/harbor-levels.mjs';
import {delivery,encodePlan,decodePlan} from '../src/harbor.mjs';
import {projection,screenCell,deliveryProgress} from '../web/harbor-art.mjs';
import {harborSolutions,firstEditionSolutions,otherCoastRoutes} from '../test/fixtures/harbor-post-routes.mjs';

const base=process.env.ARENA_URL||'http://127.0.0.1:4841/';
const out=path.join(project,'.runtime','harbor-mainline');
const browser=await chromium.launch(),errors=[];
async function player(){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    localStorage.setItem('gameplay-v1:arena-audio-v1',JSON.stringify({enabled:false}));
    Object.defineProperty(navigator,'share',{configurable:true,value:async ({url})=>{window.drawing=url;}});
  });
  await p.clock.install({time:new Date('2026-01-03T00:00:00Z')});await p.clock.pauseAt(new Date('2026-01-03T00:00:02Z'));
  return p;
}
const stage=(p,id,edition=2)=>p.locator('#build[data-level="'+id+'"][data-edition="'+edition+'"] .harbor-board').waitFor();
const read=(p,key)=>p.evaluate(k=>localStorage.getItem('gameplay-v1:'+k),key);
const pixels=p=>p.locator('.harbor-board').evaluate(c=>c.toDataURL());
async function point(p,l,x,y){
  const box=await p.locator('.harbor-board').boundingBox(),t=screenCell(projection(box.width,box.height,l),x,y);
  return {x:box.x+t.x,y:box.y+t.y};
}
async function drag(p,cdp,level,from,to){
  let a;
  if(typeof from==='string'){
    const box=await p.locator(from).boundingBox();a={x:box.x+box.width/2,y:box.y+box.height/2};
  }else a=await point(p,level,...from);
  const b=await point(p,level,...to);
  const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await send('touchStart',[a]);await send('touchMove',[{x:(a.x+b.x)/2,y:(a.y+b.y)/2}]);await send('touchMove',[b]);await send('touchEnd',[]);
}
async function run(p,trip){
  await p.locator('.harbor-test').tap();let ms=0;
  while(deliveryProgress(trip,ms/1000)<trip.path.length-1+.5)ms+=16;
  await p.clock.runFor(ms+150);
  assert.equal(await p.locator('#build').getAttribute('data-phase'),trip.arrived?'delivered':'building');
}
try{
  await mkdir(out,{recursive:true});const p=await player(),level=harborLevel(13);
  await p.goto(base+'#build?level=13');await stage(p,13);
  const badge=p.locator('.harbor-stamps button').first();
  const day=await pixels(p);await badge.tap();
  assert.notEqual(await pixels(p),day);assert.equal(await badge.getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('.harbor-stamps .stamped').count(),0);
  assert.equal(await read(p,'harbor-delivered-13'),null);assert.equal(await read(p,'harbor-plan-13-v2'),null);
  await badge.tap();assert.equal(await pixels(p),day);
  await run(p,delivery(level.start,level));assert.match(await p.locator('.harbor-status').innerText(),/已收帆/);
  assert.equal(await p.locator('.harbor-stamps .stamped').count(),1);assert.equal(await read(p,'harbor-delivered-13'),null);
  await p.screenshot({path:path.join(out,'last-ferry.png')});
  const cdp=await p.context().newCDPSession(p);
  assert.equal(await p.locator('[data-part="bridge"] .harbor-stock').innerText(),'移');
  await drag(p,cdp,level,'[data-part="bridge"]',[6,2]);await drag(p,cdp,level,[1,4],[6,4]);
  for(let i=0;i<3;i++)await p.locator('[data-act="turn"]').tap();
  await drag(p,cdp,level,[2,4],[5,4]);await p.locator('[data-part="road"]').tap();
  const at=await point(p,level,4,4);await p.touchscreen.tap(at.x,at.y);
  const draft=decodePlan(await read(p,'harbor-plan-13-v2'),level);assert.ok(draft);
  const fixed=delivery(draft,level);assert.ok(fixed.arrived);assert.ok(await p.locator('.route-ready').isHidden());
  await run(p,fixed);assert.equal(await read(p,'harbor-delivered-13'),'1');
  await p.locator('.harbor-share').tap();const link=new URL(await p.evaluate(()=>window.drawing));
  assert.equal(new URLSearchParams(link.hash.split('?')[1]).get('v'),'2');
  const friend=await player();await friend.goto(base+link.hash);await stage(friend,13);
  await run(friend,fixed);assert.equal(await read(friend,'harbor-delivered-13'),null);assert.equal(await read(friend,'harbor-plan-13-v2'),null);
  await friend.close();

  for(const id of [18,25,42]){
    const l=harborLevel(id),plan=otherCoastRoutes[id]||harborSolutions[id-1];
    await p.goto(base+'#build?level='+id+'&v=2&plan='+encodePlan(plan));await stage(p,id);
    await p.setViewportSize(id===25?{width:844,height:390}:{width:320,height:650});await p.clock.runFor(64);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1));
    if(id!==25)await p.locator('.harbor-stamps button').last().tap();
    if(id===18)await p.screenshot({path:path.join(out,'clock-preview.png')});
    if(id===25)await p.screenshot({path:path.join(out,'south-portico.png')});
    await run(p,delivery(plan,l));assert.equal(await read(p,'harbor-delivered-'+id),null);
  }
  await p.close();
  const returning=await player(),legacy=encodePlan(firstEditionSolutions[12]);
  const early=encodePlan(firstEdition(harborLevel(16)).start);
  await returning.addInitScript(({legacy,early})=>{
    if(localStorage.getItem('qa-harbor-seeded'))return;
    localStorage.setItem('gameplay-v1:harbor-plan-13',legacy);localStorage.setItem('gameplay-v1:harbor-delivered-13','1');
    localStorage.setItem('gameplay-v1:harbor-plan-16',early);localStorage.setItem('qa-harbor-seeded','1');
  },{legacy,early});
  await returning.goto(base+'#build?level=13');await stage(returning,13);
  assert.equal(await returning.locator('.harbor-picker option:checked').innerText(),'第 13 关 · 拱桥换帆 ✓');
  await run(returning,delivery(level.start,level));await returning.locator('#screen-menu').tap();
  await returning.locator('[data-act="old-draft"]').tap();await stage(returning,13,1);
  assert.match(await returning.locator('.harbor-status').innerText(),/改版前/);
  await run(returning,delivery(firstEditionSolutions[12],firstEdition(level)));
  assert.equal(await read(returning,'harbor-plan-13'),legacy);assert.equal(await read(returning,'harbor-plan-13-v2'),null);
  await returning.locator('.harbor-home').tap();await stage(returning,13);
  await returning.locator('.harbor-picker').selectOption('16');await stage(returning,16);
  assert.equal(await read(returning,'harbor-plan-16-v2'),early);assert.equal(await read(returning,'harbor-plan-16'),early);
  await returning.reload();await stage(returning,16);
  await returning.goto(base+'#build?level=13&v=99&plan='+legacy);await stage(returning,16);
  assert.ok(await returning.locator('.harbor-home').isHidden());
  await returning.close();assert.deepEqual(errors,[]);
  console.log('收帆后受阻、触屏搬桥修复、邮戳预看、双解拱廊、终章分段签收、横竖屏、新旧分享和旧存档均通过');
}finally{await browser.close();}
