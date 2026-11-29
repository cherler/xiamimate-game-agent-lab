import assert from 'node:assert/strict';
import {randomBytes,randomInt} from 'node:crypto';
import {build} from 'esbuild';
import {chromium} from './playwright.mjs';

const code=String(randomInt(1_000_000)).padStart(6,'0');
const url=process.env.ARENA_URL||'https://cherler.github.io/xiamimate-game-agent-lab/';
const browser=await chromium.launch();
const errors=[];
const source=(await build({entryPoints:['web/peer-room.mjs'],bundle:true,write:false,
 platform:'browser',format:'iife',globalName:'liveRooms'})).outputFiles[0].text;
async function page(){
 const p=await (await browser.newContext()).newPage();
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.addScriptTag({content:source});
 return p;
}
async function enter(p,token,actor,guestToken){
 return p.evaluate(async config=>{
  window.signals=[];window.packets=[];
  window.session=await liveRooms.openPeerRoom({...config,
   game:'transport-check',
   onStatus:(status,detail)=>signals.push({status,detail}),
   onMessage:data=>packets.push(data),
   onGuestToken:t=>{window.savedGuest=t;},
   handleRequest:({method,actor,token,body})=>{
    if(method==='reject')throw Error('卡牌不可用');
    return {actor,known:actor===0||token===window.savedGuest,body};
   }
  });
  return session.actor;
 },{code,token,actor,guestToken});
}
try{
 const [a,b,c]=await Promise.all([page(),page(),page()]);
 const hostKey=randomBytes(24).toString('hex'),guestKey=randomBytes(24).toString('hex');
 assert.equal(await enter(a,hostKey),0);
 assert.equal(await enter(b,guestKey),1);
 assert.deepEqual(await b.evaluate(()=>session.request('hello',{n:10})),{actor:1,known:true,body:{n:10}});
 assert.deepEqual(await a.evaluate(()=>session.request('hello',100)),{actor:0,known:true,body:100});
 await assert.rejects(b.evaluate(()=>session.request('reject')),/卡牌不可用/);
 assert.ok(await a.evaluate(()=>session.send('host-frame',{tick:99})));
 assert.ok(await b.evaluate(()=>session.send('guest-input',{left:true})));
 await a.waitForFunction(()=>packets.some(p=>p.actor===1&&p.type==='guest-input'&&p.body.left));
 await b.waitForFunction(()=>packets.some(p=>p.actor===0&&p.type==='host-frame'&&p.body.tick===99));
 await assert.rejects(enter(c,randomBytes(24).toString('hex')),/房间已满/);
 await b.evaluate(()=>session.close());
 await a.waitForFunction(()=>signals.at(-1).status==='reconnecting');
 assert.equal(await enter(b,guestKey,1),1);
 assert.equal((await b.evaluate(()=>session.request('hello'))).known,true);
 await a.evaluate(()=>session.close());
 await b.waitForFunction(()=>signals.at(-1).status==='reconnecting');
 assert.equal(await enter(a,hostKey,0,guestKey),0);
 await b.waitForFunction(()=>signals.at(-1).status==='connected',{},{timeout:35000});
 assert.deepEqual(await b.evaluate(()=>session.request('hello','after host refresh')),{actor:1,known:true,body:'after host refresh'});
 await a.evaluate(()=>session.close(true));
 await b.waitForFunction(()=>signals.at(-1).status==='closed');
 assert.deepEqual(errors,[]);
 console.log('公开信令真实直连：同号入房、双方席位、RPC、双向消息、满员拒绝、双方续座、永久离开均通过');
}finally{await browser.close();}
