import {openPeerRoom} from './peer-room.mjs';
import {kartFriendAdapter} from './kart-ui.mjs';
import {danceFriendAdapter} from './dance-ui.mjs';
import {runnerFriendAdapter} from './runner-ui.mjs';
import {raceWinner,raceProgress} from '../src/peer-race-rules.mjs';
import {sessionGameStorage as storage} from './storage.mjs';

const adapters={kart:kartFriendAdapter,dance:danceFriendAdapter,runner:runnerFriendAdapter};
const goIds={kart:'kart-go',dance:'rhythm-go',runner:'runner-go'};
let current=null;
const emit=text=>window.dispatchEvent(new CustomEvent('glimmer-friend-status',{detail:text}));
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
const seconds=value=>value===null?'未完赛':value.toFixed(2)+' 秒';
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export async function startRaceFriend(game,code) {
 if(!adapters[game]||!/^\d{6}$/.test(code))throw Error('请输入六位数字房号');
 closeRaceFriend();
 const adapter=adapters[game],key='peer-race-'+game;
 let saved;
 try{saved=JSON.parse(storage.getItem(key));}catch{}
 if(saved?.code!==code||Date.now()-saved.updated>6*3600_000)saved=null;
 const credential=saved?.token||token();
 let host=saved?.actor===0?saved.host:null;
 if(!host)host={epoch:crypto.randomUUID(),config:{...adapter.options(),seed:crypto.getRandomValues(new Uint32Array(1))[0]},joined:[false,false],ready:[false,false],phase:'waiting',startAt:0,players:[null,null],winner:null};
 if(['playing','countdown'].includes(host.phase)){host.phase='paused';host.ready=[false,false];}
 let peer,view=null,connected=false,disposed=false,timer,pending=false,preparing=false,started=false,clockOffset=0,guestToken=saved?.guestToken||null;
 let remoteFrom=null,remoteTo=null,remoteAt=0;
 let entered=false,needsPause=false,lastSnapshot=0,detail='连接房间…',abort=new AbortController();
 const session={game,code,close:()=>close(false)};
 current=session;
 function persist(force=false) {
  if(!peer||disposed||!entered)return;
  if(!force&&Date.now()-lastSnapshot<1000)return;
  lastSnapshot=Date.now();
  try{storage.setItem(key,JSON.stringify({game,code,token:credential,actor:peer.actor,guestToken,
   host:peer.actor===0?host:null,config:view.config,epoch:view.epoch,gameSnapshot:adapter.snapshot(),updated:Date.now()}));}catch{}
 }
 function stop() {started=false;adapter.pause();}
 function hostPause() {
  if(['playing','countdown'].includes(host.phase)){host.phase='paused';host.ready=[false,false];host.startAt=0;}
 }
 function response() {
  if(host.phase==='countdown'&&Date.now()>=host.startAt)host.phase='playing';
  if(host.players.every(p=>p?.done)&&host.phase!=='finished'){host.phase='finished';host.ready=[false,false];host.winner=raceWinner(game,host.players);}
  return {...host,now:Date.now()};
 }
 function handleRequest({actor,method,body}) {
  if(method==='race-join') {
   if(host.joined[actor]&&body?.resume)hostPause();
   host.joined[actor]=true;
   if(host.phase==='waiting'&&host.joined.every(Boolean))host.phase='ready';
   return response();
  }
  if(!host.joined[actor])throw Error('请重新进入房间');
  if(body?.epoch!==host.epoch){if(method==='race-sync')return response();throw Error('比赛已经更新，请重试');}
  if(method==='race-sync') {
   if(body.pause)hostPause();
   host.players[actor]=raceProgress(body.progress,host.players[actor]);
  } else if(method==='race-rematch'&&host.phase==='finished') {
   host.ready[actor]=true;
   if(host.ready.every(Boolean)) {
    host.epoch=crypto.randomUUID();host.config={...host.config,seed:crypto.getRandomValues(new Uint32Array(1))[0]};
    host.players=[null,null];host.winner=null;host.phase='countdown';host.startAt=Date.now()+2200;
   }
  } else if(method==='race-ready') {
   if(['waiting','ready','paused'].includes(host.phase)) {
    host.ready[actor]=true;
    if(host.ready.every(Boolean)&&host.joined.every(Boolean)){host.phase='countdown';host.startAt=Date.now()+2200;}
   }
  } else if(method==='race-pause')hostPause();
  else throw Error('竞赛操作无效');
  return response();
 }
 const hooks={
  ready:ready,
  pause:pause,
  rematch:ready,
  opponent:()=>view?.players[1-peer.actor],
  visualOpponent,
  overlay(content) {
   if(!entered||!view)return '<b>正在连接好友…</b>';
   const own=adapter.progress();
   if(!connected)return '<b>'+escape(detail)+'</b>';
   if(game==='runner'&&own.done&&!content)return '';
   if(view.phase==='finished') {
    const title=view.winner===-1?'平分秋色':view.winner===peer.actor?'你赢了':'好友获胜';
    const a=view.players[peer.actor],b=view.players[1-peer.actor];
    const label=p=>game==='kart'?seconds(p.finishTime):game==='runner'?Math.floor(p.distance)+' 米 · '+p.score+' 分':p.score+' 分';
    return '<b>'+title+'</b><span>你 '+label(a)+'</span><span>好友 '+label(b)+'</span><button class="primary" id="'+goIds[game]+'" '+(view.ready[peer.actor]||preparing?'disabled':'')+'>'+(view.ready[peer.actor]?'等待好友再赛':'再赛一场')+'</button>';
   }
   if(own.done)return '<b>已完成，等待好友</b><span>'+opponentText()+'</span>';
   if(view.phase==='playing')return content;
   if(view.phase==='countdown')return '<b class="motion-count">'+Math.max(1,Math.ceil((view.startAt-Date.now()-clockOffset)/1000))+'</b>';
   const waiting=view.ready[peer.actor];
   const title=view.phase==='waiting'?'等待朋友加入':view.phase==='paused'?'双方已暂停':game==='kart'?'同赛道计时':game==='dance'?'同曲比拼':'同路线竞速';
   return '<b>'+title+'</b><button class="primary" id="'+goIds[game]+'" '+(waiting||preparing?'disabled':'')+'>'+(preparing?'准备中…':waiting?'等待好友准备':'准备')+'</button>';
  },
  decorate(root) {
   root.dataset.peerRace=view?.phase||'connecting';root.dataset.peerActor=String(peer?.actor??'');
   root.dataset.peerSeed=String(view?.config.seed??'');root.dataset.peerScore=String(view?.players[1-peer.actor]?.score??0);
   root.dataset.peerDistance=String(view?.players[1-peer.actor]?.distance??0);
   root.dataset.peerTime=String(view?.players[1-peer.actor]?.time??0);
   if(game==='runner') {
    const node=root.querySelector('#runner-pop');
    if(node&&!node.textContent)node.textContent=opponentText();
   }
   if(game==='kart') {
    const node=root.querySelector('#kart-pop');
    if(node&&!node.textContent)node.textContent=opponentText();
   }
  }
 };
 function visualOpponent() {
  if(!remoteTo)return null;
  const blend=Math.min(1,Math.max(0,(performance.now()-remoteAt)/250));
  return {...remoteTo,distance:remoteFrom.distance+(remoteTo.distance-remoteFrom.distance)*blend,x:remoteFrom.x+(remoteTo.x-remoteFrom.x)*blend};
 }
 function opponentText() {
  const rival=view?.players[1-peer.actor];
  if(!rival)return '等待好友';
  if(game==='kart')return '好友 '+(rival.done?seconds(rival.finishTime):Math.floor(rival.distance)+' 米');
  if(game==='runner')return '好友 '+Math.floor(rival.distance)+' 米';
  return '好友 '+rival.score+' 分';
 }
 function apply(next,sentAt) {
  if(disposed)return;
  if(!next||next.epoch!==host.epoch&&peer.actor===0||
     !['waiting','ready','countdown','playing','paused','finished'].includes(next.phase)||
     !Array.isArray(next.players)||next.players.length!==2||!Array.isArray(next.ready)||next.ready.length!==2||
     !Number.isFinite(next.now)||!Number.isFinite(next.startAt))throw Error('比赛数据无效');
  next.players=next.players.map(player=>player===null?null:raceProgress(player));
  clockOffset=next.now+(Date.now()-sentAt)/2-Date.now();
  const incoming=next.players[1-peer.actor];
  if(incoming&&incoming.seq!==remoteTo?.seq){
   remoteFrom=visualOpponent()||incoming;remoteTo=incoming;remoteAt=performance.now();
  }
  const changed=entered&&view.epoch!==next.epoch;
  view=next;
  if(!entered||changed) {
   entered=true;started=false;needsPause=false;remoteFrom=null;remoteTo=null;
   adapter.enter(view.config,hooks,!changed&&saved?.epoch===view.epoch?saved.gameSnapshot:null);
  }
  if(!connected)return;
  if(view.phase==='playing'&&!started&&!adapter.progress().done) {
   started=true;
   Promise.resolve(adapter.start()).catch(error=>{detail=error.message;emit(detail);pause();});
  } else if(!['playing'].includes(view.phase)&&started)stop();
  adapter.paint();persist();
 }
 async function ready() {
  if(disposed||!peer||!connected||preparing||!view||view.ready[peer.actor])return;
  preparing=true;adapter.paint();
  try {
   await adapter.prepare();
   if(disposed)return;
   const now=Date.now();apply(await peer.request(view.phase==='finished'?'race-rematch':'race-ready',{epoch:view.epoch}),now);
  } catch(error){detail=error.message;emit(detail);}
  finally{preparing=false;if(!disposed)adapter.paint();}
 }
 async function pause() {
  if(disposed||!entered||!['playing','countdown'].includes(view?.phase))return;
  stop();persist(true);
  try{const now=Date.now();apply(await peer.request('race-pause',{epoch:view.epoch}),now);}catch{}
 }
 async function sync() {
  if(disposed||pending||!peer||!entered||!connected)return;
  pending=true;
  try {
   const now=Date.now();
   apply(await peer.request('race-sync',{epoch:view.epoch,progress:adapter.progress(),pause:needsPause}),now);
   needsPause=false;
  } catch(error) {
   if(!disposed){needsPause=true;detail=error.message;stop();emit(detail);}
  } finally{pending=false;}
 }
 function status(value,text) {
  if(disposed)return;
  connected=['connected','waiting'].includes(value);
  detail=text||({connecting:'正在连接好友',waiting:'等待好友加入',connected:'已连接好友',reconnecting:'连接中断，正在重连',closed:'对方已离开房间',error:'暂时无法连接好友'}[value]||value);
  if(['reconnecting','closed','error'].includes(value)) {
   needsPause=true;if(entered)stop();hostPause();persist(true);
  }
  if(value==='waiting'&&host.joined[1]){needsPause=true;hostPause();if(entered)stop();}
  emit(detail);
  if(entered)adapter.paint();
 }
 function pageHide(){persist(true);}
 function close(permanent) {
  if(disposed)return;
  persist(true);disposed=true;clearInterval(timer);
  peer?.close(permanent);abort.abort();window.removeEventListener('pagehide',pageHide);
  if(entered)adapter.leave();
  if(permanent)try{storage.removeItem(key);}catch{}
  if(current===session)current=null;
 }
 session.close=()=>close(true);
 try {
  peer=await openPeerRoom({game,code,token:credential,actor:saved?.actor,guestToken,
   onGuestToken:value=>{guestToken=value;persist(true);},handleRequest,onStatus:status,signal:abort.signal});
  if(disposed){peer.close();return;}
  const now=Date.now();apply(await peer.request('race-join',{resume:!!saved}),now);
  window.addEventListener('pagehide',pageHide);
  timer=setInterval(sync,250);
  await sync();persist(true);
  return session;
 } catch(error){close(false);emit(error.message);throw error;}
}
export function closeRaceFriend(){current?.close();}
