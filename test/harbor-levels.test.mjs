import test from 'node:test';
import assert from 'node:assert/strict';
import {HARBOR_LEVELS,harborLevel} from '../src/harbor-levels.mjs';
import {COLS,ROWS,starter,encodePlan,decodePlan,delivery,placementError,supply,ferryLanding,sameCell,openings} from '../src/harbor.mjs';
import {harborSolutions} from './fixtures/harbor-post-routes.mjs';
import {projection,screenCell,pickCell,courierPose,deliveryProgress,deliveryLights} from '../web/harbor-art.mjs';

for (const level of HARBOR_LEVELS) {
  test(level.name+' starts incomplete and is deliverable with the actual allotment',()=>{
    assert.deepEqual(level.map.map(row=>row.length),Array(ROWS).fill(COLS));
    const start=starter(level),solution=harborSolutions[level.id-1];
    assert.deepEqual(decodePlan(encodePlan(start),level),start);
    assert.equal(delivery(start,level).arrived,false);
    assert.deepEqual(decodePlan(encodePlan(solution),level),solution);
    const trip=delivery(solution,level);
    assert.ok(trip.arrived);assert.deepEqual(trip.path.at(-1),level.pier);
    assert.deepEqual(trip.stampSteps.map(step=>trip.path[step]),level.stamps);
  });
}
test('legacy blueprints stay on the free first island and inventory is enforced on import',()=>{
  const legacy='1012002200520410050105641';
  assert.deepEqual(decodePlan(legacy),starter());
  assert.equal(supply(harborLevel(1),[],'road'),Infinity);
  assert.equal(decodePlan(encodePlan([{type:'ramp',x:1,y:1,r:0}])),null);
  const limited=harborLevel(5),route=harborSolutions[4];
  assert.ok(placementError(route,{type:'road',x:0,y:0,r:0},-1,limited));
  const moved=route.map((part,i)=>i===0?{...part,x:0,y:0}:part);
  assert.deepEqual(decodePlan(encodePlan(moved),limited),moved);
});
test('a stamp can require retracing the same road before signing at the lighthouse',()=>{
  const market=harborLevel(3),raw=starter(market);
  assert.equal(delivery(raw,{...market,stamps:[]}).arrived,true);
  assert.equal(delivery(raw,market).arrived,false);
  const trip=delivery(harborSolutions[2],market);
  assert.ok(trip.path.filter(t=>t.x===2&&t.y===1).length===2);
  assert.ok(trip.stampSteps[0]>0);
});
test('stairs must face the high edge, and neither a flat road nor a reversed stair connects the two elevations',()=>{
  const level=harborLevel(4),route=harborSolutions[3];
  for(const update of [{r:1},{type:'road',r:1}]){
    const result=delivery(route.map(p=>p.type==='ramp'?{...p,...update}:p),level);
    assert.equal(result.arrived,false);assert.equal(result.reason,'height');
  }
  assert.ok(placementError([], {type:'ramp',x:2,y:1,r:0},-1,level));
});
test('a pair of gates has a real entrance, exit and non-adjacent transit edge',()=>{
  const level=harborLevel(5),route=harborSolutions[4],trip=delivery(route,level);
  assert.equal(trip.warps.length,1);
  assert.deepEqual(trip.path.slice(trip.warps[0],trip.warps[0]+2),[{x:2,y:2},{x:5,y:1}]);
  const lone=delivery(route.filter(p=>!(p.type==='gate'&&p.x===5)),level);
  assert.equal(lone.arrived,false);assert.equal(lone.reason,'pair');assert.deepEqual(lone.gap,{x:5,y:1});
  const wrong=route.map(p=>p.type==='gate'&&p.x===5?{...p,r:2}:p);
  assert.equal(delivery(wrong,level).arrived,false);
  assert.ok(placementError([],{type:'gate',x:0,y:0,r:0},-1,level));
  assert.ok(placementError([],{type:'road',x:2,y:2,r:0},-1,level));
});
test('two distinct routes solve the reef level, while the last island needs bridge, stairs, both gates and both stamps',()=>{
  const mirrored=harborSolutions[1].map(p=>({...p,y:4-p.y,r:p.type==='bend'?(3-p.r+4)%4:p.r}));
  assert.deepEqual(decodePlan(encodePlan(mirrored),harborLevel(2)),mirrored);
  assert.equal(delivery(mirrored,harborLevel(2)).arrived,true);
  const level=harborLevel(7),solution=harborSolutions[6],trip=delivery(solution,level);
  assert.equal(trip.warps.length,1);assert.equal(trip.stampSteps.length,2);
  for(const type of ['bridge','ramp','gate'])assert.equal(delivery(solution.filter(p=>p.type!==type),level).arrived,false);
  const partial=delivery(solution.filter(p=>p.type!=='ramp'),level);
  assert.equal(partial.stampSteps.length,1);assert.ok(partial.gap);
});

