import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from './playwright.mjs';
import {project} from './paths.mjs';
import {HARBOR_LEVELS,harborLevel,teachesConnection} from '../src/harbor-levels.mjs';
import {decodePlan,delivery,encodePlan,starter} from '../src/harbor.mjs';
import {projection,screenCell,deliveryProgress} from '../web/harbor-art.mjs';
import {harborSolutions} from '../test/fixtures/harbor-post-routes.mjs';

const base=process.env.ARENA_URL||'http://127.0.0.1:4841/';
const out=path.join(project,'.runtime/harbor-chapters');
const mobile={viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1};
const browser=await chromium.launch(),errors=[];
async function newPlayer(){
  const page=await browser.newPage(mobile);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    localStorage.setItem('gameplay-v1:arena-audio-v1',JSON.stringify({enabled:false}));
    window.harborCues=[];window.addEventListener('glimmer-effect',e=>window.harborCues.push(e.detail));
    Object.defineProperty(navigator,'share',{configurable:true,value:({url})=>{window.testSharedHarbor=url;return Promise.resolve();}});
  });
  await page.clock.install({time:new Date('2026-01-12T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-12T00:00:02Z'));
  return page;
}
const byStage=(page,n)=>page.locator('#build[data-level="'+n+'"] .harbor-board').waitFor();
async function stored(page,key){return page.evaluate(k=>localStorage.getItem('gameplay-v1:'+k),key);}
const planKey=n=>n===1?'harbor-plan':'harbor-plan-'+n+(harborLevel(n).edition===2?'-v2':'');
async function tapCell(page,level,tile){
  const box=await page.locator('.harbor-board').boundingBox();
  const pt=screenCell(projection(box.width,box.height,level),tile.x,tile.y);
  await page.touchscreen.tap(box.x+pt.x,box.y+pt.y);
}
const stamp=p=>[p.type,p.x,p.y,p.r].join('/');
function sameParts(a,b){assert.deepEqual(a.map(stamp).sort(),b.map(stamp).sort());}
async function fitSolution(page,level,target){
  const starting=starter(level);
  const same=(p,q)=>stamp(p)===stamp(q);
  for(const p of starting.filter(p=>!target.some(q=>same(p,q)))){
    await tapCell(page,level,p);
    await page.locator('[data-act="remove"]').tap();
  }
  for(const piece of target.filter(p=>!starting.some(q=>same(p,q)))){
    await page.locator('[data-part="'+piece.type+'"]').tap();
    for(let n=0;n<piece.r;n++)await page.locator('[data-act="turn"]').tap();
    await tapCell(page,level,piece);
  }
  const saved=decodePlan(await stored(page,planKey(level.id)),level);
  assert.ok(saved);sameParts(saved,target);
  assert.ok(delivery(saved,level).arrived);
}
const viewport=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1);
try{
  await mkdir(out,{recursive:true});
  const page=await newPlayer();await page.goto(base+'#build');
  for(const level of HARBOR_LEVELS){
    await byStage(page,level.id);assert.ok(await viewport(page));
    assert.equal(await page.locator('.harbor-picker').inputValue(),String(level.id));
    assert.equal(await page.locator('.harbor-next').isVisible(),false);
    const target=harborSolutions[level.id-1],route=delivery(target,level);
    if(level.id===3){
      await page.locator('.harbor-test').tap();await page.clock.runFor(4500);
      assert.equal(await page.locator('#build').getAttribute('data-phase'),'building');
      assert.equal(await page.locator('.harbor-stamps .stamped').count(),0);
    }
    if(level.id===7)await page.screenshot({path:path.join(out,'night-start.png')});
    if(level.id===42){
      await page.setViewportSize({width:320,height:650});await page.clock.runFor(64);
      const fits=await page.locator('.harbor-palette button').evaluateAll(buttons=>buttons.every(b=>{
        const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
      }));
      assert.ok(fits);assert.ok(await viewport(page));
      await page.setViewportSize(mobile.viewport);await page.clock.runFor(64);
    }
    await fitSolution(page,level,target);
    assert.equal(await page.locator('.harbor-test.route-ready').isVisible(),teachesConnection(level));
    assert.ok(await page.locator('.harbor-notice.signed').isHidden());
    await page.locator('.harbor-test').tap();
    let elapsed=0;
    if([4,5,7,8,15,24,42].includes(level.id)){
      const at=route.sails.length?route.sails[0]+.5:route.warps.length?route.warps[0]+.24:level.id===15?route.stampSteps[0]:route.path.findIndex(p=>p.x===2&&p.y===2);
      while(deliveryProgress(route,elapsed/1000)<at)elapsed+=16;
      elapsed+=32;
      await page.clock.runFor(elapsed);
      await page.screenshot({path:path.join(out,'delivery-'+level.id+'.png')});
    }
    let end=elapsed;
    while(deliveryProgress(route,end/1000)<=route.path.length-1+.45)end+=16;
    await page.clock.runFor(end+96-elapsed);
    assert.equal(await page.locator('#build').getAttribute('data-phase'),'delivered');
    assert.equal(await page.locator('.harbor-stamps .stamped').count(),level.stamps.length);
    assert.equal(await stored(page,'harbor-delivered-'+level.id),'1');
    if([1,42,100].includes(level.id)){
      const board=page.locator('.harbor-board'),pixels=()=>board.evaluate(el=>el.toDataURL());
      const before=await pixels();await page.clock.runFor(980);
      assert.notEqual(await pixels(),before);assert.ok(await page.locator('.harbor-notice.signed').isVisible());
      assert.ok(await page.evaluate(()=>window.harborCues.includes('harbor-signed')));
      await page.screenshot({path:path.join(out,'signed-'+level.id+'.png')});
      await page.clock.runFor(2400);const settled=await pixels();
      await page.clock.runFor(600);assert.equal(await pixels(),settled);
    }
    if(level!==HARBOR_LEVELS.at(-1))await page.locator('.harbor-next').tap();
    console.log(level.id,level.name,'通过触屏搭建与签收');
  }
  const last=HARBOR_LEVELS.at(-1).id;
  assert.equal(await page.locator('.harbor-status').textContent(),'全港签收！');
  assert.ok(await page.locator('.harbor-next').isHidden());
  await page.locator('.harbor-share').tap();
  const share=new URL(await page.evaluate(()=>window.testSharedHarbor));
  assert.equal(new URLSearchParams(share.hash.split('?')[1]).get('level'),String(last));
  assert.equal(new URLSearchParams(share.hash.split('?')[1]).get('v'),harborLevel(last).edition?String(harborLevel(last).edition):null);
  const friend=await newPlayer();await friend.emulateMedia({reducedMotion:'reduce'});await friend.goto(base+share.hash);await byStage(friend,last);
  await friend.locator('.harbor-home').waitFor();await friend.locator('.harbor-test').tap();await friend.clock.runFor(18000);
  assert.equal(await friend.locator('#build').getAttribute('data-phase'),'delivered');
  assert.ok(await friend.locator('.harbor-notice.signed').isVisible());assert.equal(await friend.locator('.harbor-status').textContent(),'签收啦！');
  assert.equal(await stored(friend,'harbor-delivered-'+last),null);assert.equal(await stored(friend,planKey(last)),null);
  await friend.locator('.harbor-home').tap();await byStage(friend,1);await friend.close();

  // Legacy first-island links must not replace the player's chapter or current level.
  await page.goto(base+'#build?plan='+encodePlan(harborSolutions[0]));await byStage(page,1);
  await page.locator('.harbor-home').tap();await byStage(page,last);
  await page.reload();await byStage(page,last);assert.equal(await page.locator('.harbor-picker option').filter({hasText:'✓'}).count(),last);
  await page.locator('.harbor-picker').selectOption('4');await byStage(page,4);
  const saved=await stored(page,planKey(4));sameParts(decodePlan(saved,HARBOR_LEVELS[3]),harborSolutions[3]);
  await page.locator('#screen-menu').tap();await page.locator('[data-act="reset"]').tap();
  sameParts(decodePlan(await stored(page,planKey(4)),HARBOR_LEVELS[3]),starter(HARBOR_LEVELS[3]));
  await page.locator('[data-act="undo"]').tap();assert.equal(await stored(page,planKey(4)),saved);
  await page.setViewportSize({width:320,height:650});await page.clock.runFor(70);assert.ok(await viewport(page));
  await page.setViewportSize({width:844,height:390});await page.clock.runFor(70);assert.ok(await viewport(page));
  await page.screenshot({path:path.join(out,'terrace-landscape.png')});
  await page.goto(base+'#build?level='+(last+1)+'&plan=1');await byStage(page,4);
  assert.ok(await page.locator('.harbor-home').isHidden());assert.equal(await stored(page,planKey(4)),saved);
  await page.close();
  const returning=await newPlayer();
  await returning.addInitScript(plan=>{
    localStorage.setItem('gameplay-v1:harbor-last-level','7');
    localStorage.setItem('gameplay-v1:harbor-plan-7',plan);
    for(let id=1;id<=7;id++)localStorage.setItem('gameplay-v1:harbor-delivered-'+id,'1');
  },encodePlan(harborSolutions[6]));
  await returning.goto(base+'#build');await byStage(returning,7);
  assert.equal(await returning.locator('.harbor-picker option').filter({hasText:'✓'}).count(),7);
  await returning.locator('.harbor-next').tap();await byStage(returning,8);
  assert.equal(await stored(returning,'harbor-plan-7'),encodePlan(harborSolutions[6]));
  await returning.close();assert.deepEqual(errors,[]);
  console.log('旧图纸、跨浏览器同关图纸、逐关进度、重摆撤销和横竖屏通过');
}finally{await browser.close();}
