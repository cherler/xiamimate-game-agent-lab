import {initGameScreen} from './game-screen.mjs';
import {initGameSound} from './game-sound.mjs';
import {initFriendUI,setFriendRoom,setFriendStatus} from './friend-ui.mjs';

const games={
 snake:()=>import('./snake-arcade.mjs'),pong:()=>import('./pong-arcade.mjs'),cards:()=>import('./strategy-ui.mjs'),chess:()=>import('./chess-ui.mjs'),
 rescue:()=>import('./rescue-ui.mjs'),kart:()=>import('./kart-ui.mjs'),dance:()=>import('./dance-ui.mjs'),
 runner:()=>import('./runner-ui.mjs'),ink:()=>import('./ink-ui.mjs'),bubble:()=>import('./bubble-ui.mjs'),
 fruit:()=>import('./fruit-ui.mjs'),build:()=>import('./harbor-ui.mjs'),spirit:()=>import('./spirit-ui.mjs')
};
const roots={snake:'arcade',pong:'arcade',cards:'strategy',chess:'strategy',bubble:'bubble-root'};
const $=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll('.switcher [data-game]')];
const http=location.protocol.startsWith('http');
let providers={laya:false,jev:false,rooms:http&&!globalThis.ARENA_STATIC,peerRooms:http&&typeof RTCPeerConnection!=='undefined'};
let current=null,requested='',generation=0,actionFriend=null,raceFriend=null,friendAttempt=0;

