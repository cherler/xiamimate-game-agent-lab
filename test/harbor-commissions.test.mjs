import test from 'node:test';
import assert from 'node:assert/strict';
import {delivery,encodePlan,decodePlan,sameCell,placementError} from '../src/harbor.mjs';
import {HARBOR_LEVELS,harborLevel} from '../src/harbor-levels.mjs';
import {commissionBoard,commissions,mailTrip} from '../src/harbor-commissions.mjs';
import {courierPose,deliveryProgress} from '../web/harbor-art.mjs';
import {harborSolutions} from './fixtures/harbor-post-routes.mjs';
import {commissionPlans} from './fixtures/harbor-commission-plans.mjs';

const board=id=>commissionBoard(harborLevel(id));
test('optional orders reuse the islands without changing ordinary plans, rules or inventory',()=>{
  for(const level of HARBOR_LEVELS){
    const solution=harborSolutions[level.id-1],before=JSON.stringify(level),gold=commissionBoard(level);
    assert.equal(mailTrip(solution,level).arrived,true);
    if(!commissions[level.id]){assert.equal(gold,null);continue;}
    assert.deepEqual(decodePlan(encodePlan(solution),gold),solution);
    assert.equal(mailTrip(solution,gold).arrived,false,'ordinary route must be reconsidered on '+level.id);
    const plan=commissionPlans[level.id];
    assert.deepEqual(decodePlan(encodePlan(plan),gold),plan);
    assert.equal(mailTrip(plan,gold).arrived,true,level.id);
    assert.equal(JSON.stringify(level),before);
  }
});
test('the market counts installed pieces including the starter, independently of edits and ordinary arrival',()=>{
  const level=board(11),six=harborSolutions[10],five=commissionPlans[11],trip=mailTrip(six,level);
  assert.equal(six.length,6);assert.equal(five.length,5);
  assert.deepEqual(trip.path.at(-1),level.pier);
  assert.equal(trip.reason,'budget');assert.equal(trip.over,1);
  assert.ok(mailTrip(five,level).arrived);assert.notDeepEqual(mailTrip(five,level).path,trip.path);
  assert.ok(level.start.every(piece=>five.some(p=>sameCell(p,piece))));
});
test('the clock order opens two legal dial seats and uses the dial on each side of the first stamp',()=>{
  const level=board(20),regular=harborSolutions[19],solution=commissionPlans[20],dial=solution.find(p=>p.type==='dial');
  assert.equal(level.map.join('').split('T').length-1,2);
  for(const [x,y] of level.order.dialSeats)for(const type of ['dial','road']){
    assert.equal(placementError([],{x,y,type,r:0},-1,level),'');
  }
  assert.ok(placementError([],{x:4,y:2,type:'dial',r:1},-1,harborLevel(20)));
  for(let r=0;r<4;r++)assert.equal(mailTrip(regular.map(p=>p.type==='dial'?{...p,r}:p),level).arrived,false);
  const trip=mailTrip(solution,level),[south,north]=trip.stampSteps;
  assert.deepEqual(trip.path[south],harborLevel(20).stamps[1]);assert.deepEqual(trip.path[north],harborLevel(20).stamps[0]);
  const visits=trip.path.flatMap((tile,i)=>sameCell(tile,dial)?[i]:[]);
  assert.equal(visits.length,2);assert.ok(visits[0]<south&&south<visits[1]&&visits[1]<north);
  assert.notDeepEqual(trip.path[visits[0]+1],trip.path[visits[1]+1]);
  // A static four-way junction delivers both stamps but cannot earn the clock order.
  const bypass=solution.filter(p=>!(p.x===3&&p.y>=3)).map(p=>{
    if(p.type==='dial')return {...p,type:'plaza',r:0};
    return p.type==='plaza'?{...p,type:'bend',r:3}:p;
  });
  assert.deepEqual(decodePlan(encodePlan(bypass),level),bypass);
  assert.equal(delivery(bypass,level).arrived,true);assert.equal(mailTrip(bypass,level).reason,'missedDial');
});
test('the same construction carries the original letter by day and the reply by night or fails at the missing gate',()=>{
  const level=board(32),plan=commissionPlans[32],trip=mailTrip(plan,level);
  const day=delivery(plan,level,{gatesOpen:false});
  assert.equal(trip.turnaround,day.path.length-1);
  assert.deepEqual(trip.path.slice(0,trip.turnaround+1),day.path);
  assert.deepEqual(trip.stampSteps,day.stampSteps);assert.equal(trip.stampSteps.length,2);
  assert.deepEqual(trip.path[trip.turnaround],level.pier);assert.deepEqual(trip.path.at(-1),level.post);
  assert.ok(trip.sails.length&&trip.sails.every(i=>i<trip.turnaround));
  assert.ok(trip.warps.length&&trip.warps.every(i=>i>trip.turnaround));
  const missing=plan.filter(p=>!(p.type==='gate'&&p.x===2));
  const stranded=mailTrip(missing,level);
  assert.equal(stranded.arrived,false);assert.equal(stranded.turnaround,trip.turnaround);
  assert.equal(stranded.reason,'pair');assert.ok(!sameCell(stranded.path.at(-1),level.post));
  assert.equal(mailTrip(plan.filter(p=>p.type!=='ferry'),level).turnaround,undefined);
  let arrival=0;while(deliveryProgress(trip,arrival)<trip.turnaround)arrival+=.01;
  assert.equal(deliveryProgress(trip,arrival+.80),trip.turnaround);
  assert.ok(deliveryProgress(trip,arrival+.90)>trip.turnaround);
});
test('the courier keeps its incoming heading at stamps and exchanges the reply before turning back',()=>{
  const level=board(32),plan=commissionPlans[32],trip=mailTrip(plan,level);
  const heading=i=>[Math.sign(trip.path[i+1].x-trip.path[i].x),Math.sign(trip.path[i+1].y-trip.path[i].y)];
  for(const i of [...trip.stampSteps,trip.turnaround,trip.path.length-1]){
    assert.deepEqual(courierPose(level,plan,trip,i).heading,heading(i-1));
  }
  assert.deepEqual(courierPose(level,plan,trip,trip.turnaround+.2).heading,heading(trip.turnaround));
  const gate=trip.warps[0];
  assert.deepEqual(courierPose(level,plan,trip,gate+.2).heading,heading(gate-1));
  assert.deepEqual(courierPose(level,plan,trip,gate+.8).heading,heading(gate+1));
  const blocked=mailTrip([],level);assert.ok(courierPose(level,[],blocked,0).heading.some(Boolean));
});
