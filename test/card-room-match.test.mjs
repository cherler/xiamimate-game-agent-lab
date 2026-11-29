import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomStore } from '../rooms.mjs';

const hostKey = 'a'.repeat(48);
const peerKey = 'b'.repeat(48);
const outsider = 'c'.repeat(48);
const settings = { faction: 'W' };

test('同一六位号自动建房及匹配；重复请求只恢复自己的席位', () => {
  const store = new RoomStore();
  const host = store.matchCards('001029', settings, hostKey);
  assert.equal(host.actor, 0);
  assert.deepEqual(store.matchCards(host.code, settings, hostKey), host);
  assert.equal(store.view(host.code, hostKey).waiting, true);
  const peer = store.matchCards(host.code, {faction:'F'}, peerKey);
  assert.equal(peer.actor, 1);
  assert.deepEqual(store.matchCards(host.code, settings, peerKey), peer);
  const own = store.view(host.code, hostKey).state;
  const theirs = store.view(peer.code, peerKey).state;
  assert.equal(own.version, 4);
  assert.ok(own.players[1].hand.every(c=>c.cardId===null));
  assert.ok(theirs.players[0].hand.every(c=>c.cardId===null));
  assert.throws(()=>store.matchCards(host.code, settings, outsider));
  assert.throws(()=>store.act(host.code, outsider, own.seq, {id:'end'}));
  assert.throws(()=>store.leave(host.code, outsider));
  const room=store.get(host.code,hostKey).r;
  store.act(host.code,hostKey,own.seq,{type:'mulligan',replace:[]});
  store.act(host.code,peerKey,theirs.seq,{type:'mulligan',replace:[]});
  const turn=room.match.state.turn;
  assert.throws(()=>store.act(host.code,room.tokens[1-turn],room.match.state.seq,{id:'end'}));
  store.act(host.code,room.tokens[turn],room.match.state.seq,{id:'end'});
  assert.equal(store.view(host.code,room.tokens[1-turn]).state.turn,1-turn);
  store.leave(host.code,hostKey);
  assert.throws(()=>store.view(peer.code,peerKey),/房间已关闭/);
  assert.equal(store.matchCards(host.code, settings, outsider).actor, 0);
});

test('取消等待和过期的房号均可重用，无效卡组不占席', () => {
  const store=new RoomStore();
  assert.throws(()=>store.matchCards('1234',settings,hostKey));
  assert.throws(()=>store.matchCards('123456',settings,''));
  const host=store.matchCards('123456',settings,hostKey);
  assert.throws(()=>store.matchCards(host.code,{deck:[]},peerKey));
  assert.equal(store.view(host.code,hostKey).waiting,true);
  store.leave(host.code,hostKey);
  assert.equal(store.matchCards(host.code,settings,peerKey).actor,0);
  store.get(host.code,peerKey).r.touched=0;
  assert.equal(store.matchCards(host.code,settings,hostKey).actor,0);
});
