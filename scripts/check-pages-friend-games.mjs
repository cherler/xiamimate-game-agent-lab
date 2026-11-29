import assert from 'node:assert/strict';
import {randomInt} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {chromium} from './playwright.mjs';

let base=process.env.ARENA_URL||'https://cherler.github.io/xiamimate-game-agent-lab/';
let server;
if(base==='local'){
 server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname!=='/' && !/^\/assets\/music\/[A-Za-z0-9.-]+\.mp3$/.test(pathname)){res.writeHead(404).end();return;}
  const file=pathname==='/'?'index.html':pathname.slice(1);
  try{res.setHeader('Content-Type',pathname==='/'?'text/html; charset=utf-8':'audio/mpeg');
   res.end(await readFile(new URL('../site/'+file,import.meta.url)));
  }catch{res.writeHead(404).end();}
 });
 await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
 base='http://127.0.0.1:'+server.address().port+'/';
}
const games=process.argv.slice(2);
const checks=games.length?games:['cards','chess','snake','pong','ink','kart','dance','runner'];
const errors=[],reports=[];
const portrait=process.env.ARENA_PHONE_PORTRAIT==='1';
const browsers=await Promise.all([chromium.launch(),chromium.launch()]);
const roomId=()=>String(randomInt(1_000_000)).padStart(6,'0');

