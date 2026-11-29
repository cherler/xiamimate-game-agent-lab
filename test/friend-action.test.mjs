import test from 'node:test';
import assert from 'node:assert/strict';
import {createFriendAction,acceptFriendInput,readyFriendAction,stepFriendAction,pauseFriendAction,friendActionView} from '../src/friend-action.mjs';
function playing(game){
 const r=createFriendAction(game);
 readyFriendAction(r,0);assert.notEqual(r.phase,'countdown');
 readyFriendAction(r,1);assert.equal(r.phase,'countdown');r.phase='playing';
 return r;
}
test('双人方向独立，重复或旧局数据不会重复操作',()=>{
 const r=playing('snake');
 const packet=(input,seq=1)=>({epoch:r.epoch,input,seq});
 acceptFriendInput(r,0,packet('up'));acceptFriendInput(r,1,packet('down'));
 acceptFriendInput(r,0,packet('left')); // Duplicate sequence must not turn twice.
 acceptFriendInput(r,1,{...packet('left',2),epoch:'old'});
 stepFriendAction(r);
 assert.deepEqual(r.state.dirs,['up','down']);
 assert.deepEqual(r.queues,[[],[]]);
 pauseFriendAction(r);const tick=r.state.tick;stepFriendAction(r);assert.equal(r.state.tick,tick);
 assert.deepEqual(r.ready,[false,false]);
});
test('客席实际操控右拍，两边技能由同一局面结算',()=>{
 const r=playing('pong');r.state.serve=0;
 acceptFriendInput(r,0,{epoch:r.epoch,seq:1,input:{target:100,skill:'dash'}});
 acceptFriendInput(r,1,{epoch:r.epoch,seq:1,input:{target:500,skill:'dash'}});
 stepFriendAction(r);
 assert.ok(r.state.paddles[0]<300);assert.ok(r.state.paddles[1]>300);
 assert.ok(r.state.cooldowns.every(c=>c.dash>0));
 assert.deepEqual(friendActionView(r).inputSeq,[1,1]);
});
test('喷射两名真人各控一方，客席停止输入时不会被 AI 接管',()=>{
 const r=playing('ink');
 acceptFriendInput(r,0,{epoch:r.epoch,seq:1,input:{y:-1,angle:0,fire:true}});
 acceptFriendInput(r,1,{epoch:r.epoch,seq:1,input:{y:1,angle:Math.PI,fire:true}});
 const before=r.state.players.map(p=>({x:p.x,y:p.y}));
 for(let n=0;n<6;n++)stepFriendAction(r);
 assert.ok(r.state.players[0].y<before[0].y);
 assert.ok(r.state.players[4].y>before[4].y);
 assert.ok(r.state.jets[0]);assert.ok(r.state.jets[4]);
 acceptFriendInput(r,1,{epoch:r.epoch,seq:2,input:{angle:Math.PI,fire:false}});
 const position=r.state.players[4].y;
 for(let n=0;n<10;n++)stepFriendAction(r);
 assert.equal(r.state.players[4].y,position);assert.equal(r.state.jets[4],null);
});
