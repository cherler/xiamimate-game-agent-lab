import assert from 'node:assert/strict';
import {randomInt} from 'node:crypto';
import {chromium} from './playwright.mjs';

const url=process.env.ARENA_URL || 'http://127.0.0.1:4845/';
const code=String(randomInt(1_000_000)).padStart(6,'0');
const browser=await chromium.launch({headless:true});
const errors=[];
async function enter(context) {
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.goto(new URL('#cards',url).href);
  await page.locator('#play-settings').click();
  await page.locator('#card-friends').click();
  await page.locator('#room-code').fill(code);
  await page.locator('#room-join').click();
  await page.locator('#screen-settings-head').waitFor({state:'hidden'});
  return page;
}
try {
  const host=await enter(await browser.newContext());
  assert.equal(await host.locator('.waiting-room strong').innerText(),code);
  const peer=await enter(await browser.newContext());
  await host.locator('#card-keep').waitFor();
  await peer.locator('#card-keep').waitFor();
  await peer.reload();
  await peer.locator('#card-keep').waitFor();
  assert.equal(await peer.locator('.table-room-clock span').innerText(),'房间 '+code);
  await host.locator('#card-keep').click();
  await peer.locator('#card-keep').click();
  await Promise.all([host,peer].map(p=>p.locator('#card-end').waitFor()));
  await host.waitForFunction(()=>!!document.querySelector('#card-end')&&!document.querySelector('#card-keep'));
  const active=await host.locator('#card-end').isEnabled()?host:peer;
  const waiting=active===host?peer:host;
  await active.locator('#card-end:enabled').click();
  await waiting.locator('#card-end:enabled').waitFor();
  await waiting.locator('#card-end:enabled').click();
  await active.locator('#card-end:enabled').waitFor();
  let deployed=false;
  let mover=active,observer=waiting;
  for(let turn=0;turn<16&&!deployed;turn++){
    const units=mover.locator('.hand-card.playable').filter({has:mover.locator('.attack-stat')});
    if(await units.count()){
      const card=units.first();
      const name=await card.locator('.card-name').innerText();
      await card.click();
      if(await mover.locator('#card-play').count()){
        await mover.locator('#card-play').click();
        await observer.locator('.enemy-row .unit-card').filter({hasText:name}).first().waitFor();
        deployed=true;
      }
    }
    if(!deployed){
      await mover.locator('#card-end:enabled').click();
      await observer.locator('#card-end:enabled').waitFor();
      [mover,observer]=[observer,mover];
    }
  }
  assert.ok(deployed,'玩家出牌后对方可看到相同的场上单位');
  assert.deepEqual(errors,[]);
  console.log('两名独立浏览器玩家同号入局、刷新续座、双方换牌、轮流结束回合与打出单位并同步通过。');
} finally {
  await browser.close();
}
