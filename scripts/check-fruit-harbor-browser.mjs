import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from './playwright.mjs';
import {project} from './paths.mjs';
import {newRound,advance} from '../src/fruit.mjs';
import {decodePlan,partAt,delivery} from '../src/harbor.mjs';
import {projection,screenCell} from '../web/harbor-art.mjs';

const base=process.env.ARENA_URL||'http://127.0.0.1:4841/';
const out=path.join(project,'.runtime/fruit-harbor');
const browser=await chromium.launch();
const errors=[];
const mobile={viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1};
const context=await browser.newContext(mobile);
const random=.40;
await context.addInitScript(value=>{
  Math.random=()=>value;
  localStorage.setItem('gameplay-v1:arena-audio-v1',JSON.stringify({enabled:false}));
},random);
const page=await context.newPage();
page.on('pageerror',error=>errors.push(error.message));
const cdp=await context.newCDPSession(page);
async function touch(points){
  const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await send('touchStart',[points[0]]);
  for(const p of points.slice(1))await send('touchMove',[p]);
  await send('touchEnd',[]);
}
async function box(selector){return page.locator(selector).boundingBox();}
async function cell(x,y){
  const b=await box('.harbor-board'),p=screenCell(projection(b.width,b.height),x,y);
  return {x:p.x+b.x,y:p.y+b.y};
}
async function readOwn(p=page){return decodePlan(await p.evaluate(()=>localStorage.getItem('gameplay-v1:harbor-plan')));}
async function viewport(){
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 && document.documentElement.scrollHeight<=innerHeight+1));
}
try{
  await mkdir(out,{recursive:true});
  await page.clock.install({time:new Date('2026-01-10T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-10T00:00:02Z'));
  await page.goto(base+'#fruit');
  await page.locator('#fruit canvas').waitFor();await viewport();
  await page.screenshot({path:path.join(out,'fruit-ready.png')});
  const f=await box('#fruit canvas'),s=Math.min(f.width/400,f.height/500);
  const fp=(x,y)=>({x:f.x+(f.width-400*s)/2+x*s,y:f.y+(f.height-500*s)/2+y*s});
  await touch([fp(200,259)]);
  assert.equal(await page.locator('#fruit').getAttribute('data-phase'),'ready');
  await touch([fp(120,290),fp(198,260),fp(267,228)]);
  assert.equal(await page.locator('#fruit').getAttribute('data-phase'),'playing');
  await page.clock.runFor(1200);
  const simulated=newRound(Math.floor(random*0xffffffff));
  for(let i=0;i<72;i++)advance(simulated,1/60);
  const [first,,last]=simulated.fruit;
  await touch([fp(first.x-32,first.y),fp(last.x+32,last.y)]);
  assert.equal(await page.locator('#fruit-score').textContent(),'8','real touch swipe collects three colors');
  await page.clock.runFor(96);
  await page.screenshot({path:path.join(out,'fruit-slice.png')});
  await page.locator('#screen-menu').tap();
  assert.equal(await page.locator('#fruit').getAttribute('data-phase'),'paused');
  const time=await page.locator('#fruit-time').textContent();
  await page.clock.runFor(1500);assert.equal(await page.locator('#fruit-time').textContent(),time);
  await page.locator('#screen-settings-close').tap();
  await page.locator('.fruit-go').tap();await page.clock.runFor(30500);
  assert.equal(await page.locator('#fruit').getAttribute('data-phase'),'done');
  assert.equal(await page.locator('#fruit-best').textContent(),'8');
  await page.reload();await page.locator('#fruit canvas').waitFor();assert.equal(await page.locator('#fruit-best').textContent(),'8');
  console.log('手机触屏划切、三色果汁、暂停、结算和最高分通过');

  await page.goto(base+'#build');await page.locator('.harbor-board').waitFor();await viewport();
  await page.screenshot({path:path.join(out,'harbor-before.png')});
  await page.locator('.harbor-test').tap();await page.clock.runFor(3600);
  assert.equal(await page.locator('.harbor-status').textContent(),'路断在标记处');
  const bridgeButton=await box('[data-part="bridge"]'),start={x:bridgeButton.x+bridgeButton.width/2,y:bridgeButton.y+bridgeButton.height/2};
  const gap=await cell(3,2);
  await touch([start,{x:start.x,y:start.y-30},gap]);
  const connected=await readOwn();assert.ok(connected&&delivery(connected).arrived);
  await page.locator('.harbor-test').tap();await page.clock.runFor(1700);
  await page.screenshot({path:path.join(out,'harbor-delivery.png')});
  await page.clock.runFor(2000);
  assert.equal(await page.locator('#build').getAttribute('data-phase'),'delivered');
  await touch([await cell(4,2),await cell(4,1)]); // Grab the far end, keep the bridge's anchor.
  assert.equal(partAt(await readOwn(),3,1)>=0,true);
  await page.locator('[data-act="undo"]').tap();assert.deepEqual(await readOwn(),connected);
  await page.locator('[data-part="bend"]').tap();await page.locator('[data-act="turn"]').tap();
  await touch([await cell(2,0)]);
  assert.equal((await readOwn()).at(-1).r,1);
  await touch([await cell(2,0)]);await page.locator('[data-act="remove"]').tap();
  assert.deepEqual(await readOwn(),connected);
  await page.reload();await page.locator('.harbor-board').waitFor();
  assert.deepEqual(await readOwn(),connected);
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:({url})=>{window.sharedBlueprint=url;return Promise.resolve();}}));
  await page.locator('.harbor-share').tap();
  const hash=new URL(await page.evaluate(()=>window.sharedBlueprint)).hash;
  const friend=await browser.newPage(mobile);
  await friend.goto(base+hash);await friend.locator('.harbor-home').waitFor();
  await friend.locator('.harbor-test').tap();await friend.locator('#build[data-phase="delivered"]').waitFor();
  await friend.close();
  // Opening even an empty shared plan must not replace an existing local island.
  await page.goto(base+'#build?plan=1');await page.locator('.harbor-home').waitFor();
  await page.locator('[data-part="tree"]').tap();await touch([await cell(0,0)]);
  assert.deepEqual(await readOwn(),connected);
  await page.locator('.harbor-home').tap();await page.locator('.harbor-home').waitFor({state:'hidden'});
  assert.deepEqual(await readOwn(),connected);
  await page.locator('#screen-menu').tap();await page.locator('[data-act="clear"]').tap();
  assert.deepEqual(await readOwn(),[]);
  await page.locator('[data-act="undo"]').tap();assert.deepEqual(await readOwn(),connected);
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});
  });
  await page.locator('.harbor-share').tap();
  const fallback=page.getByLabel('复制港湾图纸链接');
  assert.equal(new URL(await fallback.inputValue()).hash,hash);
  await page.locator('.challenge-link button').tap();
  await page.setViewportSize({width:844,height:390});await page.clock.runFor(50);await viewport();
  await page.screenshot({path:path.join(out,'harbor-landscape.png')});
  const board=await box('.harbor-board'),tray=await box('.harbor-palette');
  assert.ok(board.width>400&&tray.x>board.x+board.width-5);
  console.log('触屏拖放、转向、拆除撤销、断路、送达、图纸分享及存档隔离通过');
  const desktop=await browser.newPage({viewport:{width:1280,height:820}});
  await desktop.goto(base+'#build');await desktop.locator('.harbor-board').waitFor();
  const db=await desktop.locator('.harbor-board').boundingBox(),pt=screenCell(projection(db.width,db.height),3,2);
  await desktop.mouse.click(db.x+pt.x,db.y+pt.y);assert.equal(delivery(await readOwn(desktop)).arrived,true);
  await desktop.goto(base+'#fruit');await desktop.locator('.fruit-go').click();await desktop.locator('#fruit-pause').click();
  assert.equal(await desktop.locator('#fruit').getAttribute('data-phase'),'paused');
  await desktop.close();assert.deepEqual(errors,[]);
  console.log('桌面鼠标、横竖布局通过');
}finally{await browser.close();}
