// The signaller only introduces the two browsers. Match state and controls
// travel over their reliable WebRTC DataChannel; no media access is required.
const protocol = 1;
const config = {
 secure:true,
 config:{iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]}
};
const connectFailure = '暂时连不上对方。请确认双方房号相同，或换个网络重试。';
const badNetwork = '房号服务暂时无法连接，请稍后重试。';
const tokenValid = value => typeof value === 'string' && /^[a-f0-9]{48}$/.test(value);
const nameValid = value => typeof value === 'string' && /^[a-z][a-z0-9_-]{0,39}$/i.test(value);
const validId = value => Number.isSafeInteger(value) && value>0;
const within = (value,max) => {
 try {return (JSON.stringify(value)??'').length<=max;} catch {return false;}
};
const fail = message => new Error(message);

// actor is optional for a first visit. On reload it preserves the original
// roles, so a disconnected guest never starts a second copy of the match.
export async function openPeerRoom({game,code,token,actor,guestToken=null,onGuestToken,
 handleRequest,onStatus,onMessage,signal}={}) {
 if(!nameValid(game)||typeof code!=='string'||!/^\d{6}$/.test(code)||!tokenValid(token)||
    (actor!==undefined&&actor!==null&&actor!==0&&actor!==1)||(guestToken!==null&&!tokenValid(guestToken))) {
  throw fail('游戏或房号无效');
 }
 if(signal?.aborted)throw fail('已离开房间');
 const {default:Peer}=await import('peerjs');
 if(signal?.aborted)throw fail('已离开房间');
 const hostId='xiamimate-room-v1-'+game+'-'+code;
 const hostResumeDeadline=Date.now()+6500;
 let seat=actor, peer, link, status='', closed=false, ready=false, started=false;
 let reserved=guestToken, nextId=0, retryUntil=0, retryTimer, signalTimer, openTimer;
 const pending=new Map(), incoming=new Set();
 let resolveOpen,rejectOpen;
 const opened=new Promise((resolve,reject)=>{resolveOpen=resolve;rejectOpen=reject;});
 const api={get actor(){return seat;},get status(){return status;},request,send,close};
 function report(value,detail='') {
  if(status===value)return;
  status=value;
  onStatus?.(value,detail);
 }
 function rejectPending(detail) {
  for(const entry of pending.values()){clearTimeout(entry.timer);entry.reject(fail(detail));}
  pending.clear();
 }
 function cleanup() {
  if(closed)return;
  closed=true;clearTimeout(retryTimer);clearTimeout(openTimer);clearTimeout(signalTimer);
  signal?.removeEventListener('abort',abort);
  rejectPending('连接已断开');
  for(const c of incoming)c.close();
  incoming.clear();link?.close();peer?.destroy();link=null;
 }
 function end(detail,error=false) {
  if(closed)return;
  cleanup();report(error?'error':'closed',detail);
  if(!ready)rejectOpen(fail(detail));
 }
 function close(permanent=false) {
  if(closed)return;
  if(permanent&&link?.open&&ready){
   try{link.send({v:protocol,k:'ended'});}catch{}
   // Allow the reliable channel to flush the explicit leave before closing it.
   const leaving=link;link=null;
   const oldPeer=peer;peer=null;incoming.delete(leaving);
   setTimeout(()=>{leaving.close();oldPeer?.destroy();},180);
  }
  end('已离开房间');
 }
 function abort(){close();}
 function complete() {
  if(ready)return;
  ready=true;clearTimeout(openTimer);resolveOpen(api);
 }
 function answer(c,id,ok,value){
  if(closed||link!==c||!c.open)return;
  if(ok&&!within(value,1_500_000)){ok=false;value='房间数据过大';}
  try{c.send(ok?{v:protocol,k:'result',id,ok,body:value??null}:
                {v:protocol,k:'result',id,ok,error:String(value).slice(0,160)});}
  catch{c.close();}
 }
 function received(c,message,from) {
  if(!message||message.v!==protocol||typeof message!=='object')return;
  const {k,id,body}=message;
  if(k==='ended'){end('对方已离开房间');return;}
  if(k==='packet'&&nameValid(message.type)&&within(body,200_000)){
   onMessage?.({actor:from,type:message.type,body});return;
  }
  if(from!==0||k!=='result'||!validId(id)||typeof message.ok!=='boolean')return;
  const entry=pending.get(id);
  if(!entry)return;
  pending.delete(id);clearTimeout(entry.timer);
  if(message.ok&&within(body,1_500_000))entry.resolve(body);
  else entry.reject(fail(typeof message.error==='string'?message.error.slice(0,160):'房间响应无效'));
 }
 function hostConnection(c){
  if(closed||incoming.size>=4){c.close();return;}
  incoming.add(c);
  let authenticated=false, lastId=0, queued=0, serial=Promise.resolve();
  const helloTimer=setTimeout(()=>c.close(),7000);
  c.on('data',message=>{
   if(closed||!message||message.v!==protocol)return;
   if(!authenticated){
    if(message.k!=='hello')return;
    const other=message.token;
    if(!tokenValid(other)||other===token||reserved&&reserved!==other){
     c.send({v:protocol,k:'denied',error:'房间已满，请换一个房号'});
     setTimeout(()=>c.close(),160);return;
    }
    const previous=link;
    reserved=other;onGuestToken?.(other);
    link=c;authenticated=true;clearTimeout(helloTimer);
    previous?.close();
    c.send({v:protocol,k:'welcome'});report('connected');return;
   }
   if(c!==link)return;
   if(message.k!=='rpc'){received(c,message,1);return;}
   const {id,method,body}=message;
   if(!validId(id)||id<=lastId||!nameValid(method)||!within(body,100_000))return;
   lastId=id;
   if(queued>=16){answer(c,id,false,'操作太快，请稍后重试');return;}
   queued++;
   serial=serial.then(async()=>{
    if(closed||link!==c)return;
    try{const value=await handleRequest?.({actor:1,token:reserved,method,body});answer(c,id,true,value);}
    catch(e){answer(c,id,false,e?.message||'操作未成功');}
   }).finally(()=>{queued--;});
  });
  const drop=()=>{
   clearTimeout(helloTimer);incoming.delete(c);
   if(link===c){link=null;if(!closed)report('reconnecting','等待对方重新连接');}
  };
  c.on('close',drop);c.on('error',()=>{drop();c.close();});
 }
 function connectGuest(){
  if(closed||!peer||peer.destroyed)return;
  const remaining=retryUntil-Date.now();
  if(remaining<=0){end(connectFailure,true);return;}
  if(peer.disconnected){try{peer.reconnect();}catch{}}
  let c;
  try{c=peer.connect(hostId,{reliable:true,serialization:'binary'});}catch{scheduleGuest();return;}
  if(!c){scheduleGuest();return;}
  link=c;let welcomed=false,dropped=false;
  const deadline=setTimeout(()=>{drop();c.close();},Math.min(remaining,8000));
  function drop(){
   clearTimeout(deadline);
   if(dropped)return;
   dropped=true;
   if(link!==c)return;
   link=null;
   if(closed)return;
   rejectPending('连接中断，请确认当前局面后重试');
   if(welcomed){retryUntil=Date.now()+25000;report('reconnecting','正在重新连接房主');}
   scheduleGuest();
  }
  c.on('error',()=>{drop();c.close();});c.on('close',drop);
  c.on('open',()=>{if(!closed&&link===c)c.send({v:protocol,k:'hello',token});});
  c.on('data',message=>{
   if(closed||link!==c||message?.v!==protocol)return;
   if(!welcomed){
    if(message.k==='denied'){end('房间已满，请换一个房号',true);return;}
    if(message.k!=='welcome')return;
    welcomed=true;clearTimeout(deadline);report('connected');complete();return;
   }
   received(c,message,0);
  });
 }
 function scheduleGuest(){
  clearTimeout(retryTimer);
  if(!closed)retryTimer=setTimeout(connectGuest,800);
 }
 function makePeer(id,role){
  let candidate;
  try{candidate=new Peer(id,config);}catch{end(badNetwork,true);return;}
  peer=candidate;
  candidate.on('connection',c=>role===0?hostConnection(c):c.close());
  candidate.on('open',()=>{
   if(closed||peer!==candidate)return;
   clearTimeout(signalTimer);
   if(role===0){seat=0;if(!started){started=true;report('waiting');complete();}}
   else if(!started){started=true;seat=1;retryUntil=Date.now()+24000;connectGuest();}
  });
  candidate.on('error',e=>{
   if(closed||peer!==candidate)return;
   if(role===0&&e.type==='unavailable-id'&&!started){
    peer=null;candidate.destroy();
    if(actor!==0){guestPeer();return;}
    // The public signaller may still be releasing the page that just reloaded.
    if(Date.now()<hostResumeDeadline)retryTimer=setTimeout(()=>makePeer(hostId,0),650);
    else end('原房主页仍在，请关闭后重试',true);
    return;
   }
   if(role===1&&e.type==='peer-unavailable')return;
   if(e.type==='webrtc'||e.type==='negotiation-failed')return;
   if((e.type==='network'||e.type==='socket-error')&&started&&!candidate.destroyed)return;
   end(badNetwork,true);
  });
  candidate.on('disconnected',()=>{
   if(closed||peer!==candidate||candidate.destroyed)return;
   clearTimeout(signalTimer);
   signalTimer=setTimeout(()=>{
    if(!closed&&peer===candidate&&candidate.disconnected&&!candidate.destroyed){
     try{candidate.reconnect();}catch{}
    }
   },1000);
  });
  candidate.on('close',()=>{if(!closed&&peer===candidate)end('房号连接已关闭',true);});
 }
 function guestPeer(){
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  const id=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  makePeer('xiamimate-guest-'+id,1);
 }
 function request(method,body=null) {
  if(closed||!ready)return Promise.reject(fail('房间尚未连接'));
  if(!nameValid(method)||!within(body,100_000))return Promise.reject(fail('房间操作无效'));
  if(seat===0)return Promise.resolve().then(()=>handleRequest?.({token,actor:0,method,body}));
  if(status!=='connected'||!link?.open)return Promise.reject(fail('正在重新连接房主'));
  if(pending.size>=16)return Promise.reject(fail('操作太快，请稍后重试'));
  const id=++nextId;
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{pending.delete(id);reject(fail('房间响应超时，请重试'));},8000);
   pending.set(id,{resolve,reject,timer});
   try{link.send({v:protocol,k:'rpc',id,method,body});}
   catch{clearTimeout(timer);pending.delete(id);reject(fail('连接已断开'));}
  });
 }
 function send(type,body=null,{replaceable=false}={}) {
  if(closed||status!=='connected'||!link?.open||!nameValid(type)||!within(body,200_000))return false;
  // Later position snapshots supersede a congested one. Commands, button
  // releases and finish notices keep their normal reliable delivery.
  if(replaceable&&(link.bufferSize>0||link.dataChannel?.bufferedAmount>128*1024))return false;
  try{link.send({v:protocol,k:'packet',type,body});return true;}catch{return false;}
 }
 report('connecting');
 signal?.addEventListener('abort',abort,{once:true});
 openTimer=setTimeout(()=>end(connectFailure,true),32000);
 if(actor===1)guestPeer();else makePeer(hostId,0);
 return opened;
}
