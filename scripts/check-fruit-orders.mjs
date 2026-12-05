import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from './playwright.mjs';
import {newRound,advance,beginSlice,cut,finishSlice} from '../src/fruit.mjs';
import {storageKey} from '../web/storage.mjs';

const base=process.env.ARENA_URL||'http://127.0.0.1:4841/';
const out='.runtime/outer-harbor',random=.372;
const browser=await chromium.launch();
try{
  await mkdir(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(value=>{Math.random=()=>value;},random);
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-01T00:00:02Z'));await page.goto(base+'#fruit');
  await page.locator('[data-mode="orders"]').tap();
  await page.locator('.fruit-go').tap();
  const ticket=page.locator('.fruit-ticket'),score=page.locator('#fruit-score');
  const client=await page.context().newCDPSession(page);
  const box=await page.locator('.fruit-field>canvas').boundingBox(),scale=Math.min(box.width/400,box.height/500);
  const at=p=>({x:box.x+(box.width-400*scale)/2+p.x*scale,y:box.y+(box.height-500*scale)/2+p.y*scale,id:1});
  const r=newRound(Math.floor(0xffffffff*random),'orders');advance(r,.001);
  async function advanceGame(ms){
    for(let n=ms;n>0;n-=16)advance(r,Math.min(n,16)/1000);
    await page.clock.runFor(ms);
  }
  async function nextCrate(){
    const delay=Math.max(0,r.nextWave-r.elapsed);
    await advanceGame(Math.ceil((delay+1.04)*1000));
  }
  async function swipe(points){
    const stroke=beginSlice();
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[at(points[0])]});
    for(let i=1;i<points.length;i++){
      await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[at(points[i])]});
      cut(r,stroke,points[i-1],points[i]);
    }
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});finishSlice(r,stroke);
    assert.equal(Number(await score.innerText()),r.score);
  }
  async function pickSequence(){
    for(const kind of [...r.order.kinds]){
      const f=r.fruit.find(f=>f.kind===kind);
      await swipe([{x:f.x-8,y:f.y},{x:f.x+8,y:f.y}]);
    }
  }
  async function across(fruit){
    const row=[...fruit].sort((a,b)=>a.x-b.x);
    await swipe([{x:row[0].x-8,y:row[0].y},...row,{x:row.at(-1).x+8,y:row.at(-1).y}]);
  }
  await advanceGame(1050);await pickSequence();
  assert.match(await ticket.innerText(),/一刀双拼/);
  await nextCrate();await across(r.fruit);assert.equal(r.served,1);
  await nextCrate();
  const wanted=r.fruit.filter(f=>r.order.kinds.includes(f.kind));
  await across(wanted);assert.equal(r.served,2);
  await nextCrate();assert.equal(await ticket.locator('canvas').count(),3);
  await page.screenshot({path:out+'/fruit-ticket.png'});await pickSequence();assert.equal(r.served,3);
  await nextCrate();assert.match(await ticket.innerText(),/丰收连切/);
  await page.screenshot({path:out+'/fruit-harvest.png'});await across(r.fruit);
  const best=r.score;await advanceGame(30100-r.elapsed*1000);
  assert.equal(await page.locator('#fruit').getAttribute('data-phase'),'done');
  assert.match(await page.locator('.fruit-prompt').innerText(),/交付 3 单/);
  assert.equal(Number(await page.locator('#fruit-best').innerText()),best);
  await page.reload();await page.locator('[data-mode="orders"][aria-pressed="true"]').waitFor();
  assert.equal(Number(await page.locator('#fruit-best').innerText()),best);
  await page.locator('[data-mode="classic"]').tap();
  assert.equal(await page.locator('#fruit-best').innerText(),'0');
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),storageKey('fruit-orders-best')),String(best));
  assert.deepEqual(errors,[]);console.log('触屏完成顺序单与双拼单，排除混切，触发丰收连切，结算并保留独立纪录。',best);
}finally{await browser.close();}
