import test from 'node:test';
import assert from 'node:assert/strict';
import {runnerRow,createRunner,stepRunner,sealRunner,replayRunner} from '../src/runner.mjs';
import {postalRoute,postalParams,readPostalChallenge} from '../web/runner-records.mjs';

const coast=['huandao','boardwalk','shanhai'];
function phrase(world,firstRow,seed){
 return Array.from({length:8},(_,i)=>runnerRow(seed,firstRow+i,5,world)).map(row=>{
  assert.ok(row.obstacles.every(o=>o.lane!==row.safe));
  assert.ok(row.coins.filter(coin=>!coin.bonus).every(coin=>coin.lane===row.safe));
  return row.obstacles.map(o=>o.kind+o.lane).join(',');
 }).join('|');
}
test('the three coastal districts have distinct routes; another circuit changes the obstacle sequence',()=>{
 for(const seed of [0,17,41003]){
  assert.equal(new Set(coast.map(world=>phrase(world,0,seed))).size,3);
  for(const world of coast)assert.notEqual(phrase(world,8,seed),phrase(world,80,seed));
 }
});
test('coastal starts seal their actual route and reproduce the same run',()=>{
 for(const scenery of coast){
  let state=createRunner({seed:17,scenery});
  while(state.phase!=='finished')state=stepRunner(state);
  const record=sealRunner({seed:17},[],state);
  assert.equal(record.options.scenery,scenery);assert.deepEqual(replayRunner(record),state);
 }
});
test('historical daily links retain their six starting worlds, seed, version and score',()=>{
 const mark={distance:104,score:119};
 for(const [day,seed,scenery] of [['2026-11-29',3183101112,'station'],['2026-11-28',3199878731,'snow']]){
  const params=postalParams(day,mark,4);assert.equal(params.get('v'),'4');
  assert.deepEqual(readPostalChallenge(params),{day,mark});
  assert.deepEqual(postalRoute(day,4),{seed,scenery,rules:4,difficulty:'standard'});
  assert.equal(postalRoute(day).rules,5);assert.notEqual(postalRoute(day).seed,seed);
 }
});
