import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from './playwright.mjs';
import {project} from './paths.mjs';
import {harborLevel} from '../src/harbor-levels.mjs';
import {decodePlan,encodePlan} from '../src/harbor.mjs';
import {commissionBoard,mailTrip} from '../src/harbor-commissions.mjs';
import {deliveryProgress,projection,screenCell} from '../web/harbor-art.mjs';
import {harborSolutions} from '../test/fixtures/harbor-post-routes.mjs';
import {commissionPlans} from '../test/fixtures/harbor-commission-plans.mjs';

const base=process.env.ARENA_URL||'http://127.0.0.1:4841/';
const out=path.join(project,'.runtime','harbor-wayfinding');
const browser=await chromium.launch(),errors=[];
async function player(){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    localStorage.setItem('gameplay-v1:arena-audio-v1',JSON.stringify({enabled:false}));
    Object.defineProperty(navigator,'share',{configurable:true,value:async ({url})=>{window.sharedDrawing=url;}});
  });
  await page.clock.install({time:new Date('2026-01-20T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-20T00:00:02Z'));
  return page;
}
const waitStage=(p,n,order='gold')=>p.locator('#build[data-level="'+n+'"][data-order="'+order+'"] .harbor-board').waitFor();
const read=(p,key)=>p.evaluate(k=>localStorage.getItem('gameplay-v1:'+k),key);
const phase=p=>p.locator('#build').getAttribute('data-phase');
async function fits(p){
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1));
  for(const sel of ['.harbor-board','.harbor-test','.harbor-palette']){
    const box=await p.locator(sel).boundingBox(),size=p.viewportSize();
    assert.ok(box.width>35&&box.height>30&&box.x>=-1&&box.y>=-1&&box.x+box.width<=size.width+1&&box.y+box.height<=size.height+1,sel);
  }
}
async function tapCell(p,level,cell){
  const box=await p.locator('.harbor-board').boundingBox(),pt=screenCell(projection(box.width,box.height,level),cell.x,cell.y);
  await p.touchscreen.tap(box.x+pt.x,box.y+pt.y);
}
async function arrange(p,n,target){
  const level=commissionBoard(harborLevel(n)),key='harbor-order-plan-'+n;
  const current=decodePlan(await read(p,key),level),token=piece=>encodePlan([piece]);
  const includes=(plan,piece)=>plan.some(other=>token(other)===token(piece));
  for(const piece of current.filter(item=>!includes(target,item))){
    await tapCell(p,level,piece);await p.locator('[data-act="remove"]').tap();
  }
  for(const piece of target.filter(item=>!includes(current,item))){
    await p.locator('[data-part="'+piece.type+'"]').tap();
    for(let i=0;i<piece.r;i++)await p.locator('[data-act="turn"]').tap();
    await tapCell(p,level,piece);
  }
  assert.deepEqual(decodePlan(await read(p,key),level).map(token).sort(),target.map(token).sort());
  assert.ok(await p.locator('.harbor-test.route-ready').isHidden());
}
const elapsed=(trip,progress)=>{
  let ms=0;while(deliveryProgress(trip,ms/1000)<progress)ms+=16;
  return ms+64;
};
async function run(p,n,plan,{nightScreenshot=false}={}){
  const trip=mailTrip(plan,commissionBoard(harborLevel(n)));
  await p.locator('.harbor-test').tap();let ms=0;
  if(trip.turnaround!==undefined){
    assert.equal(await p.locator('#build').getAttribute('data-service'),'day');
    ms=elapsed(trip,trip.turnaround);await p.clock.runFor(ms);
    assert.equal(await p.locator('#build').getAttribute('data-service'),'night');assert.equal(await phase(p),'testing');
    assert.match(await p.locator('.harbor-status').innerText(),/回信/);
    assert.equal(await read(p,'harbor-order-delivered-32'),null);
    if(nightScreenshot)await p.screenshot({path:path.join(out,'night-reply.png')});
  }
  await p.clock.runFor(elapsed(trip,trip.path.length-1+.5)-ms+130);
  assert.equal(await phase(p),trip.arrived?'delivered':'building');
}
try{
  await mkdir(out,{recursive:true});
  const p=await player(),ordinary=encodePlan(harborSolutions[10]);
  await p.addInitScript(code=>{
    if(localStorage.getItem('qa-seeded'))return;
    localStorage.setItem('gameplay-v1:harbor-plan-11',code);localStorage.setItem('gameplay-v1:harbor-delivered-11','1');
    localStorage.setItem('qa-seeded','1');
  },ordinary);
  await p.goto(base+'#build?level=11');await waitStage(p,11,'normal');
  await p.locator('.harbor-order-switch').tap();await waitStage(p,11);
  assert.match(await p.locator('.harbor-order-goal').innerText(),/6 \/ 5/);
  await run(p,11,harborSolutions[10]);assert.match(await p.locator('.harbor-status').innerText(),/再省 1 件/);
  assert.equal(await read(p,'harbor-order-delivered-11'),null);
  await arrange(p,11,commissionPlans[11]);await run(p,11,commissionPlans[11]);
  assert.equal(await read(p,'harbor-order-delivered-11'),'1');assert.equal(await read(p,'harbor-plan-11'),ordinary);
  await p.locator('.harbor-next').tap();await waitStage(p,20);
  await arrange(p,20,commissionPlans[20]);await run(p,20,commissionPlans[20]);
  assert.equal(await p.locator('.harbor-stamps .stamped').count(),2);assert.equal(await read(p,'harbor-delivered-20'),null);
  await p.locator('.harbor-next').tap();await waitStage(p,32);
  await p.setViewportSize({width:320,height:650});await p.clock.runFor(80);await fits(p);
  await p.screenshot({path:path.join(out,'day-blueprint.png')});
  const noGate=commissionPlans[32].filter(piece=>!(piece.type==='gate'&&piece.x===2));
  await arrange(p,32,noGate);await run(p,32,noGate);
  assert.match(await p.locator('.harbor-status').innerText(),/回信受阻/);
  await arrange(p,32,commissionPlans[32]);
  await p.setViewportSize({width:844,height:390});await p.clock.runFor(80);await fits(p);
  await run(p,32,commissionPlans[32],{nightScreenshot:true});
  await p.clock.runFor(1000);assert.ok(await p.locator('.harbor-notice.signed').isVisible());
  assert.equal(await p.locator('.harbor-status').innerText(),'金邮戳！');
  assert.equal(await read(p,'harbor-delivered-32'),null);assert.equal(await read(p,'harbor-order-delivered-32'),'1');
  await p.locator('.harbor-share').tap();const url=new URL(await p.evaluate(()=>window.sharedDrawing));
  assert.equal(new URLSearchParams(url.hash.split('?')[1]).get('order'),'gold');
  const friend=await player();await friend.emulateMedia({reducedMotion:'reduce'});await friend.goto(base+url.hash);await waitStage(friend,32);
  await run(friend,32,commissionPlans[32]);assert.ok(await friend.locator('.harbor-notice.signed').isVisible());
  assert.equal(await read(friend,'harbor-order-plan-32'),null);assert.equal(await read(friend,'harbor-order-delivered-32'),null);
  await friend.locator('.harbor-home').tap();await waitStage(friend,1,'normal');await friend.close();
  await p.goto(base+'#build');await waitStage(p,32);await p.reload();await waitStage(p,32);
  assert.equal(await p.locator('.harbor-picker option').filter({hasText:'◆'}).count(),3);
  assert.equal(await p.locator('.harbor-picker option').filter({hasText:'✓'}).count(),1);
  await p.locator('.harbor-order-switch').tap();await waitStage(p,32,'normal');
  await p.locator('.harbor-picker').selectOption('gold-11');await waitStage(p,11);
  await p.locator('.harbor-order-switch').tap();await waitStage(p,11,'normal');
  assert.equal(await read(p,'harbor-plan-11'),ordinary);
  await p.close();assert.deepEqual(errors,[]);
  console.log('三张进阶邮单的触屏搭建、超额与回程失败、昼夜往返、横竖屏、两套图纸与独立金戳、分享回访通过');
}finally{await browser.close();}
