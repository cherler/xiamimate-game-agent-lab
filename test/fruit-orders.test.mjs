import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,beginSlice,cut,finishSlice,newRound} from '../src/fruit.mjs';

const fruit=(kind,x,golden=false)=>({kind,x,y:200,radius:12,golden});
const left={x:0,y:200},right={x:350,y:200};
function swipe(round,kinds,{reverse=false,stroke=beginSlice(),golden=false}={}){
  round.fruit=kinds.map((k,i)=>fruit(k,80+i*70,golden));
  cut(round,stroke,reverse?right:left,reverse?left:right);
  return stroke;
}
test('a ticket reads the direction of the blade, survives separate strokes, and starts its next recipe only once',()=>{
  const r=newRound(17,'orders'),[a,b]=r.order.kinds;
  swipe(r,[a,b],{reverse:true});assert.equal(r.served,0);assert.equal(r.order.filled,1);
  swipe(r,[(a+1)%4===b?(a+2)%4:(a+1)%4]);assert.equal(r.order.filled,0);
  swipe(r,[a]);const ending=swipe(r,[b]);assert.equal(r.served,1);assert.equal(r.score,13);
  assert.ok(r.order.pair);swipe(r,r.order.kinds,{stroke:ending});assert.equal(finishSlice(r,ending),false);
});
test('a two-fruit ticket pays on release, with no extra ingredient and no second payout',()=>{
  const r=newRound(294,'orders');swipe(r,r.order.kinds);
  const [a,b]=r.order.kinds,other=[0,1,2,3].find(k=>k!==a&&k!==b);
  for(const bad of [[a],[b],[a,a],[a,b,other]]){
    assert.equal(finishSlice(r,swipe(r,bad)),false);
  }
  const before=r.score,stroke=swipe(r,[b,a]);
  assert.equal(r.served,1);assert.equal(finishSlice(r,stroke),true);
  assert.equal(r.score-before,14);assert.equal(finishSlice(r,stroke),false);
  assert.equal(r.served,2);assert.equal(r.order.kinds.length,3);
});
test('three deliveries earn one harvest crate with escalating rewards for a single stroke',()=>{
  const r=newRound(687,'orders');
  for(let i=0;i<3;i++){const stroke=swipe(r,r.order.kinds);finishSlice(r,stroke);}
  assert.equal(r.served,3);advance(r,.01);
  assert.equal(r.fruit.length,5);assert.ok(r.fruit.every(f=>f.golden));assert.equal(r.harvestDue,false);
  const before=r.score,stroke=swipe(r,r.fruit.map(f=>f.kind),{golden:true});
  assert.equal(r.score-before,20);assert.equal(stroke.harvestHits,5);assert.equal(r.served,3);
  finishSlice(r,stroke);while(r.wave<2)advance(r,1/30);
  assert.ok(r.fruit.every(f=>!f.golden));assert.ok(r.order.kinds.every(k=>r.fruit.some(f=>f.kind===k)));
});
test('regular crates offer every requested ingredient and put both double-cut fruits side by side',()=>{
  for(let seed=0;seed<30;seed++){
    const r=newRound(seed,'orders');advance(r,.001);
    assert.ok(r.order.kinds.every(k=>r.fruit.some(f=>f.kind===k)));
    swipe(r,r.order.kinds);while(r.wave<2)advance(r,1/30);
    const [a,b]=r.order.kinds,slots=r.fruit.map(f=>f.kind);
    assert.equal(Math.abs(slots.indexOf(a)-slots.indexOf(b)),1);
  }
});
