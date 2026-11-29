import test from 'node:test';
import assert from 'node:assert/strict';
import {finishRun,loadRunnerBook,saveRunnerBook,byDistance,keepSharedMark,postalDay,postalParams,postalRoute,readPostalChallenge} from '../web/runner-records.mjs';

function memory(){
  const data=new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,val)=>data.set(key,val)};
}
test('the distance record may improve on a lower score; previous single-best data and difficulty remain independent',()=>{
  const store=memory(), old={score:620,distance:200,coins:28};
  store.setItem('runner4-best-standard',JSON.stringify(old));
  let book=loadRunnerBook(store,4,'standard');
  assert.deepEqual(book.highest,old);
  assert.deepEqual(book.farthest,old);
  const long={score:525,distance:300,coins:15};
  book=finishRun(book,long);
  assert.deepEqual(book.farthest,long);
  assert.deepEqual(book.highest,old);
  const tiedDistance={score:540,distance:300,coins:16};
  book=finishRun(book,tiedDistance);
  assert.deepEqual(book.farthest,tiedDistance);
  for(let i=1;i<=12;i++)book=finishRun(book,{score:i,distance:i,coins:0});
  saveRunnerBook(store,4,'standard',null,book);
  assert.deepEqual(loadRunnerBook(store,4,'standard').recent.map(r=>r.distance),[12,11,10,9,8,7,6,5,4,3]);
  assert.equal(loadRunnerBook(store,4,'practice').highest,null);
  assert.equal(loadRunnerBook(store,3,'standard').highest,null);
  assert.deepEqual(JSON.parse(store.getItem('runner4-best-standard')),old);
});
test('daily challenge opens the original date and seed, imports a shared target separately, and never changes free-run records',()=>{
  const day=postalDay(new Date('2026-11-28T16:00:00Z')),mark={distance:109,score:139};
  assert.equal(day,'2026-11-29');
  assert.deepEqual(readPostalChallenge(postalParams(day,mark)),{day,mark});
  assert.deepEqual(postalRoute(day),postalRoute(day));
  assert.equal(postalRoute(day).difficulty,'standard');
  assert.notEqual(postalRoute(day).seed,postalRoute('2026-11-28').seed);
  const store=memory(),book=keepSharedMark(loadRunnerBook(store,4,'standard',day),mark);
  assert.equal(book.farthest,null);
  const yours={distance:120,score:120},done=finishRun(book,yours);
  assert.ok(byDistance(yours,mark)>0);
  saveRunnerBook(store,4,'standard',day,done);
  assert.deepEqual(loadRunnerBook(store,4,'standard',day),done);
  assert.equal(loadRunnerBook(store,4,'standard').highest,null);
  assert.equal(loadRunnerBook(store,4,'standard','2026-11-28').shared,null);
});
test('malformed challenge links cannot create a route or inject a score',()=>{
  for(const input of ['v=4&day=2026-02-31','v=3&day=2026-11-29','day=hello','']) assert.equal(readPostalChallenge(new URLSearchParams(input)),null);
  for(const input of ['meters=1&score=0','meters=-2&score=8','meters=Infinity&score=3','meters=3&score=7','']) {
    const parsed=readPostalChallenge(new URLSearchParams('day=2026-11-29&v=4&'+input));
    assert.deepEqual(parsed,{day:'2026-11-29',mark:null});
  }
});
