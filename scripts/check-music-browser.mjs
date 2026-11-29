import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {chromium} from './playwright.mjs';
import {project} from './paths.mjs';
const url=(process.env.ARENA_URL||'http://127.0.0.1:4846/site').replace(/\/$/,''),out=path.join(project,'.runtime/music-refresh/browser');await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),errors=[],requests=[],checks=[];const mark=s=>{checks.push(s);console.log(s);};
const audit=()=>{
 window.__musicAudit={contexts:[],sources:[]};const audit=window.__musicAudit,Native=window.AudioContext,connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
 window.AudioContext=class extends Native{constructor(...args){super(...args);this.auditAnalyser=this.createAnalyser();this.auditAnalyser.fftSize=2048;this.auditSink=this.createGain();this.auditSink.gain.value=0;connect.call(this.auditAnalyser,this.auditSink);connect.call(this.auditSink,this.destination);audit.contexts.push(this);}};
 AudioNode.prototype.connect=function(destination,...args){if(destination===this.context.destination&&this!==this.context.auditSink&&this.context.auditAnalyser)connect.call(this,this.context.auditAnalyser);return connect.call(this,destination,...args);};
 AudioBufferSourceNode.prototype.start=function(...args){this.auditStarted=this.context.currentTime;this.auditOffset=args[1]||0;audit.sources.push(this);return start.apply(this,args);};
 AudioBufferSourceNode.prototype.stop=function(...args){this.auditStopped=args[0]??this.context.currentTime;return stop.apply(this,args);};
 audit.active=()=>audit.sources.filter(s=>s.loop&&!(s.auditStopped<=s.context.currentTime));audit.rms=()=>audit.contexts.map(c=>{const v=new Float32Array(2048);c.auditAnalyser.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((a,b)=>a+b*b,0)/v.length);});
};
async function page(options={}){const p=await browser.newPage({viewport:{width:1366,height:850},...options});p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/\.mp3(?:\?|$)/.test(r.url()))requests.push(r.url());});await p.addInitScript(audit);return p;}
async function loops(p,n){await p.waitForFunction(n=>window.__musicAudit.active().length===n,n,{timeout:12000});}
async function mixer(p){
 await p.locator('#play-settings').click();
 await p.locator('[data-audio-settings]:visible').click();
}
async function closeMixer(p){
 await p.locator('#audio-close').click();await p.locator('#screen-settings-close').click();
}
async function selectSong(p,song){
 await p.locator('#play-settings').click();await p.locator('#rhythm-song').selectOption(song);await p.locator('#screen-settings-close').click();
}
try{
 const p=await page();await p.goto(url+'/#snake');await p.waitForTimeout(250);assert.equal(requests.length,0,'no boot-time music download');assert.equal(await p.evaluate(()=>window.__musicAudit.contexts.length),0,'no auto sound before gesture');
 for(const [game,start]of [['snake','#start'],['pong','#start'],['cards',null],['chess',null],['rescue','#rs-start'],['kart','#kart-go'],['runner','#runner-go']]){
  await p.locator('[data-game='+game+']').click();if(start)await p.locator(start).click();await loops(p,1);await p.waitForTimeout(250);
  await p.waitForFunction(game=>{const seconds={snake:50,pong:51.312,cards:48,chess:44.898,rescue:163.24,kart:48,runner:46.545};return window.__musicAudit.active().some(s=>Math.abs(s.buffer.duration-seconds[game])<.08)&&Math.max(...window.__musicAudit.rms())>.001;},game,{timeout:20000});const source=await p.evaluate(()=>{const s=window.__musicAudit.active()[0];return {duration:s.buffer.duration,channels:s.buffer.numberOfChannels};});assert.ok(source.duration>40&&source.channels===2);mark(game+': recording decoded and audible');
 }
 assert.equal(new Set(requests).size,7,'seven lazily loaded music assets');await p.locator('#play-pause').click();await loops(p,0);await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>Math.max(...window.__musicAudit.rms())<.00001),'paused silent');await p.locator('#runner-go').click();await loops(p,1);assert.ok(await p.evaluate(()=>window.__musicAudit.active()[0].auditOffset>0),'resume recording position');
 await mixer(p);await p.locator('#audio-music').fill('0');await loops(p,0);assert.equal(await p.locator('#audio-effects').inputValue(),'80');
 await p.locator('#audio-music').fill('40');await p.locator('#audio-effects').fill('25');await p.screenshot({path:path.join(out,'desktop-mixer.png')});await closeMixer(p);await p.locator('#runner-go').click();await loops(p,1);
 await mixer(p);await p.locator('#audio-enabled').click();await closeMixer(p);await loops(p,0);
 await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>Math.max(...window.__musicAudit.rms())<.00001));await p.reload();
 await mixer(p);assert.equal(await p.locator('#audio-enabled').getAttribute('aria-pressed'),'false');assert.equal(await p.locator('#audio-music').inputValue(),'40');assert.equal(await p.locator('#audio-effects').inputValue(),'25');
 await p.locator('#audio-enabled').click();await closeMixer(p);mark('pause, resume, master mute and independent persistent volumes');
 await p.locator('[data-game=dance]').click();await loops(p,0);await p.locator('#rhythm-progress').waitFor({state:'attached'});assert.equal(await p.locator('#rhythm-song option').count(),6);
 for(const song of ['bay','metro','forest','neon','street','raspberry']){await selectSong(p,song);await p.locator('#rhythm-go').click();await p.waitForFunction(()=>document.querySelector('#rhythm-progress').value>0);await p.waitForTimeout(song==='raspberry'?4300:2800);await p.waitForFunction(()=>Math.max(...window.__musicAudit.rms())>.001,null,{timeout:2000});assert.equal(await p.evaluate(()=>window.__musicAudit.active().length),0,'no BGM over stage');await p.locator('#play-pause').click();const value=await p.locator('#rhythm-progress').getAttribute('value');await p.waitForTimeout(120);assert.equal(await p.locator('#rhythm-progress').getAttribute('value'),value);}
 mark('all six stage songs start; stage has no second background track; pause freezes chart');
 const modules=await build({stdin:{contents:"import {RhythmAudio} from './web/rhythm-audio.mjs';import {MusicPlayer} from './web/music-player.mjs';window.AudioModules={RhythmAudio,MusicPlayer};",resolveDir:project},bundle:true,write:false,format:'iife',loader:{'.mp3':'dataurl'}});await p.addScriptTag({content:modules.outputFiles[0].text});
 const signal=await p.evaluate(async()=>{
  const context=new OfflineAudioContext(1,44100*2,44100),music=new AudioModules.RhythmAudio();music.context=context;music.master=context.createGain();music.master.connect(context.destination);music.song={id:'bay'};music.lead({midi:72,duration:1000},.2,1);music.lead({midi:76,duration:0},1.4,.15);const buffer=await context.startRendering(),data=buffer.getChannelData(0),rms=(a,b)=>{const s=data.slice(Math.floor(a*44100),Math.floor(b*44100));return Math.sqrt(s.reduce((sum,v)=>sum+v*v,0)/s.length);};return {early:rms(.3,.5),held:rms(.85,1.05),released:rms(1.23,1.35),tap:rms(1.4,1.5),afterTap:rms(1.6,1.8)};
 });assert.ok(signal.held>signal.early*.65&&signal.held>.02,JSON.stringify(signal));assert.ok(signal.released<.00001&&signal.tap>.005&&signal.afterTap<.00001);mark('rendered audio: long notes sustain to release, tap notes decay quickly');
 const race=await p.evaluate(async()=>{const context=new AudioContext();await context.resume();let resolve;const pending=new Promise(r=>resolve=r),buffer=context.createBuffer(1,44100,44100),player=new AudioModules.MusicPlayer(context,()=>pending);const first=player.play('a');player.stop();resolve(buffer);await first;const cancelled=player.source===null;await player.play('b');const resumed=player.source?.id==='b';player.stop();await context.close();return {cancelled,resumed};});assert.deepEqual(race,{cancelled:true,resumed:true});mark('late music decode cannot restart an abandoned game');
 await p.close();
 const mobile=await page({viewport:{width:844,height:390},isMobile:true,hasTouch:true});await mobile.goto(url+'/#rescue');await mobile.locator('#screen-pause').click();await loops(mobile,1);await mobile.locator('#screen-menu').click();await loops(mobile,0);await mobile.locator('[data-audio-settings]:visible').click();await mobile.screenshot({path:path.join(out,'mobile-mixer.png')});const bounds=await mobile.locator('#audio-settings').evaluate(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:innerWidth,h:innerHeight};});assert.ok(bounds.left>=0&&bounds.right<=bounds.w&&bounds.top>=0&&bounds.bottom<=bounds.h);await mobile.locator('#audio-close').click();await mobile.locator('#screen-settings-close').click();await loops(mobile,0);await mobile.locator('#screen-pause').click();await loops(mobile,1);await mobile.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await loops(mobile,0);await mobile.close();mark('mobile rescue mixer fits one screen; settings and backgrounding stop music');
 const offline=await page();
 await offline.goto(pathToFileURL(path.join(project,'dist/index.html')).href+'#rescue');
 await offline.locator('#rs-start').click();
 await loops(offline,1);
 await offline.waitForFunction(()=>Math.max(...window.__musicAudit.rms())>.001);
 await offline.locator('[data-game=dance]').click();
 await mixer(offline);await offline.locator('#audio-enabled').click();await closeMixer(offline);
 await selectSong(offline,'street');await offline.locator('#rhythm-go').click();
 await offline.waitForFunction(()=>document.querySelector('#rhythm-progress').value>0);
 await offline.waitForTimeout(2200);
 assert.equal(await offline.locator('#sound').textContent(),'声音关');
 assert.ok(await offline.evaluate(()=>Math.max(...window.__musicAudit.rms())<.00001));

 await mixer(offline);
 const pausedAt=await offline.locator('#rhythm-progress').evaluate(n=>n.value);
 await offline.locator('#audio-enabled').click();await closeMixer(offline);
 assert.equal(await offline.locator('#rhythm-pause').textContent(),'继续');
 assert.equal(await offline.locator('#rhythm-progress').evaluate(n=>n.value),pausedAt);
 await offline.locator('#rhythm-go').click();
 await offline.waitForFunction(previous=>document.querySelector('#rhythm-progress').value>previous&&Math.max(...window.__musicAudit.rms())>.001,pausedAt,{timeout:10000});
 await offline.close();mark('offline file plays embedded music; explicit mute silences the stage, and resuming after settings restores both chart and audio');
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'report.json'),JSON.stringify({url,checks,signal,requests,errors,browser:browser.version()},null,2));
}finally{await browser.close();}
