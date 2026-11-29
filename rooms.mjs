import {beginStrategy,advanceStrategy,sealStrategy} from './src/strategy.mjs';
import {cardView,validateDeck,STARTERS} from './src/cards.mjs';
import {chessPlan,chooseChessLoot,friendChessView} from './src/chess.mjs';
import {chessView} from './src/chess-v1.mjs';
import {cardPresentation} from './src/card-events.mjs';
const randomHex=size=>Array.from(crypto.getRandomValues(new Uint8Array(size)),b=>b.toString(16).padStart(2,'0')).join('');
const token=()=>randomHex(24);
function randomInt(limit){
 const cutoff=Math.floor(0x100000000/limit)*limit;
 const value=new Uint32Array(1);
 do{crypto.getRandomValues(value);}while(value[0]>=cutoff);
 return value[0]%limit;
}
function config(value){const faction=value?.faction||'W',deck=value?.deck||STARTERS[faction];if(!validateDeck(faction,deck))throw Error('卡组无效');return {faction,deck};}
export class RoomStore {
 constructor(){this.rooms=new Map();}
 expireIdleRooms(){
  const now=Date.now();
  for(const [id,room] of this.rooms){
   const ttl=room.named && !room.match ? 2*60_000 : 6*3600_000;
   if(now-room.touched>ttl)this.rooms.delete(id);
  }
 }
 create(game,settings){
  if(!['cards','chess'].includes(game))throw Error('房间游戏无效');
  this.expireIdleRooms();
  let code;
  do{
   code=game==='cards'?String(randomInt(1_000_000)).padStart(6,'0'):randomHex(3).toUpperCase();
  }while(this.rooms.has(code));
  return this.openRoom(code,game,settings,token(),false);
 }
 openRoom(code,game,settings,seatToken,named){
  if(this.rooms.size>=50)throw Error('房间已满，请稍后重试');
  const cfg=game==='cards'?config(settings):{};
  this.rooms.set(code,{
   game,named,touched:Date.now(),tokens:[seatToken],configs:[cfg],match:null,
   deadline:null,seatSeq:[0,0],phaseSeq:0,recent:[]
  });
  return {code,token:seatToken,actor:0};
 }
 matchCards(code,settings,seatToken){return this.matchFriends('cards',code,settings,seatToken);}
 matchFriends(game,code,settings,seatToken){
  if(!['cards','chess'].includes(game))throw Error('房间游戏无效');
  if(typeof code!=='string'||!/^\d{6}$/.test(code))throw Error('请输入六位数字房号');
  if(typeof seatToken!=='string'||!/^[a-f0-9]{48}$/.test(seatToken))throw Error('房间凭据无效');
  this.expireIdleRooms();
  const room=this.rooms.get(code);
  if(!room)return this.openRoom(code,game,settings,seatToken,true);
  if(room.game!==game)throw Error('这个房号已被使用');
  const actor=room.tokens.indexOf(seatToken);
  if(actor!==-1)return {code,token:seatToken,actor};
  return this.join(code,{...settings,game},seatToken);
 }
 join(code,settings,seatToken=token()){
  const r=this.rooms.get(code);
  if(!r||r.tokens.length!==1)throw Error('房间不存在或已经满员');
  if(settings?.game&&settings.game!==r.game)throw Error('请先切换到房间对应的游戏再加入');
  const cfg=r.game==='cards'?config(settings):{};
  const configs=[...r.configs,cfg];
  const league=r.named&&r.game==='chess';
  const format=league?'glimmer-5':r.named?'glimmer-4':r.game==='chess'?'glimmer-1':'glimmer-3';
  const match=beginStrategy(r.game,randomInt(0x100000000),league?{friendLeague:true}:configs,format);
  r.tokens.push(seatToken);
  r.configs=configs;
  r.match=match;
  if(league)this.prepareLeague(r);
  r.touched=Date.now();
  r.deadline=r.touched+(r.game==='cards'?60000:45000);
  return {code,token:seatToken,actor:1};
 }
 get(code,auth){
  const r=this.rooms.get(code);
  if(!r)throw Error('房间已关闭');
  if(typeof auth!=='string')throw Error('房间凭据无效');
  const actor=r.tokens.indexOf(auth);
  if(actor<0)throw Error('房间凭据无效');
  return {r,actor};
 }
 leave(code,auth){
  const {r,actor}=this.get(code,auth);
  if(!r.match||r.match.state.winner===null)this.rooms.delete(code);
  else{
   r.tokens[actor]=null;
   if(r.tokens.every(t=>t===null))this.rooms.delete(code);
  }
  return {left:true};
 }
 advance(r,actor,action){
  const s=advanceStrategy(r.match,actor,action);
  if(r.game==='cards'){const cue=cardPresentation(s);if(cue){r.recent.push({cue,views:[cardView(s,0),cardView(s,1)]});r.recent=r.recent.slice(-24);}}
  return s;
 }
 prepareLeague(r){
  const s=r.match.state;
  if(s.phase!=='prep')return;
  for(let seat=2;seat<8;seat++)if(s.players[seat].hp>0&&!s.players[seat].ready)
   for(const action of chessPlan(r.match.state,seat))advanceStrategy(r.match,seat,action);
 }
 roundDuration(r){
  const s=r.match.state;
  if(r.game==='cards')return 60000;
  if(!s.friendLeague)return s.phase==='battle'?Math.max(1000,s.battle.ticks*100):45000;
  if(s.phase==='battle')return Math.max(1500,Math.max(s.battle.ticks,s.guestBattle.ticks)*50+1200);
  return s.round===1?45000:30000;
 }
 tick(r){
  if(r.paused||!r.match||r.match.state.winner!==null||Date.now()<r.deadline)return;
  const s=r.match.state;
  if(r.game==='chess'){
   if(s.phase==='battle'){
    advanceStrategy(r.match,-1,{type:'advance'});
    if(s.friendLeague)this.prepareLeague(r);
   }else for(const a of [0,1])if(!r.match.state.players[a].ready){
    if(s.friendLeague&&r.match.state.players[a].loot)advanceStrategy(r.match,a,{type:'loot',slot:chooseChessLoot(r.match.state,a).slot});
    advanceStrategy(r.match,a,{type:'ready'});
   }
   r.phaseSeq=r.match.state.seq;r.deadline=Date.now()+this.roundDuration(r);return;
  }
  if(s.phase==='mulligan'){for(const a of [0,1])if(!r.match.state.kept[a])this.advance(r,a,{type:'mulligan',replace:[]});}
  else this.advance(r,s.turn,{id:'end'});
  if(s.phase!==r.match.state.phase)r.phaseSeq=r.match.state.seq;r.deadline=Date.now()+60000;
 }
 view(code,auth){const {r,actor}=this.get(code,auth);this.tick(r);r.touched=Date.now();return {code,actor,game:r.game,waiting:!r.match,state:r.match?(r.game==='cards'?cardView:r.match.state.friendLeague?friendChessView:chessView)(r.match.state,actor):null,...(r.game==='cards'?{presentations:r.recent.map(x=>({cue:x.cue,state:x.views[actor]}))}:{}),deadline:r.deadline,now:Date.now()};}
 act(code,auth,seq,action){const {r,actor}=this.get(code,auth);this.tick(r);if(!r.match)throw Error('等待另一位玩家');
  const before=r.match.state,independent=r.game==='chess'&&before.phase==='prep'||r.game==='cards'&&before.phase==='mulligan';
  // Concurrent shop operations and mulligans touch separate seats. An old own
  // action or previous phase still cannot be submitted twice.
  if(seq!==before.seq&&!(independent&&Number.isInteger(seq)&&seq>=Math.max(r.seatSeq[actor],r.phaseSeq)&&seq<before.seq))throw Error('局面已经更新，请重试');
  this.advance(r,actor,action);r.seatSeq[actor]=r.match.state.seq;if(before.phase!==r.match.state.phase)r.phaseSeq=r.match.state.seq;
  if(before.turn!==r.match.state.turn||before.phase!==r.match.state.phase)r.deadline=Date.now()+this.roundDuration(r);r.touched=Date.now();return this.view(code,auth);
 }
 replay(code,auth){const {r}=this.get(code,auth);if(!r.match||r.match.state.winner===null)throw Error('对局结束后才能导出包含双方手牌的回放');return sealStrategy(r.match);}
}
