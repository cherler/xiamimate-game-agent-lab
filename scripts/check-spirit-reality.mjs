import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {project} from './paths.mjs';
import {chromium} from './playwright.mjs';
import {sitePreview} from './site-preview.mjs';

// A generated camera feed lets the test move a real video frame by a known
// distance, cover the lens and restore it without accessing a personal camera.
function deskCamera(){
  const state=window.deskCamera={input:'allow',blank:false,dx:0,calls:[],tracks:[]};
  const illustration=document.createElement('canvas');
  illustration.width=840;illustration.height=600;
  const p=illustration.getContext('2d');
  let seed=8612;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  p.fillStyle='#846752';p.fillRect(0,0,840,600);
  p.fillStyle='#536c65';p.fillRect(65,51,695,492);
  p.fillStyle='#c7ba96';p.fillRect(70,44,685,490);
  p.fillStyle='#ede4ca';p.fillRect(73,39,676,488);
  p.strokeStyle='#a89b79';p.lineWidth=1;p.strokeRect(87,53,648,458);
  p.fillStyle='#40594e';p.font='italic 26px Georgia';p.fillText('A field guide to tidal shores',120,103);
  p.globalAlpha=.5;p.lineWidth=1.4;
  for(let n=0;n<26;n++){
    p.beginPath();p.strokeStyle=n%5?'#839180':'#4a6357';
    for(let x=86;x<736;x+=3){
      const y=141+n*12+Math.sin(x/59+n*.16)*20+Math.sin(x/31+n*.28)*8;
      if(x===86)p.moveTo(x,y);else p.lineTo(x,y);
    }
    p.stroke();
  }
  p.globalAlpha=1;
  for(let i=0;i<1800;i++){
    const x=88+random()*642,y=135+random()*365,r=1+random()*4;
    p.strokeStyle=random()<.7?'#627666':'#a18760';p.lineWidth=1+random()*1.8;
    p.beginPath();p.moveTo(x-r,y+r*.55);p.lineTo(x,y-r);p.lineTo(x+r,y+r*.55);p.stroke();
  }
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async constraints=>{
    state.calls.push(constraints);
    if(state.input==='deny')throw new DOMException('fixture','NotAllowedError');
    if(state.input==='pending')await new Promise(resolve=>{state.allow=resolve;});
    const source=document.createElement('canvas');source.width=640;source.height=480;
    const ctx=source.getContext('2d');
    function draw(){
      ctx.fillStyle=state.blank?'#ccc':'#846752';ctx.fillRect(0,0,640,480);
      if(!state.blank)ctx.drawImage(illustration,state.dx-100,-60);
    }
    draw();const stream=source.captureStream(24),track=stream.getVideoTracks()[0];state.tracks.push(track);
    const timer=setInterval(()=>{if(track.readyState==='ended')clearInterval(timer);else draw();},40);
    return stream;
  }});
}
const output=path.join(project,'.runtime/spirit-reality');
await mkdir(output,{recursive:true});
const remote=process.env.SPIRIT_REALITY_URL;
const server=remote?null:await sitePreview('/arena/');
if(server)await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=new URL(remote||'http://127.0.0.1:'+server.address().port+'/arena/');
url.hash='spirit';
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const errors=[],requests=[];
async function open(viewport,fixture=true){
  const phone=viewport.width<600;
  const page=await browser.newPage({viewport,isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  if(fixture)await page.addInitScript(deskCamera);
  await page.goto(url.href,{waitUntil:'domcontentloaded'});await page.locator('#spirit-field').waitFor();
  await page.locator('#game-load-status').waitFor({state:'hidden'});
  return page;
}
const world=(p,mode)=>p.locator('#spirit[data-world="'+mode+'"]').waitFor({timeout:14000});
async function point(p,nx,ny){
  const r=await p.locator('#spirit-field').boundingBox();return {x:r.x+nx*r.width,y:r.y+ny*r.height};
}
async function body(p){
  return p.locator('#spirit-field').evaluate(async canvas=>{
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const {width:w,height:h}=canvas,data=canvas.getContext('2d').getImageData(0,0,w,h).data;
    let xSum=0,ySum=0,n=0;
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      const i=(y*w+x)*4;
      if(data[i+3]>240 && Math.abs(data[i]-105)<4 && Math.abs(data[i+1]-148)<4 && Math.abs(data[i+2]-132)<4){xSum+=x;ySum+=y;n++;}
    }
    return n>10?{x:xSum/n/w,y:ySum/n/h}:null;
  });
}
async function ended(p){assert.ok(await p.evaluate(()=>deskCamera.tracks.length>0&&deskCamera.tracks.every(t=>t.readyState==='ended')));}
async function fitHeader(p){
  const fits=await p.locator('.spirit-head').evaluate(header=>{
    const buttons=[...header.querySelectorAll('button')].filter(el=>!el.hidden);
    const title=header.querySelector('h1').getBoundingClientRect();
    return title.right<=buttons[0].getBoundingClientRect().left && buttons.at(-1).getBoundingClientRect().right<=innerWidth+1;
  });
  assert.ok(fits,'game title and controls fit on screen');
}
try{
  const phone=await open({width:390,height:844});await fitHeader(phone);
  assert.equal(await phone.evaluate(()=>deskCamera.calls.length),0);
  await phone.locator('#spirit-world').click();await world(phone,'placing');
  const constraints=await phone.evaluate(()=>deskCamera.calls[0]);
  assert.equal(constraints.video.facingMode.ideal,'environment');assert.equal(constraints.audio,false);
  const videoBox=await phone.locator('#spirit-world-video').boundingBox(),fieldBox=await phone.locator('#spirit-field').boundingBox();
  assert.deepEqual(videoBox,fieldBox);
  const spot=await point(phone,.29,.56);
  await phone.evaluate(()=>{deskCamera.blank=true;});await phone.waitForTimeout(240);
  await phone.touchscreen.tap(spot.x,spot.y);await phone.locator('#spirit-hint').filter({hasText:'纹理太少'}).waitFor();
  await phone.evaluate(()=>{deskCamera.blank=false;});await phone.waitForTimeout(240);
  await phone.touchscreen.tap(spot.x,spot.y);await world(phone,'tracking');await phone.waitForTimeout(110);
  const initial=await body(phone);assert.ok(initial&&Math.abs(initial.x-.29)<.115,'creature appears at tapped spot');
  for(let i=1;i<=8;i++){await phone.evaluate(dx=>{deskCamera.dx=dx;},i*11);await phone.waitForTimeout(145);}
  await world(phone,'tracking');
  const moved=await body(phone);
  assert.ok(moved&&moved.x-initial.x>.17,'rendered creature follows the moving book');
  await phone.locator('.spirit-field').screenshot({path:path.join(output,'tracked-phone.png')});
  const finger=await phone.context().newCDPSession(phone);
  const touch=(type,pt)=>finger.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]});
  await touch('touchStart',await point(phone,moved.x,moved.y));
  await phone.evaluate(()=>{deskCamera.blank=true;});await world(phone,'lost');
  await touch('touchEnd');assert.equal(await body(phone),null);
  assert.equal(await phone.locator('#spirit-count').textContent(),'0/8');
  await phone.evaluate(()=>{deskCamera.blank=false;});await world(phone,'tracking');
  await phone.locator('#spirit-world-place').click();await world(phone,'placing');
  await phone.locator('#spirit-world-place').click();await world(phone,'tracking');
  const now=await body(phone);assert.ok(now);
  await touch('touchStart',await point(phone,now.x,now.y));
  await phone.locator('#spirit-hint').filter({hasText:'松手收服'}).waitFor();
  await touch('touchEnd');await phone.locator('#spirit-result').waitFor();
  assert.equal(await phone.locator('#spirit-found').textContent(),'苔团');
  await phone.locator('#spirit-log').click();await phone.locator('#spirit-journal').waitFor();await ended(phone);
  assert.match(await phone.locator('#spirit-journal').textContent(),/苔团/);
  await phone.reload();await phone.locator('#spirit[data-encounter="2"]').waitFor();
  assert.equal(await phone.locator('#spirit-count').textContent(),'1/8');await phone.close();

  const small=await open({width:320,height:640});await fitHeader(small);
  await small.evaluate(()=>{deskCamera.input='deny';});await small.locator('#spirit-world').click();
  await small.locator('#spirit-camera-status').filter({hasText:'未获准'}).waitFor();await world(small,'off');
  await small.locator('#spirit-field').focus();await small.keyboard.down('Space');await small.waitForTimeout(630);await small.keyboard.up('Space');
  await small.locator('#spirit-result').waitFor();await small.locator('#spirit-next').click();
  await small.evaluate(()=>{deskCamera.input='pending';});await small.locator('#spirit-world').click();await world(small,'permission');
  await small.locator('#spirit-world').click();await world(small,'off');
  await small.evaluate(()=>deskCamera.allow());await small.waitForFunction(()=>deskCamera.tracks[0]?.readyState==='ended');
  await small.evaluate(()=>{deskCamera.input='allow';});await small.locator('#spirit-world').click();await world(small,'placing');
  await small.locator('#spirit-world').click();await ended(small);
  await small.locator('#spirit-world').click();await world(small,'placing');
  await small.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await world(small,'off');await ended(small);await small.close();
  const desktop=await open({width:1200,height:800},false);await fitHeader(desktop);
  await desktop.locator('#spirit-world').click();await world(desktop,'placing');
  await desktop.evaluate(()=>{window.cameraTrack=document.querySelector('#spirit-world-video').srcObject.getVideoTracks()[0];});
  await desktop.evaluate(()=>{location.hash='bubble';});await desktop.locator('#bubble-root canvas').first().waitFor();
  assert.equal(await desktop.evaluate(()=>cameraTrack.readyState),'ended');await desktop.close();
  assert.ok(!requests.some(u=>/\/packs\/|hand-landmarker|hand-worker-|vision_wasm/.test(u)));
  assert.deepEqual(errors,[]);
  console.log('通过：浏览器摄像头接口、取景裁切、纹理落点、随画面移动、遮挡与重定位、触屏收服、跨模式图鉴、权限拒绝、取消授权与释放镜头。');
}finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
