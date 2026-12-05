import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from './playwright.mjs';
import {sitePreview} from './site-preview.mjs';

const prefix='/arena/',site=await sitePreview(prefix);
await new Promise(r=>site.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+site.address().port+prefix+'#spirit';
const browser=await (process.env.SPIRIT_WEBKIT?webkit:chromium).launch(process.env.SPIRIT_WEBKIT?{}:{args:['--enable-unsafe-swiftshader']});
const photo=process.env.SPIRIT_HAND_PHOTO?await readFile(process.env.SPIRIT_HAND_PHOTO,'base64'):null;
const mode=process.env.SPIRIT_WEBKIT?'WebKit':'Chromium';

async function setup(options={}){
  const ctx=await browser.newContext({viewport:{width:412,height:850},isMobile:true,hasTouch:true});
  const page=await ctx.newPage();page.setDefaultTimeout(15000);
  await page.addInitScript(({photo,fault,changeVisibility})=>{
    if(fault==='worker'){
      const Native=window.Worker;
      window.Worker=function(url,...args){if(String(url).includes('hand-worker'))return {postMessage(){},terminate(){}};return new Native(url,...args);};
    }else if(fault==='frame'){
      const make=window.createImageBitmap;
      window.createImageBitmap=(src,...rest)=>src instanceof HTMLVideoElement?Promise.reject(Error('test frame transfer')):make(src,...rest);
    }
    if(fault==='gzip')Object.defineProperty(window,'DecompressionStream',{value:undefined});
    let hidden=false;
    if(changeVisibility)Object.defineProperty(document,'hidden',{get:()=>hidden});
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
      if(changeVisibility){hidden=true;document.dispatchEvent(new Event('visibilitychange'));setTimeout(()=>{hidden=false;document.dispatchEvent(new Event('visibilitychange'));},85);}
      const c=document.createElement('canvas');c.width=640;c.height=480;
      const pen=c.getContext('2d');let draw=()=>pen.fillRect(0,0,640,480);
      if(photo){const im=new Image();im.src='data:image/jpeg;base64,'+photo;await im.decode();
        draw=()=>{pen.fillStyle='#bfbfbf';pen.fillRect(0,0,640,480);pen.drawImage(im,im.width/2,0,im.width/2,im.height,195,90,245,278);};
      }
      draw();const stream=c.captureStream(25);const timer=setInterval(()=>stream.active?draw():clearInterval(timer),35);
      window.testCameraTrack=stream.getVideoTracks()[0];return stream;
    }}});
  },{photo,...options});await page.goto(url);
  const packs=[];
  ctx.on('request',r=>{if(r.url().includes('/packs/'))packs.push(r.url());});
  return {ctx,page,packs};
}
const click=p=>p.locator('#spirit-camera').click();
async function live(p,timeout=25000){
  try{await p.locator('#spirit[data-camera=live]'+(photo?'[data-hand=true]':'')).waitFor({timeout});}
  catch(e){console.error('摄像头状态',await p.locator('#spirit-camera-status').textContent());throw e;}
}
try{
  {
    const {ctx,page,packs}=await setup({changeVisibility:true});
    // Three completed parts are retained. Remaining downloads fail until the player retries.
    let offline=true;const kept=new Set(),seen=new Set();
    await ctx.route('**/packs/*.bin',async route=>{
      const u=route.request().url();
      if(!seen.has(u)){seen.add(u);if(seen.size<=3)kept.add(u);}
      if(offline&&!kept.has(u))return route.abort('internetdisconnected');
      return route.continue();
    });
    await click(page);await page.getByRole('button',{name:'重试手势'}).waitFor();
    assert.match(await page.locator('#spirit-camera-status').textContent(),/重试续传/);
    assert.equal(await page.evaluate(()=>window.testCameraTrack.readyState),'ended');
    const start=packs.length;offline=false;await click(page);await live(page);
    assert.ok(packs.slice(start).every(u=>!kept.has(u)),'完成过的分段不应再取');
    await page.reload();const before=packs.length;await click(page);await live(page);
    assert.equal(packs.length,before,'重新打开网页也应命中持久缓存');await ctx.close();
  }
  for(const fault of ['frame','worker','gzip']){
    const {ctx,page}=await setup({fault});await click(page);await live(page,32000);
    if(fault!=='gzip')assert.equal(await page.locator('#spirit').getAttribute('data-recognizer'),'canvas');
    await click(page);assert.equal(await page.evaluate(()=>window.testCameraTrack.readyState),'ended');await ctx.close();
  }
  if(process.env.SPIRIT_SLOW){
    const {ctx,page}=await setup();await ctx.route('**/packs/*.bin',async r=>{await new Promise(done=>setTimeout(done,8100));await r.continue();});
    const start=Date.now();await click(page);
    await page.locator('#spirit-camera-status').filter({hasText:'下载手势'}).waitFor();
    await live(page,105000);assert.ok(Date.now()-start>60000);
    console.log(mode,'持续传输超过 60 秒后识别成功',Math.round((Date.now()-start)/1000),'秒');await ctx.close();
  }
  console.log(mode,'断网续传、重新打开读取缓存、视频帧失败、后台识别器无响应、兼容解压通过');
}finally{await browser.close();site.close();}
