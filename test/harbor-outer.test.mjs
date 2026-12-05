import test from 'node:test';
import assert from 'node:assert/strict';
import {HARBOR_LEVELS} from '../src/harbor-levels.mjs';
import {delivery,sameCell} from '../src/harbor.mjs';
import {harborSolutions} from './fixtures/harbor-post-routes.mjs';

test('the six outer chapters have distinct walks, and every scheduled crossing runs on its advertised stamp',()=>{
  const islands=HARBOR_LEVELS.slice(42);
  assert.deepEqual(islands.map(l=>l.id),Array.from({length:58},(_,i)=>43+i));
  assert.equal(new Set(islands.map(l=>l.chapter)).size,6);
  const walks=new Set();
  for(const level of islands){
    const plan=harborSolutions[level.id-1],trip=delivery(plan,level);
    const legs=trip.path.slice(1).map((p,i)=>[p.x-trip.path[i].x,p.y-trip.path[i].y]);
    walks.add(JSON.stringify(legs));
    const marksAt=i=>trip.stampSteps.filter(step=>step<=i).length;
    for(const i of trip.sails){
      assert.ok(marksAt(i)>=(level.timetable?.ferryFrom??0));
      assert.ok(marksAt(i)<(level.timetable?.ferryUntil??Infinity));
    }
    for(const i of trip.warps)assert.ok(marksAt(i)>=(level.timetable?.gateFrom??0));
    level.via?.forEach((ride,i)=>{
      if(ride)assert.ok((ride==='gate'?trip.warps:trip.sails).some(edge=>marksAt(edge)===i),level.name);
    });
    for(const part of plan.filter(p=>p.type==='viaduct')){
      const axes=new Set(trip.path.flatMap((p,i)=>sameCell(p,part)?[p.x===trip.path[i-1].x]:[]));
      assert.equal(axes.size,2,level.name);
    }
  }
  assert.equal(walks.size,58);
  const finale=islands.at(-1),trip=delivery(harborSolutions[99],finale);
  assert.ok(trip.stampSteps[0]<trip.sails[0]&&trip.sails[0]<trip.stampSteps[1]&&trip.stampSteps[1]<trip.warps[0]);
  for(const t of ['dial','ferry','gate','viaduct','ramp'])assert.equal(delivery(harborSolutions[99].filter(p=>p.type!==t),finale).arrived,false,t);
});
test('a carrier stamp accepts a longer signed route, refuses a walk-only shortcut, and checks each leg separately',()=>{
  const level={map:['.......','.......','.f~~f..','.......','.......'],
    post:{x:0,y:2},stamps:[{x:0,y:0}],pier:{x:2,y:0},via:['ferry','gate']};
  const streets=[{type:'road',x:0,y:1,r:1},{type:'road',x:1,y:0,r:0}];
  const walked=delivery(streets,level);
  assert.equal(walked.reason,'needFerryLeg');assert.equal(walked.stampSteps.length,0);
  const boat=[...streets,{type:'ferry',x:1,y:2,r:0}];
  const via=delivery(boat,level);
  assert.deepEqual(via.gap,level.pier);assert.equal(via.reason,'needGateLeg');assert.equal(via.stampSteps.length,1);
  assert.equal(via.sails.length,2);assert.ok(via.sails.every(i=>i<via.stampSteps[0]));
  assert.ok(delivery(boat,{...level,via:['ferry']}).arrived);
});
