import test from 'node:test';
import assert from 'node:assert/strict';
import {createInk,paintInk,recentInkReclaims,inkFingerprint,inkCell,RECLAIM_TICKS} from '../src/ink.mjs';
import {friendActionView} from '../src/friend-action.mjs';
import {arcadeSounds} from '../web/arcade-view.mjs';

test('夺地亮边按实际出手人归属，两席可从同一房间快照看见各自贡献',()=>{
 const s=createInk(),room={state:s,game:'ink'},x=186,y=270,cell=inkCell(x,y);
 friendActionView(room);
 paintInk(s,x,y,5,1,s.players[4]);
 assert.deepEqual(recentInkReclaims(s,4),[],'涂上空地不算夺回');
 paintInk(s,x,y,5,0,s.players[0]);
 assert.deepEqual(friendActionView(room).reclaims,[[cell],[]]);
 paintInk(s,x,y,5,1,s.players[4]);
 assert.deepEqual(friendActionView(room).reclaims,[[],[cell]]);
 paintInk(s,x,y,5,0,s.players[1]);
 assert.deepEqual(friendActionView(room).reclaims,[[],[]],'队友夺回不显示为自己的功劳');
 paintInk(s,x,y,5,1,s.players[4]);
 s.tick+=RECLAIM_TICKS;
 const hash=inkFingerprint(s);
 assert.deepEqual(friendActionView(room).reclaims,[[],[]]);
 assert.equal(inkFingerprint(s),hash,'临时反馈不写进录像校验');
});

test('重复快照不重播吃食和击球，技能音取自实际触球结果',()=>{
 const before={tick:10,game:'pong',hits:9,score:[0,0]};
 const after={...before,tick:11,hits:10,lastHit:{kind:'spin'}};
 assert.deepEqual(arcadeSounds(before,after),['pong-hit-spin']);
 assert.deepEqual(arcadeSounds(after,after),[]);
 const snake={tick:10,game:'snake',score:[0,0]};
 assert.deepEqual(arcadeSounds(snake,{...snake,tick:11,score:[0,1]}),['snake-eat-orange']);
});
