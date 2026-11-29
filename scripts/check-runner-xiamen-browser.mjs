import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from './playwright.mjs';
import {project} from './paths.mjs';
import {RUNNER_VERSION,replayRunner,runnerScene} from '../src/runner.mjs';
import {RUNNER_WORLDS} from '../web/runner-world.mjs';

const base=(process.env.ARENA_URL||'http://127.0.0.1:4866').replace(/\/$/,'');
const results=process.env.ARENA_RESULTS||path.join(project,'.runtime/runner-xiamen');
await fs.mkdir(results,{recursive:true});
const browser=await chromium.launch();
const errors=[];
async function record(page){
  // Read the actual export blob without triggering the browser's bulk-download prompt.
  return page.locator('#runner-export').evaluate(async button=>{
    let exported;const original=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){exported=fetch(this.href).then(response=>response.json());};
    try{button.click();}finally{HTMLAnchorElement.prototype.click=original;}
    return exported;
  });
}
async function expectTheme(page,world){
  await page.waitForFunction(name=>document.querySelector('#runner-zone')?.textContent===name,world.name);
  const hits=await page.locator('#runner-canvas').evaluate((canvas,color)=>{
    const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let count=0;
    for(let i=0;i<pixels.length;i+=16)if(rgb.every((n,b)=>pixels[i+b]===n))count++;
    return count;
  },world.lanes[1]);
  assert.ok(hits>100,world.id+' road colour must be visible in the actual canvas');
}
try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharedRun=data.url;}});
  });
  await p.clock.install();await p.clock.pauseAt(Date.now()+100);
  for(const id of ['huandao','boardwalk','shanhai']){
    const world=RUNNER_WORLDS.find(w=>w.id===id);
    await p.goto(base+'/#runner?route='+id);
    await p.waitForFunction(id=>document.querySelector('#runner-scenery')?.value===id,id);
    await p.locator('#runner-go').tap();await p.clock.runFor(3600);
    await expectTheme(p,world);
    const current=await record(p);assert.equal(current.format,'runner-'+RUNNER_VERSION);
    const state=replayRunner(current);assert.equal(state.scenery,id);assert.ok(state.z>0);
    await p.screenshot({path:path.join(results,id+'.png')});
    if(id==='huandao'){
      let live=state;
      // Use real left/right keyboard presses, including the first switch after 400 m.
      for(let i=0;i<130&&live.z<425&&live.phase!=='finished';i++){
        const nextRow=runnerScene(live,140).find(row=>row.z+14>live.z);
        if(nextRow&&nextRow.safe!==live.lane)await p.keyboard.press(nextRow.safe<live.lane?'ArrowLeft':'ArrowRight');
        await p.clock.runFor(250);
        const current=await p.evaluate(()=>({
          z:Number(document.querySelector('#runner-distance').textContent),
          lane:[...document.querySelectorAll('.runner-lane-dots i')].findIndex(dot=>dot.classList.contains('active')),
          finished:!!document.querySelector('.runner-results')
        }));
        live={...live,...current,phase:current.finished?'finished':'running'};
      }
      assert.ok(live.z>=425,'actual UI run reached '+live.z+' m');
      await expectTheme(p,RUNNER_WORLDS.find(w=>w.id==='boardwalk'));
      await p.screenshot({path:path.join(results,'huandao-to-boardwalk.png')});
      console.log('环岛路实际操控越过 '+Math.floor(live.z)+' 米，画面和地名切到黄厝海滨栈道');
    }
  }
  await p.goto(base+'/#runner?day=2026-11-29&v=4&meters=76&score=106');
  await p.locator('#runner-share').waitFor();
  await p.locator('#runner-share').tap();
  const link=await p.evaluate(()=>window.sharedRun);
  const shared=new URLSearchParams(new URL(link).hash.split('?')[1]);
  assert.equal(shared.get('v'),'4');assert.equal(shared.get('day'),'2026-11-29');
  await p.locator('#runner-go').tap();await p.clock.runFor(3250);
  const old=await record(p);
  assert.equal(old.format,'runner-4');assert.equal(old.options.seed,3183101112);
  assert.equal(old.options.scenery,'station');
  const fixture=path.join(project,'test/fixtures/runner-3-before-forks.json');
  const replay=JSON.parse(await fs.readFile(fixture,'utf8'));
  await p.locator('#upload').setInputFiles(fixture);
  await p.waitForFunction(()=>location.hash==='#runner');await p.clock.runFor(120);
  assert.deepEqual(await record(p),replay);
  assert.deepEqual(errors,[]);
  console.log('三条起跑路线、v4 邮路种子、重分享和历史录像校验通过');
}finally{await browser.close();}
