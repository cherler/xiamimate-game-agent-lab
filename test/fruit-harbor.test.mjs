import test from 'node:test';
import assert from 'node:assert/strict';
import {advance, beginSlice, cut, newRound, DURATION, meetsSlice} from '../src/fruit.mjs';
import {starter, delivery, placementError, footprint, encodePlan, decodePlan, partAt} from '../src/harbor.mjs';
import {projection, screenCell, pickCell} from '../web/harbor-art.mjs';

test('a swipe can cut between pointer samples, while holding still does not cut',()=>{
  const f={kind:0,x:120,y:120,radius:20};
  assert.equal(meetsSlice(f,{x:12,y:119},{x:250,y:119}),true);
  assert.equal(meetsSlice(f,{x:12,y:119},{x:50,y:119}),false);
  assert.equal(meetsSlice(f,{x:120,y:120},{x:120,y:120}),false);
});
test('three distinct fruit in one gesture award one drink, and a new gesture starts fresh',()=>{
  const r=newRound(2);
  r.fruit=[0,0,1,2,3].map((kind,i)=>({kind,x:30*i+15,y:70,radius:6}));
  const stroke=beginSlice();
  cut(r,stroke,{x:0,y:70},{x:85,y:70});assert.equal(r.score,3);
  cut(r,stroke,{x:85,y:70},{x:150,y:70});assert.deepEqual([r.cuts,r.drinks,r.score],[5,1,10]);
  r.fruit.push({kind:2,x:151,y:70,radius:6});
  cut(r,beginSlice(),{x:145,y:70},{x:160,y:70});assert.equal(r.score,11);
});
test('first launch puts a three-colour sweep within reach before 30 seconds end the round',()=>{
  for(const seed of [2,7,42,2048]){
    const round=newRound(seed);
    for(let n=0;n<72;n++)advance(round,1/60);
    const [a,b,c]=round.fruit;
    assert.ok(a&&b&&c&&a.y>60&&c.y<330);
    const hits=cut(round,beginSlice(),{x:a.x-15,y:a.y},{x:c.x+15,y:c.y});
    assert.equal(hits.length,3);
    while(!round.finished)advance(round,1/30);
    assert.equal(round.elapsed,DURATION);
    const score=round.score;assert.deepEqual(cut(round,beginSlice(),a,c),[]);assert.equal(round.score,score);
  }
});
const bridge={type:'bridge',x:3,y:2,r:0};
test('courier stops at the first gap and crosses both cells of a completed bridge',()=>{
  const initial=starter(),stopped=delivery(initial);
  assert.equal(stopped.arrived,false);assert.deepEqual(stopped.path.at(-1),{x:2,y:2});assert.deepEqual(stopped.gap,{x:3,y:2});
  const connected=[...initial,bridge];assert.equal(placementError(initial,bridge),'');
  assert.deepEqual(delivery(connected).path.map(p=>[p.x,p.y]),[0,1,2,3,4,5,6].map(x=>[x,2]));
  assert.equal(delivery(connected).arrived,true);
  assert.equal(partAt(connected,4,2),connected.length-1);
  assert.equal(delivery(connected.map((p,i)=>i===1?{...p,r:1}:p)).arrived,false);
});
test('alternate routes work, bends must face a matching road and scenic pieces do not connect',()=>{
  const p=(type,x,y,r=0)=>({type,x,y,r});
  const island=[p('road',1,2),p('bend',2,2,2),p('bend',2,1,0),p('bridge',3,1),
    p('bend',5,1,1),p('bend',5,2,3)];
  assert.equal(delivery(island).arrived,true);
  assert.equal(delivery(island.map((p,i)=>i===2?{...p,type:'booth'}:p)).arrived,false);
  assert.equal(delivery(island.map((p,i)=>i===2?{...p,r:2}:p)).arrived,false);
});
test('all cells of a part respect terrain, fixed landmarks, edges and occupied neighbors',()=>{
  assert.deepEqual(footprint(bridge),[{x:3,y:2},{x:4,y:2}]);
  const plan=[...starter(),bridge],i=plan.length-1;
  assert.ok(placementError(plan,{...bridge,r:2},i));
  assert.equal(placementError(plan,{...bridge,x:4,r:2},i),'');
  for(const p of [{...bridge,y:5},{...bridge,x:2},{...bridge,r:9},{type:'road',x:3,y:2,r:0},{type:'tree',x:6,y:2,r:0},bridge])assert.ok(placementError(plan,p));
});
test('blueprints round-trip untouched and reject malformed, overlapping and oversized inputs',()=>{
  for(const plan of [[],starter(),[...starter(),bridge]])assert.deepEqual(decodePlan(encodePlan(plan)),plan);
  for(const code of [null,'','2','10&56','19000','111001100','1'+'9999'.repeat(80),'10700'])assert.equal(decodePlan(code),null);
});
test('every harbor square can be picked in tall, landscape and desktop projections',()=>{
  for(const [w,h] of [[330,540],[390,500],[644,303],[750,300]]){
    const view=projection(w,h);
    for(let x=0;x<7;x++)for(let y=0;y<5;y++){
      const p=screenCell(view,x,y);
      assert.ok(p.x>0&&p.x<w&&p.y>0&&p.y<h);
      assert.deepEqual(pickCell(view,p.x,p.y),{x,y});
    }
  }
});
