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
      if(pixels[i+3]<240||!color.every((v,k)=>Math.abs(pixels[i+k]-v)<4))continue;
      count++;xSum+=x;ySum+=y;
    }
    if(count<4)throw Error('小灵在场地中不可见');
    return {x:xSum/count/w,y:ySum/count/h};
  },body);
  await p.mouse.move(box.x+pos.x*box.width,box.y+pos.y*box.height);await p.mouse.up();
  return pos;
}
async function connectLamps(p,start=[-.247,.057],finish=[.247,-.061]){
  const b=await p.locator('#spirit-field').boundingBox(),u=Math.min(b.width,b.height);
  const x=b.x+b.width*.5,y=b.y+b.height*.565;
  await p.mouse.move(x+start[0]*u,y+start[1]*u);await p.mouse.down();await p.waitForTimeout(620);
  await p.mouse.move(x+finish[0]*u,y+finish[1]*u,{steps:8});await p.mouse.up();
}
async function fieldOffset(p,dx,dy){
  const {width:w,height:h}=await p.locator('#spirit-field').boundingBox(),u=Math.min(w,h);
  return [.5+dx*u/w,.565+dy*u/h];
}
async function echoingShell(p){
  return p.locator('#spirit-field').evaluate(c=>{
    const w=c.width,h=c.height,u=Math.min(w,h),data=c.getContext('2d').getImageData(0,0,w,h).data;
    const choices=[[-.26,.015],[0,-.061],[.26,.015]];
    const counts=choices.map(([dx,dy])=>{
      const cx=w*.5+dx*u,cy=h*.565+dy*u;let n=0;
      for(let y=Math.floor(cy-.076*u);y<cy-.030*u;y++)for(let x=Math.floor(cx+.022*u);x<cx+.065*u;x++){
        const i=4*(y*w+x);if(data[i]===255&&data[i+1]===243&&data[i+2]===194)n++;
      }
      return n;
    });
    if(Math.max(...counts)<4)throw Error('画面缺少应声铜壳的记号');
    return choices[counts.indexOf(Math.max(...counts))];
  });
}
try{
  const p=await browser.newPage({viewport:{width:1200,height:840}});watch(p);await p.goto(url);await ready(p);
  assert.ok(!requests.some(u=>/\/packs\/|hand-landmarker|vision_wasm|hand-worker|spirit-vision-|spirit-camera-/.test(u)));
  await p.getByRole('button',{name:'手势示范'}).click();const demo=p.locator('#spirit-guide'),drawing=demo.locator('canvas');
  await demo.waitFor();assert.match(await drawing.getAttribute('aria-label'),/食指捏合/);
  const frame=await drawing.evaluate(c=>c.toDataURL());await p.waitForTimeout(1150);
  assert.notEqual(await drawing.evaluate(c=>c.toDataURL()),frame);
  await p.locator('button[data-spell=ember]').click();assert.match(await drawing.getAttribute('aria-label'),/握拳/);
  await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(150);
  const strip=await drawing.evaluate(c=>c.toDataURL());await p.waitForTimeout(250);
  assert.equal(await drawing.evaluate(c=>c.toDataURL()),strip);
  await p.getByRole('button',{name:'收起手势示范'}).click();await p.emulateMedia({reducedMotion:'no-preference'});
  await p.locator('button[data-spell=gravity]').click();assert.ok(!requests.some(u=>/homeward-shore|\/packs\/|hand-worker/.test(u)));
  await p.locator('.spirit-field').screenshot({path:path.join(output,'desktop.png'),type:'png'});
  await fire(p,.5,.565,12);await p.locator('#spirit-hint').filter({hasText:'蓄'}).waitFor();
  await fire(p,.18,.38);await p.locator('#spirit-hint').filter({hasText:'擦肩'}).waitFor();
  await p.waitForTimeout(800);await fire(p);await p.getByRole('button',{name:'前往藤巢'}).waitFor();
  assert.equal(await p.locator('#spirit-count').innerText(),'1/8');await p.locator('#spirit-next').click();
  await p.locator('[data-spell=gravity]').click();await fire(p);await p.locator('#spirit-hint').filter({hasText:'藤蔓缠住'}).waitFor();
  await p.locator('[data-spell=ember]').click();await fire(p);
  await p.locator('#spirit[data-covered=false][data-spell=gravity]').waitFor();
  await fire(p);await p.getByRole('button',{name:'前往浅滩'}).waitFor();
  assert.equal(await p.locator('#spirit-count').innerText(),'2/8');await p.reload();await ready(p);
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
  await fire(p,moth.x,moth.y);await p.getByRole('button',{name:'循声入雾'}).waitFor();
  assert.equal(await p.locator('#spirit-count').innerText(),'4/8');await p.reload();await ready(p);
  await p.locator('#spirit[data-encounter="5"]').waitFor();await p.waitForFunction(()=>parseFloat(document.querySelector('.spirit-field').style.backgroundSize)>100);
  await p.locator('#spirit-log').click();assert.ok(await p.getByRole('button',{name:'前往余温花房'}).isDisabled());await p.locator('#spirit-log-close').click();
  const shell=await echoingShell(p);await fire(p,...await fieldOffset(p,...shell));await p.getByRole('button',{name:'去找灯火'}).click();
  for(const offset of [[-.225,.016],[.225,-.045]]){await fire(p,...await fieldOffset(p,...offset));await p.waitForTimeout(450);}
  await p.locator('#spirit[data-wicks="3"][data-spell=gravity]').waitFor();await fire(p);
  await p.getByRole('button',{name:'寻访镜潮'}).click();
  const ray=await followSpirit(p,[82,155,159]);await p.locator('#spirit[data-frozen=true]').waitFor();
  await fire(p,ray.x,ray.y);await p.getByRole('button',{name:'前往灯塔'}).click();
  await connectLamps(p,[-.27,.092],[-.012,-.12]);await p.locator('#spirit[data-legs="1"]').waitFor();
  await connectLamps(p,[-.012,-.12],[.27,-.026]);await p.locator('#spirit[data-legs="2"][data-sealed=false]').waitFor();
  await fire(p);await p.getByRole('button',{name:'翻开航记'}).click();assert.equal(await p.locator('#spirit-count').innerText(),'8/8');
  for(const name of ['苔团','灯穗','汐翎','弦铃','铃壳','芯尾','镜翼','泊星鲸'])assert.match(await p.locator('#spirit-journal').innerText(),new RegExp(name));
  assert.match(await p.locator('#spirit-journal').innerText(),/大鲸从塔后/);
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
    await camera.locator('#spirit-guide').waitFor();await camera.locator('.spirit-fingertip').waitFor();
    for(const size of [{width:390,height:844},{width:844,height:390}]){
      await camera.setViewportSize(size);await camera.waitForTimeout(350);
      const field=await camera.locator('#spirit-field').boundingBox(),mini=await camera.locator('#spirit-video').boundingBox();
      assert.ok(mini.width*mini.height<field.width*field.height*.08&&mini.x>field.x+field.width*.64);
      assert.ok(mini.y+mini.height<field.y+field.height*.51,'右上角小窗避开施法区域');
      const stage=await camera.locator('.spirit-field').evaluate(el=>getComputedStyle(el).backgroundImage);
      assert.match(stage,/data:image\/webp/);await camera.screenshot({path:path.join(output,'finder-'+size.width+'.png')});
    }
    await camera.evaluate(()=>{window.testTrack=document.querySelector('#spirit-video').srcObject.getVideoTracks()[0];});
    await camera.locator('[data-game=bubble]').click();await camera.locator('#bubble-root canvas').first().waitFor();
    assert.equal(await camera.evaluate(()=>window.testTrack.readyState),'ended');await context.close();
    console.log('录像帧经真实摄像头接口、模型与镜像坐标识别到手，离场后摄像头已释放');
  }
  assert.deepEqual(errors,[]);console.log('桌面、触屏拖动、键盘、手势动画与减弱动态、八关接续、航记结局、拒绝摄像头及离线版通过');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
