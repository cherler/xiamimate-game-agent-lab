import assert from 'node:assert/strict';
import {chromium} from './playwright.mjs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {project} from './paths.mjs';
const url=process.env.ARENA_URL||'http://127.0.0.1:4866/';
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1280,height:800}});
const errors=[],files=[];page.setDefaultTimeout(8000);
page.on('pageerror',error=>errors.push(error.message));
page.on('request',request=>files.push(new URL(request.url()).pathname.split('/').pop()));
const games={spirit:'#spirit-field',fruit:'#fruit canvas',build:'#build .harbor-board',bubble:'#bubble-root canvas',runner:'#runner canvas',cards:'#strategy button:visible',chess:'#strategy .ac-board',rescue:'#rescue canvas',ink:'#ink canvas',pong:'#board',dance:'#dance canvas',kart:'#kart canvas',snake:'#board'};
async function wait(game){
 await page.locator(games[game]).first().waitFor();
 await page.waitForFunction(()=>document.getElementById('game-load-status')?.hidden);
 assert.equal(await page.locator('.game-tab[aria-pressed=true]').getAttribute('data-game'),game);
}
try{
 await page.goto(url+'#bubble?level=60');await wait('bubble');
 const modules=()=>files.filter(f=>/^([a-z-]+-ui|arcade-game|peer-action|peer-race)-[A-Z0-9]+\.js$/.test(f));
 assert.ok(modules().some(f=>f.startsWith('bubble-ui-')));
 assert.equal(modules().length,1);assert.ok(!files.some(f=>f.endsWith('.mp3')||f.startsWith('runner-records-')));
 const bytes=await page.evaluate(()=>['navigation','resource'].flatMap(t=>performance.getEntriesByType(t)).reduce((total,r)=>total+r.decodedBodySize,0));
 console.log('泡泡冷启动',files.length,'个请求，未压缩',bytes,'字节，专属入口',modules());
 for(const game of ['pong','snake','cards','chess','fruit','build','spirit']){
  const fresh=await browser.newPage(),requests=[];fresh.on('request',r=>requests.push(r.url()));
  await fresh.goto(url+'#'+game);await fresh.locator(games[game]).first().waitFor();
  const entry={pong:'pong-arcade',snake:'snake-arcade',cards:'strategy-ui',chess:'chess-ui',fruit:'fruit-ui',build:'harbor-ui',spirit:'spirit-ui'};
  for(const [id,name] of Object.entries(entry))assert.equal(requests.some(r=>r.includes('/'+name+'-')),id===game,game+' → '+name);
  assert.ok(!requests.some(r=>/\/(peer-action|peer-race|peerjs)-/.test(r)));
  assert.ok(!requests.some(r=>/\/packs\/|hand-landmarker|hand-worker|vision_wasm|spirit-vision-/.test(r)));
  await fresh.close();
 }
 for(const game of ['runner','cards','chess','rescue','ink','pong','dance','kart','fruit','build','spirit','snake']){
  await page.locator('[data-game='+game+']').click();await wait(game);
 }
 const nav=game=>document.querySelector('[data-game='+game+']').click();
 await page.evaluate(()=>{for(const g of ['bubble','chess','runner','ink'])document.querySelector('[data-game='+g+']').click();});await wait('ink');
 await page.locator('#upload').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"game":"runner","format":"runner-5"}')});
 await page.locator('#game-load-status').filter({hasText:'无法读取此回放'}).waitFor();assert.equal(await page.locator('#ink').isVisible(),true);
 await page.evaluate(nav,'bubble');await wait('bubble');
 console.log('十三款游戏轮流启动，快速切换及错误回放检查通过');
 const retry=await browser.newPage();const fail='**/runner-ui-*.js';
 // A failed module import is cached within a document in some browsers.
 await retry.route(fail,route=>route.abort());await retry.goto(url+'#runner');
 await retry.locator('#game-load-status button').waitFor();await retry.unroute(fail);
 await retry.locator('#game-load-status button').click();await retry.locator('#runner canvas').first().waitFor({timeout:6000});
 await retry.close();
 const offline=await browser.newPage();await offline.goto(pathToFileURL(path.join(project,'dist/index.html')).href+'#bubble?level=60');
 await offline.locator('#bubble-root canvas').waitFor();
 for(const game of ['pong','fruit','build','spirit']){
  await offline.evaluate(nav,game);await offline.locator(games[game]).first().waitFor();
 }
 await offline.close();
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
