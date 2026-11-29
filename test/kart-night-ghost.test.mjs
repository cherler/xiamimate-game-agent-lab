import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACKS,NIGHT_FORK,createKart,stepKart,kartAI,sealKart,replayKart} from '../src/kart.mjs';
import {sampleDrive,readKartBest,ghostPosition,ghostTimeAt} from '../web/kart-ghost.mjs';

function soloAt(z,x){
 const s=createKart({track:'night',seed:93});
 s.phase='racing';s.countdown=0;s.tick=180;
 s.cars=[{...s.cars[0],speed:220,x,z}];
 return s;
}
test('old port: two physical routes have different lengths and a blocking divider',()=>{
 assert.equal(Object.keys(TRACKS).length,3);
 const start=NIGHT_FORK.start+200;
 let main=soloAt(start,-.3),alley=soloAt(start,.85);
 main=stepKart(main,{gas:true});alley=stepKart(alley,{gas:true});
 assert.equal(main.cars[0].route,'main');assert.equal(alley.cars[0].route,'alley');
 assert.ok(alley.cars[0].z-start>main.cars[0].z-start);
 for(let i=0;i<125;i++)alley=stepKart(alley,{gas:true,steer:-1});
 assert.equal(alley.cars[0].route,'alley');assert.ok(alley.cars[0].collisions>0);
});
test('market races take both branches, preserve replays, and produce an interpolable compact best drive',()=>{
 const options={track:'night',difficulty:'standard',seed:51},inputs=[],trace=[],routes=new Set();
 let s=createKart(options);
 while(s.phase!=='finished'){
  const input=kartAI(s,0);inputs.push({tick:s.tick,input});s=stepKart(s,input);
  sampleDrive(trace,s);if(s.cars[0].route)routes.add(s.cars[0].route);
 }
 assert.deepEqual(routes,new Set(['main','alley']));
 assert.deepEqual(replayKart(sealKart(options,inputs,s)),s);
 assert.deepEqual(ghostPosition(trace,0).z,0);
 assert.ok(Math.abs(ghostTimeAt(trace,s.cars[0].z)-s.finishTime)<.001);
 assert.equal(ghostPosition(trace,s.finishTime+1),null);
 const read=value=>readKartBest({getItem:()=>JSON.stringify(value)},'best');
 assert.deepEqual(read({time:42}),{time:42});
 assert.deepEqual(read({time:42,trace:[[0,2,0],[50,1,0]]}),{time:42});
 assert.deepEqual(read({time:s.finishTime,trace}),{time:s.finishTime,trace});
 assert.equal(read({time:-2}),null);
});
