import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 createInk, beginInk, stepInk, groundAt, replayInk, advanceInk, sealInk, upgradeInkMatch,
} from '../src/ink.mjs';

function solo(version = 2) {
 const state = createInk({}, version);
 for (const player of state.players.slice(1)) player.respawn = 10000;
 return state;
}

test('转动喷口当帧涂地与命中，碰到掩体即收住', () => {
 const s = solo();
 const me = s.players[0], target = s.players[4];
 Object.assign(me,{x:100,y:270});
 Object.assign(target,{x:240,y:270,shield:0,respawn:0});
 target.ai.action={x:0,y:0,angle:0,fire:false,dive:false};
 stepInk(s,{angle:0,fire:true});
 assert.equal(s.shots.length,0);
 assert.ok(target.hp<100);
 assert.ok(s.jets[0].lanes[1].x<target.x);
 for(let x=110;x<220;x+=12) assert.equal(groundAt(s,x,270),1);
 stepInk(s,{angle:-Math.PI/2,fire:true});
 assert.ok(s.jets[0].lanes[1].y<100);
 assert.equal(groundAt(s,100,155),1);

 const wall = solo();
 Object.assign(wall.players[0],{x:185,y:108});
 Object.assign(wall.players[4],{x:344,y:108,shield:0,respawn:0});
 wall.players[4].ai.action={x:0,y:0,angle:0,fire:false,dive:false};
 stepInk(wall,{angle:0,fire:true});
 assert.ok(wall.jets[0].lanes.every(end=>end.x<=216));
 assert.equal(groundAt(wall,335,108),0);
 assert.equal(wall.players[4].hp,100);
});

test('持续按住喷射经历宽流、细流与恢复，潜行时停喷', () => {
 const s = solo(), player = s.players[0];
 const transitions = [];
 let length = 0;
 for(let tick=0;tick<415;tick++){
  stepInk(s,{angle:0,fire:true});
  const jet = s.jets[0];
  assert.ok(jet,'墨量耗尽也应有墨流');
  if(transitions.at(-1)!==player.refilling){
   transitions.push(player.refilling);
   const reach = jet.lanes[1].x - jet.x;
   if(player.refilling) assert.ok(reach<length*.8);
   length=reach;
  }
 }
 assert.deepEqual(transitions,[false,true,false]);
 stepInk(s,{dive:true});
 assert.equal(s.jets[0],null);
 assert.equal(player.swimming,true);
 stepInk(s,{fire:true});
 assert.ok(s.jets[0]);
});

test('新版步行、潜行均提速，旧记录原地升级后可续玩及回放', () => {
 for(const diving of [false,true]){
  const distances = [1,2].map(version=>{
   const s=solo(version), p=s.players[0], start=p.y;
   for(let tick=0;tick<8;tick++)stepInk(s,{y:1,dive:diving});
   return p.y-start;
  });
  assert.ok(distances[1]>distances[0]*1.4);
 }
 const original=JSON.parse(readFileSync(new URL('fixtures/ink-1-cross-runtime.json',import.meta.url)));
 const state=replayInk(original);
 const players=state.players.map(({hp,ink,x,y})=>({hp,ink,x,y}));
 const match={state,record:structuredClone(original)};
 assert.equal(upgradeInkMatch(match),true);
 assert.equal(upgradeInkMatch(match),false);
 assert.deepEqual(state.players.map(({hp,ink,x,y})=>({hp,ink,x,y})),players);
 assert.deepEqual(replayInk(sealInk(match)),state);
 assert.equal(replayInk(original).version,1);
 for(let i=0;i<25;i++)advanceInk(match,{x:1,angle:.2,fire:true});
 assert.deepEqual(replayInk(sealInk(match)),match.state);
 assert.equal(beginInk().record.format,'ink-2');
});