test('touch targets follow raised terraces and the courier passes through the gates without walking on the sea',()=>{
  const level=harborLevel(7),plan=harborSolutions[6],trip=delivery(plan,level);
  for(const [width,height] of [[390,533],[640,265],[320,288]]){
    const view=projection(width,height,level);
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
      const point=screenCell(view,x,y);assert.deepEqual(pickCell(view,point.x,point.y),{x,y});
    }
  }
  const warp=trip.warps[0];
  for(const [mix,end] of [[.25,warp],[.49,warp],[.5,warp+1],[.8,warp+1]]){
    const actor=courierPose(level,plan,trip,warp+mix);
    assert.deepEqual({x:actor.x,y:actor.y},trip.path[end]);assert.ok(actor.warping);
  }
  const firstStamp=trip.stampSteps[0];
  const receiptTime=.22+firstStamp/2.45;
  assert.equal(deliveryProgress(trip,receiptTime+.1),firstStamp);
  assert.equal(deliveryProgress(trip,receiptTime+.4),firstStamp);
  assert.ok(deliveryProgress(trip,receiptTime+.5)>firstStamp);
});

test('a straight ferry crossing accepts either berth, carries its passenger and can return for a stamp',()=>{
  const level=harborLevel(12),plan=harborSolutions[11],boat=plan.find(p=>p.type==='ferry');
  const far=ferryLanding(level,boat),trip=delivery(plan,level);
  assert.equal(trip.sails.length,2);assert.deepEqual(trip.warps,[]);
  const replaceBoat=p=>plan.map(piece=>piece===boat?p:piece);
  assert.ok(delivery(replaceBoat({...boat,...far,r:(boat.r+2)%4}),level).arrived);
  const turned={...boat,r:(boat.r+1)%4};
  assert.equal(ferryLanding(level,turned),null);assert.equal(delivery(replaceBoat(turned),level).arrived,false);
  for(const i of trip.sails){
    const a=trip.path[i],b=trip.path[i+1],half=courierPose(level,plan,trip,i+.5);
    assert.equal(half.sailing,true);assert.equal(half.x,(a.x+b.x)/2);assert.equal(half.y,(a.y+b.y)/2);
  }
});
test('stamping turns the actual junction and its return path by a quarter turn',()=>{
  const level=harborLevel(15),plan=harborSolutions[14],dial=plan.find(p=>p.type==='dial');
  const trip=delivery(plan,level),visits=trip.path.flatMap((p,i)=>sameCell(p,dial)?[i]:[]);
  assert.deepEqual(openings(dial,0),[2,3]);assert.deepEqual(openings(dial,1),[3,0]);
  assert.equal(visits.length,2);assert.ok(visits[0]<trip.stampSteps[0]&&trip.stampSteps[0]<visits[1]);
  assert.equal(delivery(plan,{...level,stamps:[]}).arrived,false);
  assert.equal(delivery(plan.map(p=>p===dial?{...p,r:(p.r+1)%4}:p),level).arrived,false);
});
test('the fish market accepts a second construction with a different stamp approach',()=>{
  const level=harborLevel(11),alternate=[...starter(level),{type:'ferry',x:1,y:2,r:0},
    {type:'road',x:1,y:3,r:1},{type:'plaza',x:5,y:2,r:0},{type:'road',x:5,y:1,r:1}];
  assert.deepEqual(decodePlan(encodePlan(alternate),level),alternate);
  const trip=delivery(alternate,level);
  assert.ok(trip.arrived);assert.notDeepEqual(trip.path,delivery(harborSolutions[10],level).path);
});
test('the two floors cross independently and cannot turn into one another',()=>{
  const level=harborLevel(24),plan=harborSolutions[23],arc=plan.find(p=>p.type==='viaduct'),trip=delivery(plan,level);
  const passes=trip.path.flatMap((p,i)=>sameCell(p,arc)?[i]:[]);
  assert.equal(passes.length,2);assert.deepEqual(passes.map(i=>courierPose(level,plan,trip,i).lift),[17,0]);
  assert.equal(delivery(plan.map(p=>p===arc?{...p,r:1}:p),level).arrived,false);
  assert.equal(delivery(plan.filter(p=>p.type!=='ramp'),{...level,stamps:[]}).arrived,false);
  assert.match(encodePlan(plan),/a/);
});
test('each new stop is a distinct puzzle and its featured construction is needed by the reference route',()=>{
  const atlas=HARBOR_LEVELS.slice(7);
  assert.equal(atlas.length,35);assert.equal(new Set(atlas.map(l=>l.name)).size,35);
  assert.equal(new Set(atlas.map(l=>JSON.stringify([l.map,l.post,l.pier,l.stamps]))).size,35);
  for(const level of atlas){
    const plan=harborSolutions[level.id-1];
    for(const type of ['ferry','viaduct','dial','gate','ramp','bridge'].filter(t=>level.kit[t])){
      assert.equal(delivery(plan.filter(p=>p.type!==type),level).arrived,false,level.name+' '+type);
    }
  }
  const last=HARBOR_LEVELS.at(-1),plan=harborSolutions.at(-1),trip=delivery(plan,last);
  const lamps=deliveryLights(last,plan,trip);
  assert.equal(lamps.filter(p=>p.jump).length,1);assert.equal(lamps.filter(p=>p.sea).length,1);
  assert.ok(sameCell(lamps[0],last.pier)&&sameCell(lamps.at(-1),last.post));
});
