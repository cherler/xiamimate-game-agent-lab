import test from 'node:test';
import assert from 'node:assert/strict';
import {PeerStrategyRooms} from '../web/peer-strategy-room.mjs';
import {ChessFriend} from '../web/chess-friend.mjs';
import {RoomStore} from '../rooms.mjs';
import {beginStrategy,advanceStrategy,sealStrategy,replayStrategy} from '../src/strategy.mjs';
import {chessPlan,friendChessView} from '../src/chess.mjs';

const code='039614',hostToken='a'.repeat(48),guestToken='b'.repeat(48);
function tabStorage(){
 const map=new Map();
 return {getItem:key=>map.get(key)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
function network(){
 let host,guest;
 return async config=>{
  const actor=config.actor??(host?1:0);
  if(actor===0){
   host=config;config.onStatus('waiting');
   return {actor,request:(method,body)=>config.handleRequest({actor,token:config.token,method,body}),
    close:permanent=>{host=null;guest?.onStatus(permanent?'closed':'reconnecting');}};
  }
  if(!host)throw Error('房主不在线');
  if(host.guestToken && host.guestToken!==config.token)throw Error('房间已满');
  guest=config;host.onGuestToken(config.token);host.onStatus('connected');guest.onStatus('connected');
  return {actor,request:(method,body)=>host.handleRequest({actor,token:config.token,method,body}),
   close:permanent=>{guest=null;host?.onStatus(permanent?'closed':'reconnecting');}};
 };
}
test('两端牌局保密视图、暂停时钟及房主和来客刷新续局',async()=>{
 const open=network(),persistHost=tabStorage(),persistGuest=tabStorage();
 let host=new PeerStrategyRooms({open,storage:persistHost}),guest=new PeerStrategyRooms({open,storage:persistGuest});
 const h=await host.matchFriend(code,{faction:'F'},hostToken);
 host.roomState(host.current).touched=0; // A sleeping host still owns its seat.
 const g=await guest.matchFriend(code,{faction:'S'},guestToken);
 assert.deepEqual([h.actor,g.actor],[0,1]);
 const old=await host.request(h,'view');
 assert.ok(old.state.players[1].hand.every(x=>x.cardId===null));
 const theirs=await guest.request(g,'view');
 assert.ok(theirs.state.players[0].hand.every(x=>x.cardId===null));
 assert.ok(theirs.state.players[1].hand.every(x=>x.cardId));
 await host.request(h,'action',{seq:0,action:{type:'mulligan',replace:[]}});
 await guest.request(g,'action',{seq:0,action:{type:'mulligan',replace:[]}});
 guest.disconnect();
 const paused=await host.request(h,'view');
 assert.equal(paused.paused,true);
 assert.throws(()=>host.request(h,'action',{seq:paused.state.seq,action:{id:'end'}}),/重新连接/);
 host.disconnect();
 host=new PeerStrategyRooms({open,storage:persistHost});
 guest=new PeerStrategyRooms({open,storage:persistGuest});
 await host.resume(h);await guest.resume(g);
 const resumed=await guest.request(g,'view');
 assert.equal(resumed.paused,false);
 assert.equal(resumed.state.phase,'play');
 assert.equal(resumed.state.seq,paused.state.seq);
 const turn=await (resumed.state.turn?guest.request(g,'action',{seq:resumed.state.seq,action:{id:'end'}}):
  host.request(h,'action',{seq:resumed.state.seq,action:{id:'end'}}));
 assert.notEqual(turn.state.turn,resumed.state.turn);
 await guest.request(g,'leave',{});
 assert.throws(()=>host.request(h,'view'),/房间已关闭/);
 host.disconnect(true);guest.disconnect(true);
});
test('好友棋阵是八人联赛，只有六个算法席位，各自看见自己的商店及战场',()=>{
 const store=new RoomStore();
 store.matchFriends('chess',code,{},hostToken);
 store.matchFriends('chess',code,{},guestToken);
 const room=store.get(code,hostToken).r,s=room.match.state;
 assert.equal(s.version,4);assert.equal(s.friendLeague,true);assert.equal(s.players.length,8);
 assert.deepEqual(s.players.map(p=>p.ready),[false,false,true,true,true,true,true,true]);
 for(const [seat,token] of [[0,hostToken],[1,guestToken]]){
  const own=store.view(code,token).state;
  assert.equal(own.seed,undefined);assert.equal(own.pool,undefined);
  assert.deepEqual(own.players[0].shop,s.players[seat].shop);
  assert.ok(own.players.slice(1).every(p=>p.shop===undefined));
  const slot=own.players[0].shop.findIndex(Boolean);
  const purchase=store.act(code,token,own.seq,{type:'buy',slot}).state;
  store.act(code,token,purchase.seq,{type:'move',uid:purchase.players[0].units[0].uid,cell:35});
 }
 store.act(code,hostToken,room.match.state.seq,{type:'ready'});
 store.act(code,guestToken,room.match.state.seq,{type:'ready'});
 const hostBattle=store.view(code,hostToken).state.battle,guestBattle=store.view(code,guestToken).state.battle;
 assert.equal(hostBattle.pve,true);assert.equal(guestBattle.pve,true);
 assert.notEqual(hostBattle.home[0].uid,guestBattle.home[0].uid);
 assert.equal(guestBattle.home[0].uid,room.match.state.players[1].units[0].uid);
 room.deadline=0;
 const next=store.view(code,guestToken).state;
 assert.equal(next.round,2);
 assert.equal(next.lastBattle.opponent,-1);
 assert.ok(next.players.slice(2).every(p=>p.ready));
});
test('好友棋阵双方战况和结算可从同一记录重演',()=>{
 const m=beginStrategy('chess',3271,{friendLeague:true});
 let faced=false;
 while(m.state.winner===null){
  for(let i=0;i<8&&m.state.phase==='prep';i++)if(m.state.players[i].hp>0&&!m.state.players[i].ready)
   for(const action of chessPlan(m.state,i))advanceStrategy(m,i,action);
  assert.equal(m.state.phase,'battle');
  const a=friendChessView(m.state,0).battle,b=friendChessView(m.state,1).battle;
  if(a.opponent===1){
   assert.equal(b.opponent,1);
   assert.equal(a.winner===-1?-1:1-a.winner,b.winner);
   assert.deepEqual(a.damage,[...b.damage].reverse());
   faced=true;
  }
  advanceStrategy(m,-1,{type:'advance'});
 }
 assert.equal(faced,true);
 const record=sealStrategy(m);
 assert.deepEqual(replayStrategy(record),m.state);
 assert.ok([-1,0,1].includes(m.state.winner));
});

test('客席刷新时棋局序号未变，重连后仍要恢复房主的布阵与开战按钮',()=>{
 const availability=[];
 const ui=new ChessFriend(()=>availability.push(ui.canMove()));
 ui.status='connected';
 ui.receive({state:{seq:7,phase:'prep',players:[{ready:false}]},deadline:100,now:0,paused:false});
 ui.receive({unchanged:true,seq:7,deadline:100,now:1,paused:true});
 ui.receive({unchanged:true,seq:7,deadline:101,now:2,paused:false});
 assert.deepEqual(availability,[true,false,true]);
});