const status=document.createElement('div');
status.id='game-load-status';status.hidden=true;status.setAttribute('role','status');
document.body.append(status);
function notice(message,retry){
 status.replaceChildren(message);status.hidden=!message;
 if(retry){const b=document.createElement('button');b.textContent='重试';b.onclick=retry;status.append(' ',b);}
}
const styles=new Map();
function loadStyles(game){
 return Promise.all([...document.querySelectorAll('meta[data-games]')].filter(m=>m.dataset.games.split(' ').includes(game)).map(marker=>{
  if(!styles.has(marker)){
   const link=document.createElement('link');link.rel='stylesheet';link.href=marker.dataset.href;
   styles.set(marker,new Promise((resolve,reject)=>{
    link.onload=resolve;link.onerror=()=>{link.remove();styles.delete(marker);reject(Error('样式读取失败'));};
   }));marker.after(link);
  }
  return styles.get(marker);
 }));
}
function showReplayError(){
 const message='无法读取此回放，请选择导出的对局文件。';
 const section=$(roots[current?.game]||current?.game);
 const entry=section?.querySelector('#notice,#rs-notice,.ink-subtitle,#rhythm-notice,#kart-best,#runner-best');
 if(entry)entry.textContent=message;
 notice(message);setTimeout(()=>{if(status.textContent===message)notice('');},3500);
}
function showRoot(game){
 const id=roots[game]||game;
 for(const root of new Set(Object.keys(games).map(g=>roots[g]||g)))$(root).hidden=root!==id;
}
function selectTab(game){
 for(const tab of tabs){const pressed=String(tab.dataset.game===game);if(tab.getAttribute('aria-pressed')!==pressed)tab.setAttribute('aria-pressed',pressed);}
}
function closeFriends(){
 ++friendAttempt;
 actionFriend?.closeActionFriend();raceFriend?.closeRaceFriend();actionFriend=null;raceFriend=null;
 setFriendRoom(null);setFriendStatus('');
}
function closeCurrent(){closeFriends();current?.module.closeGame();current=null;}
function loader(game,record){
 if(game==='dance'&&record?.format==='dance-1')return import('./dance-classic-ui.mjs');
 if(game==='chess'&&record?.format==='glimmer-1')return import('./chess-classic-replay.mjs');
 return games[game]();
}
async function navigate(target,params=null,{record=null,changeHash=false,force=false}={}){
 const game=Object.hasOwn(games,target)?target:'snake';
 const key=game+(params?'?'+params.toString():'');
 if(changeHash)history.replaceState(null,'','#'+key);
 if(!force&&!record&&requested===key&&!current?.replay)return;
 const seq=++generation;requested=key;
 // Read and validate imports before disturbing the player's current match.
 if(!record){closeCurrent();showRoot(null);selectTab(game);}
 notice('正在打开…');
 try{
  const [module]=await Promise.all([loader(game,record),loadStyles(game)]);
  if(seq!==generation)return;
  if(record){
   if(!module.validateReplay||!module.watchGame)throw Error('未知回放');
   module.validateReplay(record);closeCurrent();selectTab(game);
  }
  showRoot(game);current={game,key,module,replay:!!record};
  if(record){module.setProviders?.(providers);module.watchGame(record,providers);history.replaceState(null,'','#'+game);}
  else if(['snake','pong','cards'].includes(game))module.openGame(game,providers);
  else if(['runner','bubble','build'].includes(game))module.openGame(params);
  else module.openGame();
  if(game==='runner'&&!record&&location.hash.startsWith('#runner')){current.key=location.hash.slice(1);requested=current.key;}
  selectTab(game);sound.announce();sound.sync();notice('');
  tabs.find(t=>t.dataset.game===game)?.scrollIntoView({block:'nearest',inline:'nearest'});
 }catch(error){
  if(seq!==generation)return;
  console.warn('游戏载入失败',error);requested=current?.key||'';
  if(record){showReplayError();return;}
  closeCurrent();showRoot(null);requested='';notice('游戏未能打开',()=>location.reload());
 }
}
function openLocation(){
 const [game,query]=location.hash.slice(1).split('?',2);
 const params=query&&['bubble','runner','build'].includes(game)?new URLSearchParams(query):null;
 void navigate(game,params);
}
for(const tab of tabs)tab.onclick=()=>navigate(tab.dataset.game,null,{changeHash:true});
window.addEventListener('hashchange',openLocation);
window.addEventListener('glimmer-dance-modern',()=>navigate('dance',null,{changeHash:true,force:true}));
$('import').onclick=()=>$('upload').click();
$('upload').onchange=async event=>{
 const input=event.target,file=input.files?.[0],seq=generation;input.value='';if(!file)return;
 try{if(file.size>4*1024*1024)throw Error();const record=JSON.parse(await file.text());
  if(seq!==generation)return;if(!Object.hasOwn(games,record?.game)||record.game==='bubble')throw Error();
  await navigate(record.game,null,{record});
 }catch{if(seq===generation)showReplayError();}
};
initGameScreen();
const sound=initGameSound(()=>({game:current?.game,module:current?.module,playing:!!(actionFriend?.actionFriendActive()?actionFriend.actionFriendMusicActive():current?.module.musicActive?.())}));
async function enterFriend(game,code){
 const attempt=++friendAttempt;
 const owner=current;if(!owner||owner.game!==game)throw Error('请先打开游戏');
 const check=()=>{if(current!==owner||friendAttempt!==attempt)throw Error('已离开此游戏');};
 if(owner.module.startFriend){await owner.module.startFriend(code);check();return;}
 if(owner.module.raceAdapter){const api=await import('./peer-race.mjs');check();raceFriend=api;await api.startRaceFriend(game,code,owner.module.raceAdapter);check();return;}
 const api=await import('./peer-action.mjs');check();actionFriend=api;owner.module.closeGame();
 try{await api.startActionFriend(game,code);check();}
 catch(error){if(current===owner&&friendAttempt===attempt)await navigate(game,null,{force:true});throw error;}
}
function leaveFriend(){
 ++friendAttempt;
 if(!current)return;
 if(actionFriend){actionFriend.closeActionFriend(true);void navigate(current.game,null,{force:true});}
 else if(raceFriend){raceFriend.closeRaceFriend();raceFriend=null;}
 else current.module.leaveFriend?.();
 setFriendRoom(null);setFriendStatus('');
}
initFriendUI({currentGame:()=>current?.game||requested.split('?')[0]||'snake',enter:enterFriend,leave:leaveFriend});
window.addEventListener('glimmer-friend-leave',leaveFriend);
openLocation();
if(providers.rooms)fetch('/api/providers',{signal:AbortSignal.timeout(3500)}).then(r=>r.json()).then(v=>{
 if(v.arena){providers={...providers,...v};current?.module.setProviders?.(providers);}
}).catch(()=>{});