async function visit(browser,game){
 const phone=browser===browsers[1]&&['pong','ink'].includes(game);
 const viewport=phone?(portrait?{width:390,height:844}:{width:844,height:390}):{width:1366,height:850};
 const context=await browser.newContext({viewport,isMobile:phone,hasTouch:phone});
 const page=await context.newPage();
 page.setDefaultTimeout(24000);
 page.on('pageerror',err=>errors.push(err.message));
 await page.goto(new URL('#'+game,base).href,{waitUntil:'domcontentloaded'});
 assert.ok(await page.evaluate(()=>globalThis.ARENA_STATIC),'应在静态发布页验收');
 return page;
}
async function friendMatch(page,game,code) {
 await page.locator('[data-friend-open]:visible').first().click();
 await page.locator('#friend-room-code').fill(code);
 await page.locator('#friend-enter').click();
 await page.locator('#friend-dialog').waitFor({state:'hidden',timeout:35000});
}
async function cards(host,guest,code){
 await friendMatch(host,'cards',code);
 await host.locator('.waiting-room strong').waitFor();
 assert.equal(await host.locator('.waiting-room strong').innerText(),code);
 await friendMatch(guest,'cards',code);
 await Promise.all([host,guest].map(p=>p.locator('#card-keep').waitFor()));
 await guest.reload();await guest.locator('#card-keep').waitFor();
 await host.reload();await host.locator('#card-keep:enabled').waitFor();
 await guest.locator('#card-keep:enabled').waitFor();
 await Promise.all([host,guest].map(p=>p.locator('#card-keep').click()));
 await Promise.all([host,guest].map(p=>p.locator('#card-end').waitFor()));
 let mover=await host.locator('#card-end').isEnabled()?host:guest;
 let viewer=mover===host?guest:host;
 await mover.locator('#card-end:enabled').click();
 await viewer.locator('#card-end:enabled').waitFor();
 [mover,viewer]=[viewer,mover];
 for(let turn=0;turn<16;turn++){
  const cards=mover.locator('.hand-card.playable').filter({has:mover.locator('.attack-stat')});
  if(await cards.count()){
   const card=cards.first(),name=await card.locator('.card-name').innerText();
   await card.click();
   if(await mover.locator('#card-play').count()){
    await mover.locator('#card-play').click();
    await viewer.locator('.enemy-row .unit-card').filter({hasText:name}).first().waitFor();
    return {exchange:true,unit:name,guestReload:true,hostReload:true};
   }
  }
  await mover.locator('#card-end:enabled').click();
  await viewer.locator('#card-end:enabled').waitFor();
  [mover,viewer]=[viewer,mover];
 }
 assert.fail('没有验证到双方同步出牌');
}
async function chess(host,guest,code){
 await friendMatch(host,'chess',code);await friendMatch(guest,'chess',code);
 for(const p of [host,guest]){
  await p.locator('.ac-top').getByText('好友房 '+code,{exact:false}).waitFor({state:'attached'});
  await p.locator('[data-buy]:enabled').first().click();
  await p.locator('.ac-bench [data-uid]').first().waitFor();
  if(await p.locator('#ac-shop-close').isVisible())await p.locator('#ac-shop-close').click();
  await p.locator('[data-cell="35"]').click();
  await p.locator('.ac-board .home-piece').first().waitFor();
 }
 await guest.reload();
 await guest.locator('.ac-top').getByText('好友房 '+code,{exact:false}).waitFor({state:'attached'});
 assert.equal(await guest.locator('.ac-board .home-piece').count(),1);
 for(const p of [host,guest]){
  if(await p.locator('#ac-shop-close').isVisible())await p.locator('#ac-shop-close').click();
  await p.locator('#ac-ready:enabled').click();
 }
 await Promise.all([host,guest].map(p=>p.waitForSelector('#ac-phase[data-phase="battle"]')));
 return {deployedBoth:true,guestRestore:true,sharedBattle:true};
}
const phase=(p,selector,value)=>p.locator(selector+'="'+value+'"]').waitFor({timeout:18000});
async function action(host,guest,code,game) {
 await friendMatch(host,game,code);await friendMatch(guest,game,code);
 const board='#friend-action-canvas',root=board+'[data-phase';
 assert.equal(await host.locator(board).getAttribute('data-actor'),'0');
 assert.equal(await guest.locator(board).getAttribute('data-actor'),'1');
 for(const p of [host,guest])await p.locator('#friend-action-ready:enabled').click();
 await Promise.all([host,guest].map(p=>phase(p,root,'playing')));
 const read=p=>p.locator(board).evaluate(c=>JSON.parse(c.dataset.state));
 if(game==='snake'){
  await guest.keyboard.press('ArrowUp');
  await host.waitForFunction(()=>JSON.parse(document.querySelector('#friend-action-canvas').dataset.state).dirs[1]==='up');
 }else if(game==='pong'){
  const ctrl=await guest.locator('[data-friend-direction="right"]').boundingBox();
  const touch=await guest.context().newCDPSession(guest);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ctrl.x+ctrl.width/2,y:ctrl.y+ctrl.height/2}]});
  await host.waitForFunction(()=>JSON.parse(document.querySelector('#friend-action-canvas').dataset.state).paddles[1]<220);
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{
  const start=(await read(host)).players[4];
  const ctrl=await guest.locator('#friend-move').boundingBox();
  const touch=await guest.context().newCDPSession(guest);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ctrl.x+ctrl.width/2,y:ctrl.y+ctrl.height*.85}]});
  const field=await guest.locator(board).boundingBox(), rotated=field.height>field.width*1.15;
  await host.waitForFunction(({start,rotated})=>{
   const p=JSON.parse(document.querySelector('#friend-action-canvas').dataset.state).players[4];
   return rotated?p.x<start.x-20:p.y>start.y+20;
  },{start,rotated});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 if(['ink','pong'].includes(game)){
  await mkdir('.runtime/peer-rooms',{recursive:true});
  const controls=game==='ink'?['#friend-move','#friend-aim','#friend-dive']:['[data-friend-direction="right"]','[data-friend-skill="power"]'];
  for(const selector of controls){
   const rect=await guest.locator(selector).boundingBox(),vp=guest.viewportSize();
   assert.ok(rect&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=vp.width+1&&rect.y+rect.height<=vp.height+1,selector);
  }
  await guest.screenshot({path:'.runtime/peer-rooms/mobile-'+game+(portrait?'-portrait':'')+'.png'});
 }
 await guest.locator('#friend-action-pause').click();
 await Promise.all([host,guest].map(p=>phase(p,root,'paused')));
 const ticks=await Promise.all([host,guest].map(p=>p.locator(board).getAttribute('data-tick')));
 assert.ok(Math.abs(Number(ticks[0])-Number(ticks[1]))<3);
 if(game==='ink'){
  await guest.reload();
  await friendMatch(guest,game,code);
  assert.equal(await guest.locator(board).getAttribute('data-actor'),'1');
  assert.equal(await guest.locator(board).getAttribute('data-tick'),await host.locator(board).getAttribute('data-tick'));
 }
 return {guestInputOnHost:true,pausedAt:ticks[0],...game==='ink'?{guestRestore:true}:{}};
}
async function race(host,guest,code,game){
 await friendMatch(host,game,code);await friendMatch(guest,game,code);
 const section='#'+game,prefix=game==='dance'?'rhythm':game;
 const root=section+'[data-peer-race';
 const seats=await Promise.all([host,guest].map(p=>p.locator(section).getAttribute('data-peer-actor')));
 assert.deepEqual(seats,['0','1']);
 const seeds=await Promise.all([host,guest].map(p=>p.locator(section).getAttribute('data-peer-seed')));
 assert.ok(seeds[0]&&seeds[0]===seeds[1]);
 for(const p of [host,guest])await p.locator('#'+prefix+'-go:enabled').click();
 await Promise.all([host,guest].map(p=>phase(p,root,'playing')));
 if(game==='kart')await guest.keyboard.down('ArrowUp');
 if(game==='dance'){
  // Tap actual keys across the first bars and observe the opposite player's score.
  for(let i=0;i<100;i++){
   if(Number(await host.locator(section).getAttribute('data-peer-score'))>0)break;
   await guest.keyboard.press(['KeyD','KeyF','KeyJ','KeyK'][i%4]);
   await new Promise(resolve=>setTimeout(resolve,90));
  }
  assert.ok(Number(await host.locator(section).getAttribute('data-peer-score'))>0);
 }else{
  await host.waitForFunction(sel=>Number(document.querySelector(sel)?.dataset.peerDistance)>4,section,{timeout:20000});
 }
 if(game==='kart')await guest.keyboard.up('ArrowUp');
 await host.keyboard.press('Escape');
 await Promise.all([host,guest].map(p=>phase(p,root,'paused')));
 if(game==='kart'){
  for(const p of [host,guest]){
   const cars=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('gameplay-v1:peer-race-kart'))?.gameSnapshot?.state?.cars.length);
   assert.equal(cars,1,'好友车辆只参与显示');
  }
 }
 return {sharedSeed:seeds[0],guestProgressOnHost:true,mutualPause:true};
}
try{
 for(const game of checks){
  const [host,guest]=await Promise.all(browsers.map(b=>visit(b,game)));
  try{
   const verify={cards,chess,snake:action,pong:action,ink:action,kart:race,dance:race,runner:race}[game];
   assert.ok(verify,'缺少 '+game+' 的验证逻辑');
   const result=await verify(host,guest,roomId(),game);
   reports.push({game,...result});
   console.log(JSON.stringify(reports.at(-1)));
  }finally{await Promise.all([host,guest].map(p=>p.context().close()));}
 }
 assert.deepEqual(errors,[]);
}finally{await Promise.all(browsers.map(b=>b.close()));server?.close();}
