import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {chromium} from './playwright.mjs';import {storageKey} from '../web/storage.mjs';import {build} from 'esbuild';import {beginInk,advanceInk,sealInk,replayInk} from '../src/ink.mjs';
const base=process.env.ARENA_URL||'http://127.0.0.1:4841',out='.runtime/ink-turf';await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({headless:true}),errors=[],checks=[],layouts=[];
async function make(w,h){const p=await browser.newPage({viewport:{width:w,height:h},isMobile:w<1000,hasTouch:w<1000});p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);await p.clock.install();await p.clock.pauseAt(Date.now()+1000);await p.addInitScript(key=>{const pending=sessionStorage.getItem('ink-test-pending');if(pending){localStorage.setItem(key,pending);sessionStorage.removeItem('ink-test-pending');}},storageKey('glimmer-ink-save'));await p.goto(base+'/#ink');await p.locator('#ink-board').waitFor();return p;}
const data=p=>p.locator('#ink-board').evaluate(c=>({...c.dataset,player:JSON.parse(c.dataset.player)}));const mark=text=>{checks.push(text);console.log(text);};
async function fixture(p,r){await p.evaluate(r=>sessionStorage.setItem('ink-test-pending',JSON.stringify(r)),r);await p.reload();await p.locator('#ink-board').waitFor();}
async function touch(client,type,points){await client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,x,y])=>({id,x,y,radiusX:3,radiusY:3,force:1}))});}
try{
 const p=await make(1366,900);const core=await build({entryPoints:['src/ink.mjs'],bundle:true,write:false,format:'iife',globalName:'InkCheck'});await p.addScriptTag({content:core.outputFiles[0].text});for(const map of ['dock','yard'])for(const seed of [1,17,307]){const m=beginInk({map,seed});for(let i=0;i<5400;i++)advanceInk(m,{x:i%240<90?1:0,y:i%360<60?.4:0,angle:(i%360)/57,fire:i%150<90,dive:i%150>110});const r=sealInk(m);const tick=await p.evaluate(r=>InkCheck.replayInk(r).tick,r);assert.equal(tick,5400);}mark('六段完整三分钟对局在浏览器与本地运行时之间回放校验一致');
 const lobbyMap = p.locator('#ink-lobby-map');
 for (const [map,name] of [['locks','双闸水道'],['atrium','风车中庭'],['dock','彩潮码头']]) {
   await lobbyMap.selectOption(map);
   assert.equal((await data(p)).map,map);
   assert.equal(await lobbyMap.locator('option:checked').innerText(),name);
 }
 mark('开局可直接选择新场地双闸水道和风车中庭');
 await p.evaluate(() => {
   window.inkAudioChecks = [];
   window.addEventListener('glimmer-ink-flow', e => window.inkAudioChecks.push(e.detail));
 });
 await p.locator('#ink-go').click();
 const before = await data(p);
 await p.keyboard.down('KeyS');
 await p.clock.runFor(400);
 let d = await data(p);
 assert.equal(d.spraying, 'true');
 assert.equal(d.shots, '0');
 assert.ok(d.player.y > before.player.y+30);
 assert.ok(Math.abs(d.player.angle-Math.PI/2)<.01);
 await p.keyboard.up('KeyS');
 const board = await p.locator('#ink-board').boundingBox();
 await p.mouse.move(board.x+board.width*.75,board.y+board.height*.45);
 await p.clock.runFor(450);
 d=await data(p);
 assert.ok(Math.abs(d.player.angle)<.5);
 assert.ok(d.player.ink<before.player.ink);
 await p.keyboard.down('ShiftLeft');
 await p.clock.runFor(700);
 assert.equal((await data(p)).spraying,'false');
 assert.ok((await data(p)).player.swimming);
 assert.deepEqual(await p.evaluate(()=>window.inkAudioChecks.slice(-2)),['wide','off']);
 assert.ok((await data(p)).player.ink>d.player.ink);
 await p.keyboard.up('ShiftLeft');
 await p.clock.runFor(1100);
 await p.screenshot({path:out+'/desktop.png'});
 await p.locator('#ink-pause').click();
 const stopped=(await data(p)).tick;
 await p.clock.runFor(500);
 assert.equal((await data(p)).tick,stopped);
 mark('默认持续喷墨；只按方向可转身涂地，移动鼠标可单独瞄准；潜行停喷补墨');
 await p.locator('#play-settings').click();
 await p.locator('#ink-spray-mode').selectOption('manual');
 await p.locator('#screen-settings-close').click();
 await p.locator('#ink-go').click();
 await p.clock.runFor(300);
 assert.equal((await data(p)).spraying,'false');
 await p.mouse.move(board.x+board.width*.68,board.y+board.height*.47);
 await p.mouse.down(); await p.clock.runFor(250);
 assert.equal((await data(p)).spraying,'true');
 await p.mouse.up(); await p.clock.runFor(200);
 assert.equal((await data(p)).spraying,'false');
 mark('设置可切换为按住喷射，抬手立即停喷');
 await p.locator('#play-settings').click();assert.equal((await data(p)).phase,'paused');await p.locator('#ink-map').selectOption('yard');await p.locator('#ink-new').click();assert.equal((await data(p)).map,'yard');assert.equal((await data(p)).tick,'0');await p.locator('#ink-go').click();await p.clock.runFor(1800);await p.locator('#ink-pause').click();const saved=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),storageKey('glimmer-ink-save'));assert.equal(replayInk(saved).tick,Number((await data(p)).tick));await p.reload();await p.locator('#ink-board').waitFor();assert.equal((await data(p)).tick,String(saved.ticks));assert.equal((await data(p)).phase,'paused');mark('设置切换地图；刷新保留当前战斗且暂停恢复');
 const bad=out+'/invalid.json';await fs.writeFile(bad,JSON.stringify({format:'unknown'}));await p.locator('#upload').setInputFiles(bad);assert.ok(await p.locator('#ink-board').isVisible());assert.equal((await data(p)).tick,String(saved.ticks));assert.match(await p.locator('#ink-overlay').innerText(),/当前对局已保留/);await fs.writeFile(bad,JSON.stringify({...saved,end:'invalid'}));await p.locator('#upload').setInputFiles(bad);assert.ok(await p.locator('#ink-go').isVisible());assert.equal((await data(p)).tick,String(saved.ticks));mark('错误或篡改的回放不会隐藏游戏或丢失当前进度');
 for(const game of ['snake','pong','cards','chess','rescue','kart','dance','runner','ink']){await p.locator('.switcher [data-game="'+game+'"]').click();await p.clock.runFor(70);assert.equal(await p.locator('.switcher [aria-pressed=true]').getAttribute('data-game'),game);if(game!=='ink')assert.ok(await p.locator('#ink').isHidden());}assert.equal((await data(p)).tick,String(saved.ticks));mark('九款游戏可切换，喷射离开后不继续运行');
 const recordFile=out+'/replay.json';await fs.writeFile(recordFile,JSON.stringify(saved));await p.locator('#upload').setInputFiles(recordFile);await p.locator('#ink-go').click();await p.clock.runFor(2500);assert.equal((await data(p)).phase,'finished');assert.match(await p.locator('#ink-overlay').innerText(),/回放结束/);mark('导出记录可重播到结束，回放禁止玩家输入');
 const final=beginInk({seed:45});for(let i=0;i<5370;i++)advanceInk(final,{});await fixture(p,sealInk(final));await p.locator('#ink-go').click();await p.clock.runFor(1300);assert.equal((await data(p)).tick,'5400');assert.equal((await data(p)).phase,'finished');assert.ok(await p.locator('#ink-again').isVisible());await p.screenshot({path:out+'/result.png'});await p.clock.runFor(1000);assert.equal((await data(p)).tick,'5400');mark('三分钟结束展示双方占比与胜负，战场停止结算');
 const phone=await make(390,844);const client=await phone.context().newCDPSession(phone);
 for(const [w,h]of [[390,844],[844,390],[320,568],[667,375]]){await phone.setViewportSize({width:w,height:h});await fixture(phone,sealInk(beginInk()));await phone.locator('#ink-go').tap();const initial=await data(phone),rect=await phone.locator('#ink-board').boundingBox(),scroll=await phone.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}));assert.ok(scroll.w<=w+1&&scroll.h<=h+1,JSON.stringify({w,h,scroll}));assert.ok(rect.width>w*.93&&rect.height>h*.65,JSON.stringify(rect));const m=await phone.locator('#ink-move').boundingBox(),a=await phone.locator('#ink-aim').boundingBox(),v=await phone.locator('#ink-dive').boundingBox();for(const r of [m,a,v])assert.ok(r.width>=44&&r.height>=44&&r.x>=0&&r.y>=0&&r.x+r.width<=w+1&&r.y+r.height<=h+1);const gauge=await phone.locator('.ink-pocket').boundingBox();for(const r of [m,a,v])assert.ok(gauge.x+gauge.width<=r.x||r.x+r.width<=gauge.x||gauge.y+gauge.height<=r.y||r.y+r.height<=gauge.y,'资源条不能被操作按钮遮挡');const cx=m.x+m.width/2,cy=m.y+m.height/2,ax=a.x+a.width/2,ay=a.y+a.height/2;
  const turn=initial.turn==='true',dx=turn?0:28,dy=turn?-28:0;await touch(client,'touchStart',[[1,cx,cy],[2,ax,ay]]);await touch(client,'touchMove',[[1,cx+dx,cy+dy],[2,ax+dx,ay+dy]]);await phone.clock.runFor(700);d=await data(phone);assert.ok(d.player.x>initial.player.x+45,JSON.stringify({w,h,initial,d}));assert.ok(d.player.ink<initial.player.ink);await touch(client,'touchEnd',[]);await phone.clock.runFor(100);const released=await data(phone);await phone.clock.runFor(300);assert.equal((await data(phone)).player.x,released.player.x);await touch(client,'touchStart',[[3,v.x+v.width/2,v.y+v.height/2]]);await phone.clock.runFor(900);assert.ok((await data(phone)).player.swimming);assert.ok((await data(phone)).player.ink>d.player.ink);await touch(client,'touchCancel',[]);await phone.clock.runFor(100);assert.ok(!(await data(phone)).player.swimming);await phone.screenshot({path:out+'/phone-'+w+'-'+h+'.png'});layouts.push({w,h,board:rect});}
 mark('四种手机尺寸：双摇杆同时移动与瞄准，抬手停止移动，潜行与触控取消正常');
 await phone.setViewportSize({width:844,height:390});
 await fixture(phone,sealInk(beginInk()));
 const field=await phone.locator('#ink-board').boundingBox();
 const thumb=[field.x+field.width*.30,field.y+field.height*.72];
 const target=[field.x+field.width*.72,field.y+field.height*.16];
 await phone.locator('#ink-go').tap();
 const initial=await data(phone);
 await touch(client,'touchStart',[[1,...thumb],[2,...target]]);
 assert.equal(await phone.locator('#ink-move').getAttribute('data-held'),'true');
 await touch(client,'touchMove',[[1,thumb[0]+25,thumb[1]],[2,...target]]);
 await phone.clock.runFor(64);
 const simultaneous=await data(phone);
 assert.ok(simultaneous.player.x>initial.player.x+5);
 assert.ok(simultaneous.player.angle<-.1 && simultaneous.player.angle>-.9);
 assert.equal(simultaneous.spraying,'true');
 await touch(client,'touchCancel',[]);
 await phone.clock.runFor(70);
 assert.equal((await data(phone)).player.x,simultaneous.player.x);
 assert.equal(await phone.locator('#ink-move').evaluate(el=>el.style.transform),'');
 await phone.locator('#screen-menu').tap();
 await phone.locator('#ink-spray-mode').selectOption('manual');
 await phone.locator('#screen-settings-close').tap();
 await phone.locator('#ink-go').tap();
 await touch(client,'touchStart',[[3,...target]]);
 await touch(client,'touchEnd',[]);
 await phone.clock.runFor(64);
 assert.equal((await data(phone)).spraying,'true');
 await phone.clock.runFor(64);
 assert.equal((await data(phone)).spraying,'false');
 mark('空白战场左下拖动与直接点瞄可同时使用，取消复位；短于逻辑帧的手动点射会发射一次。');

 await phone.setViewportSize({width:390,height:844});await fixture(phone,sealInk(beginInk()));await phone.evaluate(()=>Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true}));await phone.locator('#screen-fullscreen').tap();assert.ok(await phone.locator('body').evaluate(b=>b.classList.contains('screen-rotated')));await phone.locator('#ink-go').tap();const a0=await data(phone),m=await phone.locator('#ink-move').boundingBox(),cx=m.x+m.width/2,cy=m.y+m.height/2;await touch(client,'touchStart',[[1,cx,cy]]);await touch(client,'touchMove',[[1,cx,cy+28]]);await phone.clock.runFor(700);await touch(client,'touchEnd',[]);assert.ok((await data(phone)).player.x>a0.player.x+40);await phone.screenshot({path:out+'/web-landscape.png'});await phone.locator('#screen-menu').tap();assert.equal((await data(phone)).phase,'paused');mark('不支持原生横屏时，网页旋转后的触控方向与设置暂停正常');
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/browser-report.json',JSON.stringify({checks,layouts,errors},null,2));
}finally{await browser.close();}
