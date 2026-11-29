const names={snake:'双蛇争食',pong:'乒乓球',cards:'微光牌局',chess:'微光棋阵',kart:'微光漂移',dance:'微光舞台',runner:'微光疾行',ink:'微光喷射'};
let currentRoom=null;
export function setFriendStatus(text='') {
 const node=document.getElementById('friend-status');
 if(node){node.textContent=text;node.hidden=!text;}
}
export function setFriendRoom(info) {
 currentRoom=info;
 document.querySelectorAll('[data-friend-open]').forEach(b=>b.textContent=info?.code||'好友');
}
export function initFriendUI({currentGame,enter,leave}) {
 if(!location.protocol.startsWith('http')||typeof RTCPeerConnection==='undefined')return;
 const modal=document.createElement('dialog');
 modal.id='friend-dialog';modal.className='friend-dialog';
 modal.innerHTML='<form id="friend-form"><div class="friend-heading"><strong id="friend-title">好友对战</strong><button type="button" id="friend-dismiss" aria-label="关闭">×</button></div><label for="friend-room-code">两人输入同一房号</label><input id="friend-room-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="off" placeholder="六位数字"><p id="friend-error" role="status"></p><div class="friend-buttons"><button type="button" id="friend-random">换个房号</button><button type="submit" id="friend-enter" class="primary">进入房间</button><button type="button" id="friend-exit" hidden>退出房间</button></div></form>';
 document.body.append(modal);
 const status=document.createElement('div');status.id='friend-status';status.setAttribute('role','status');status.hidden=true;document.body.append(status);
 const $=id=>document.getElementById(id);
 const code=$('friend-room-code'),error=$('friend-error'),submit=$('friend-enter');
 let pending=false,attempt=0;
 const random=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1_000_000).padStart(6,'0');
 function open(){
  window.dispatchEvent(new Event('glimmer-screen-pause'));
  $('friend-title').textContent=names[currentGame()]+' · 好友对战';
  code.value=currentRoom?.code||random();code.disabled=!!currentRoom;
  $('friend-exit').hidden=!currentRoom;submit.hidden=!!currentRoom;
  $('friend-random').hidden=!!currentRoom;error.textContent='';
  modal.showModal();code.focus();code.select();
 }
 for(const id of ['play-settings','screen-menu']){
  const anchor=$(id);if(!anchor)continue;
  const b=document.createElement('button');b.type='button';b.className='quiet';b.dataset.friendOpen='';b.textContent='好友';b.onclick=open;
  anchor.before(b);
 }
 function sync(){document.querySelectorAll('[data-friend-open]').forEach(b=>b.hidden=!names[currentGame()]);}
 const nav=document.querySelector('.switcher');
 new MutationObserver(sync).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});sync();
 $('friend-random').onclick=()=>{code.value=random();code.focus();code.select();};
 $('friend-dismiss').onclick=()=>modal.close();
 modal.addEventListener('close',()=>{if(pending){attempt++;pending=false;submit.disabled=false;leave();}});
 $('friend-exit').onclick=()=>{modal.close();leave();setFriendRoom(null);setFriendStatus('');};
 $('friend-form').onsubmit=async event=>{
  event.preventDefault();if(pending)return;const value=code.value.trim();
  if(!/^\d{6}$/.test(value)){error.textContent='请输入六位数字';return;}
  pending=true;submit.disabled=true;error.textContent='正在连接…';
  const ticket=++attempt,game=currentGame();
  try{
   await enter(game,value);
   if(ticket!==attempt||!pending||currentGame()!==game)return;
   pending=false;setFriendRoom({game,code:value});modal.close();
  }catch(e){if(ticket===attempt)error.textContent=e.message;}
  finally{if(ticket===attempt){pending=false;submit.disabled=false;}}
 };
 window.addEventListener('glimmer-friend-status',event=>setFriendStatus(event.detail));
 window.addEventListener('glimmer-friend-room',event=>setFriendRoom(event.detail));
}
