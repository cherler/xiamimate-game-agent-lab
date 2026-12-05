import test from 'node:test';
import assert from 'node:assert/strict';
import {HARBOR_LEVELS,harborLevel,firstEdition,teachesConnection} from '../src/harbor-levels.mjs';
import {delivery,decodePlan,encodePlan,ferryLanding,sameCell,harborServices} from '../src/harbor.mjs';
import {courierPose} from '../web/harbor-art.mjs';
import {harborSolutions,firstEditionSolutions,otherCoastRoutes} from './fixtures/harbor-post-routes.mjs';

const revised=HARBOR_LEVELS.filter(level=>level.edition===2);
test('the ordinary chapters include working false starts and still accept a complete legal construction on each island',()=>{
  assert.equal(new Set(revised.map(l=>l.chapter)).size,5);
  assert.equal(revised.length,17);
  let partial=0;
  for(const l of revised){
    const start=delivery(l.start,l),plan=harborSolutions[l.id-1];
    assert.equal(start.arrived,false,l.name);
    if(start.stampSteps.length)partial++;
    assert.ok(delivery(plan,l).arrived,l.name);assert.deepEqual(decodePlan(encodePlan(plan),l),plan);
    assert.equal(teachesConnection(l),false);
  }
  assert.equal(partial,11);
  for(const n of [1,8,15,22])assert.ok(teachesConnection(harborLevel(n)));
});
test('a bad sailing heads to a real quay, while both coasts in the next puzzle have distinct winning routes',()=>{
  const fork=harborLevel(9),wrongBoat=fork.start.find(p=>p.type==='ferry'),wrong=delivery(fork.start,fork);
  assert.deepEqual(ferryLanding(fork,wrongBoat),{x:4,y:3});assert.equal(wrong.sails.length,1);assert.equal(wrong.arrived,false);
  const good=delivery(harborSolutions[8],fork);
  assert.deepEqual(good.path[good.sails[0]+1],{x:1,y:0});
  const level=harborLevel(10),quays=new Set();
  for(const p of [harborSolutions[9],otherCoastRoutes[10]]){
    assert.deepEqual(decodePlan(encodePlan(p),level),p);
    const trip=delivery(p,level);assert.ok(trip.arrived);quays.add(trip.path[trip.sails[0]].y);
  }
  assert.deepEqual([...quays].sort(),[1,3]);
});
test('on the last sailing the old bridge placement delivers only the first stamp, and the closure is physical',()=>{
  const l=harborLevel(13),start=delivery(l.start,l);
  assert.equal(start.reason,'ferryEnded');assert.deepEqual(start.path.at(-1),{x:4,y:1});assert.equal(start.stampSteps.length,1);
  const alwaysOpen=delivery(l.start,{...l,timetable:null});assert.ok(alwaysOpen.arrived);assert.equal(alwaysOpen.sails.length,2);
  const good=delivery(harborSolutions[12],l),after=good.path.slice(good.stampSteps[0]+1);
  assert.ok(good.arrived);assert.ok(good.sails.every(i=>i<good.stampSteps[0]));
  assert.ok(after.some(t=>sameCell(t,{x:6,y:3})));
});
test('the garden requires relocating a dial and the clock street requires two distinct initial phases',()=>{
  const l=harborLevel(16),dial=l.start.find(p=>p.type==='dial');
  for(let r=0;r<4;r++)assert.equal(delivery(l.start.map(p=>p===dial?{...p,r}:p),l).arrived,false);
  const failed=delivery(l.start,l);assert.equal(failed.stampSteps.length,1);assert.equal(failed.reason,'dial');assert.deepEqual(failed.gap,{x:3,y:2});
  const clocks=harborLevel(18);
  for(let r=0;r<4;r++)assert.equal(delivery(clocks.start.map(p=>p.type==='dial'?{...p,r}:p),clocks).arrived,false);
  assert.equal(delivery(clocks.start,clocks).stampSteps.length,1);
  for(const n of [18,35]){
    const level=harborLevel(n),p=harborSolutions[n-1],gears=p.filter(p=>p.type==='dial');
    assert.equal(gears.length,2);
    for(const gear of gears)assert.equal(delivery(p.filter(q=>q!==gear),level).arrived,false);
  }
});
test('reaching the lighthouse early shows the missing stamp on the played route and cannot sign the letter',()=>{
  for(const id of [14,21]){
    const level=harborLevel(id),early=delivery(level.start,level);
    assert.equal(early.reason,'missingStamp');assert.equal(early.arrived,false);
    assert.deepEqual(early.path.at(-1),level.pier);assert.deepEqual(early.gap,level.stamps[0]);
  }
});
test('two genuinely different porticos cross on the upper deck and later pass underneath the same structure',()=>{
  const l=harborLevel(25),sites=new Set();
  for(const p of [harborSolutions[24],otherCoastRoutes[25]]){
    assert.deepEqual(decodePlan(encodePlan(p),l),p);
    const arc=p.find(q=>q.type==='viaduct'),trip=delivery(p,l);sites.add(arc.y);assert.ok(trip.arrived);
    const floors=trip.path.flatMap((tile,i)=>sameCell(tile,arc)?[courierPose(l,p,trip,i).lift]:[]);
    assert.deepEqual(floors,[17,0]);assert.equal(delivery(p.filter(q=>q.type!=='ramp'),l).arrived,false);
  }
  assert.deepEqual([...sites].sort(),[1,3]);
  const gates=harborLevel(34),shortcut=otherCoastRoutes[34];
  assert.deepEqual(decodePlan(encodePlan(shortcut),gates),shortcut);
  const short=delivery(shortcut,gates),long=delivery(harborSolutions[33],gates);
  assert.ok(short.arrived&&long.arrived);assert.ok(short.path.length<long.path.length);
});
test('the bridge on the wrong strait loses the first sailing, and the final two schedules switch on the actual stamp',()=>{
  const late=harborLevel(36);
  assert.equal(delivery(late.start,late).reason,'ferryWaiting');
  assert.ok(delivery(late.start,{...late,timetable:null}).arrived);
  const fixed=delivery(harborSolutions[35],late);
  assert.ok(fixed.sails[0]>fixed.stampSteps[0]&&fixed.sails[0]<fixed.stampSteps[1]);
  const early=harborLevel(41),end=harborLevel(42);
  assert.deepEqual([0,1,2].map(i=>harborServices(early,i)),[
    {ferries:false,gatesOpen:false},{ferries:false,gatesOpen:true},{ferries:true,gatesOpen:true}]);
  const a=delivery(harborSolutions[40],early),b=delivery(harborSolutions[41],end);
  assert.ok(a.stampSteps[0]<a.warps[0]&&a.warps[0]<a.stampSteps[1]&&a.stampSteps[1]<a.sails[0]);
  assert.ok(b.sails[0]<b.stampSteps[0]&&b.stampSteps[1]<b.warps[0]);
});
test('old signed blueprints still deliver on the exact board they were drawn for',()=>{
  for(const current of HARBOR_LEVELS.slice(0,firstEditionSolutions.length)){
    const l=firstEdition(current),p=firstEditionSolutions[current.id-1];
    assert.deepEqual(decodePlan(encodePlan(p),l),p);assert.ok(delivery(p,l).arrived);
  }
});
