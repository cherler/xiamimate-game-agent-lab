import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from './playwright.mjs';
import {createKart,sealKart} from '../src/kart.mjs';
import {createRhythm,sealRhythm} from '../src/rhythm.mjs';
import {createRunner,sealRunner} from '../src/runner.mjs';
import {beginRescue,sealRescue} from '../src/rescue.mjs';
import {beginStrategy,sealStrategy} from '../src/strategy.mjs';

const url=process.env.ARENA_URL||'http://127.0.0.1:4866/';
const config={seed:901,track:'harbor',song:'bay',difficulty:'practice',scenery:'station'};
const samples={
 kart:sealKart(config,[],createKart(config)),
 dance:sealRhythm(config,[],createRhythm(config)),
 runner:sealRunner(config,[],createRunner(config)),
 chess:sealStrategy(beginStrategy('chess',901)),
 rescue:sealRescue(beginRescue({seed:901,level:1}))
};
const prefixes={kart:'kart',dance:'rhythm',runner:'runner',chess:'ac',rescue:'rs'};
const browser=await chromium.launch();
try{
 for(const [game,sample] of Object.entries(samples)){
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1300,height:840}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const prefix=prefixes[game],button=id=>page.locator('#'+prefix+'-'+id);
  async function exportRecord(){
   const download=page.waitForEvent('download');
   await button('export').dispatchEvent('click');
   return JSON.parse(await fs.readFile(await(await download).path()));
  }
  await page.goto(url+'#'+game);
  await button('export').waitFor({state:'attached'});
  if(game==='kart'||game==='runner'){
   await button('go').click();
   await page.waitForFunction(id=>!document.getElementById(id)?.disabled,prefix+'-export');
   await button('pause').dispatchEvent('click');
  }
  if(game==='dance'){
   await page.locator('[data-song-lesson=street]').first().click();
   await button('go').click();
   await page.waitForFunction(()=>document.getElementById('rhythm-pause')?.textContent==='暂停'&&!document.getElementById('rhythm-export').disabled);
   await button('pause').dispatchEvent('click');
  }
  if(game==='chess')await page.locator('[data-buy]:enabled').first().click();
  const original=await exportRecord();
  await page.locator('#upload').setInputFiles({name:game+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
  await page.waitForFunction(()=>location.hash==='#'+document.querySelector('[data-game][aria-pressed=true]')?.dataset.game&&!document.getElementById('game-load-status')?.textContent);
  await assertRecord(sample.end.hash);
  await page.locator('[data-game='+game+']').first().dispatchEvent('click');
  await assertRecord(original.end.hash);
  assert.deepEqual(await exportRecord(),original,game+'的原始对局应完整恢复');
  assert.deepEqual(errors,[]);
  console.log(game+' 回放退出后恢复原对局');
  await page.close();

  async function assertRecord(hash){
   for(let i=0;i<10;i++)if((await exportRecord()).end.hash===hash)return;
   assert.fail(game+' 未载入预期对局');
  }
 }
}finally{await browser.close();}
