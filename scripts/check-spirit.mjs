import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {project} from './paths.mjs';
import {sitePreview} from './site-preview.mjs';
import {chromium} from './playwright.mjs';

const output=path.join(project,'.runtime/spirit');await mkdir(output,{recursive:true});
const requests=[],errors=[];
const prefix='/arena/';const server=await sitePreview(prefix,r=>requests.push(r));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const url=origin+prefix+'#spirit',fixture=process.env.SPIRIT_CAMERA_FIXTURE;
const browser=await chromium.launch({args:fixture?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+path.resolve(fixture),'--enable-unsafe-swiftshader']:[]});
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);}
async function ready(p){await p.locator('#spirit-field').waitFor();await p.locator('#game-load-status').waitFor({state:'hidden'});}
async function fire(p,x=.5,y=.565,ms=630,touch){
  const b=await p.locator('#spirit-field').boundingBox(),pt={x:b.x+b.width*x,y:b.y+b.height*y};
  if(touch){await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});}
  else{await p.mouse.move(pt.x,pt.y);await p.mouse.down();}
  await p.waitForTimeout(ms);
  if(touch){await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  else await p.mouse.up();
}
// Find the moving creature by its visible body color, just before releasing the spell.
async function followSpirit(p,body){
  const canvas=p.locator('#spirit-field'),box=await canvas.boundingBox();
  await p.mouse.move(box.x+box.width*.18,box.y+box.height*.36);await p.mouse.down();
  await p.waitForTimeout(640);
  const pos=await canvas.evaluate((c,color)=>{
    const {width:w,height:h}=c,pixels=c.getContext('2d').getImageData(0,0,w,h).data;
    let count=0,xSum=0,ySum=0;
    for(let y=Math.floor(h*.35);y<h*.75;y+=2)for(let x=0;x<w;x+=2){
      const i=4*(y*w+x);
      if(!color.every((v,k)=>Math.abs(pixels[i+k]-v)<4))continue;
      count++;xSum+=x;ySum+=y;
    }
    if(count<4)throw Error('小灵在场地中不可见');
    return {x:xSum/count/w,y:ySum/count/h};
  },body);
  await p.mouse.move(box.x+pos.x*box.width,box.y+pos.y*box.height);await p.mouse.up();
  return pos;
}
async function connectLamps(p){
  const b=await p.locator('#spirit-field').boundingBox(),u=Math.min(b.width,b.height);
  const x=b.x+b.width*.5,y=b.y+b.height*.565;
  await p.mouse.move(x-.247*u,y+.057*u);await p.mouse.down();await p.waitForTimeout(620);
  await p.mouse.move(x+.247*u,y-.061*u,{steps:8});await p.mouse.up();
}
try{
  const p=await browser.newPage({viewport:{width:1200,height:840}});watch(p);await p.goto(url);await ready(p);
  assert.ok(!requests.some(u=>/\/packs\/|hand-landmarker|vision_wasm|hand-worker|spirit-vision-|spirit-camera-/.test(u)));
  await p.locator('.spirit-field').screenshot({path:path.join(output,'desktop.png'),type:'png'});
  await fire(p,.5,.565,12);await p.locator('#spirit-hint').filter({hasText:'蓄'}).waitFor();
  await fire(p,.18,.38);await p.locator('#spirit-hint').filter({hasText:'擦肩'}).waitFor();
  await p.waitForTimeout(800);await fire(p);await p.getByRole('button',{name:'前往藤巢'}).waitFor();
  assert.equal(await p.locator('#spirit-count').innerText(),'1/4');await p.locator('#spirit-next').click();
  await p.locator('[data-spell=gravity]').click();await fire(p);await p.locator('#spirit-hint').filter({hasText:'藤蔓缠住'}).waitFor();
  await p.locator('[data-spell=ember]').click();await fire(p);
  await p.locator('#spirit[data-covered=false][data-spell=gravity]').waitFor();
  await fire(p);await p.getByRole('button',{name:'前往浅滩'}).waitFor();
  assert.equal(await p.locator('#spirit-count').innerText(),'2/4');await p.reload();await ready(p);
  await p.locator('#spirit[data-encounter="3"]').waitFor();
  await p.locator('button[data-spell=gravity]').click();await followSpirit(p,[101,143,166]);
  await p.locator('#spirit-hint').filter({hasText:'先用凝霜'}).waitFor();
  await p.locator('button[data-spell=frost]').click();const fish=await followSpirit(p,[101,143,166]);
  await p.locator('#spirit[data-frozen=true][data-spell=gravity]').waitFor();await fire(p,fish.x,fish.y);
  await p.getByRole('button',{name:'前往灯礁'}).click();await p.locator('#spirit[data-sealed=true]').waitFor();
  await fire(p,.72,.53);await p.locator('#spirit-hint').filter({hasText:'从亮灯'}).waitFor();
  await connectLamps(p);await p.locator('#spirit[data-sealed=false][data-spell=frost]').waitFor();
  await p.locator('.spirit-field').screenshot({path:path.join(output,'beacons.png')});
  const moth=await followSpirit(p,[138,117,159]);await p.locator('#spirit[data-frozen=true]').waitFor();
  await fire(p,moth.x,moth.y);await p.getByRole('button',{name:'重访石湾'}).waitFor();
  assert.equal(await p.locator('#spirit-count').innerText(),'4/4');await p.reload();await ready(p);
  await p.locator('#spirit-log').click();
  for(const name of ['苔团','灯穗','汐翎','弦铃'])assert.match(await p.locator('#spirit-journal').innerText(),new RegExp(name));
  await p.getByRole('button',{name:'重访回潮浅滩'}).click();await p.locator('#spirit[data-encounter="3"]').waitFor();
  await p.locator('#spirit-log').click();await p.getByRole('button',{name:'重访潮痕石湾'}).click();
  await p.locator('#spirit-field').focus();await p.keyboard.down('Space');await p.waitForTimeout(620);await p.keyboard.up('Space');
  await p.locator('#spirit-result').waitFor();await p.close();

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  watch(mobile);await mobile.goto(url);await ready(mobile);
  const box=await mobile.locator('#spirit-field').boundingBox();assert.ok(box.height>670&&box.width>350,'场地铺满手机');
  const cdp=await mobile.context().newCDPSession(mobile);
  const point={x:box.x+box.width*.5,y:box.y+box.height*.565};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x-80,y:point.y+45}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});await mobile.waitForTimeout(640);
  await mobile.locator('.spirit-field').screenshot({path:path.join(output,'mobile-gravity.png')});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mobile.locator('#spirit-result').waitFor();
  await mobile.screenshot({path:path.join(output,'mobile-stamp.png')});await mobile.close();

  const denied=await browser.newPage();watch(denied);
  await denied.addInitScript(()=>{
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('denied','NotAllowedError');}});
  });await denied.goto(url);await ready(denied);await denied.locator('#spirit-camera').click();
  await denied.locator('#spirit-camera-status').filter({hasText:'未获准'}).waitFor();await fire(denied);await denied.locator('#spirit-result').waitFor();await denied.close();
  const offline=await browser.newPage();watch(offline);await offline.goto(pathToFileURL(path.join(project,'dist/index.html')).href+'#spirit');await ready(offline);
  await fire(offline);await offline.locator('#spirit-result').waitFor();await offline.close();
  if(fixture){
    const context=await browser.newContext({permissions:['camera'],viewport:{width:920,height:800}});
    const camera=await context.newPage();watch(camera);
    camera.on('console',m=>{if(m.type()==='error')console.error('camera:',m.text().slice(0,250));});
    await camera.goto(url);await ready(camera);await camera.locator('#spirit-camera').click();
    try{
      await camera.locator('#spirit[data-camera=live][data-hand=true]').waitFor({timeout:35000});
    }catch(e){console.error('camera status',await camera.locator('#spirit-camera-status').textContent(),requests.filter(r=>/vision|worker|landmarker/.test(r)));throw e;}
    assert.ok(requests.some(r=>r.includes('/packs/')));
    await camera.evaluate(()=>{window.testTrack=document.querySelector('#spirit-video').srcObject.getVideoTracks()[0];});
    await camera.locator('[data-game=bubble]').click();await camera.locator('#bubble-root canvas').first().waitFor();
    assert.equal(await camera.evaluate(()=>window.testTrack.readyState),'ended');await context.close();
    console.log('录像帧经真实摄像头接口、模型与镜像坐标识别到手，离场后摄像头已释放');
  }
  assert.deepEqual(errors,[]);console.log('桌面、触屏拖动、键盘、空放、破藤、凝霜、连灯、旧进度续关与四灵图鉴、拒绝摄像头、离线版通过');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
