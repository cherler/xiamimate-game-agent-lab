import test from 'node:test';
import assert from 'node:assert/strict';
import { noise } from '../src/common.mjs';
import { BUBBLE_LEVELS, createBubble, shootBubble, traceBubble, bubblesOnBoard, parseBubbleChallenge } from '../src/bubble.mjs';
import { BUBBLE_CHAPTERS } from '../src/bubble-levels.mjs';
import { bubbleSolutions as solutions } from './fixtures/bubble-solutions.mjs';

const toAngle = degrees => degrees * Math.PI / 180;
test('the sixty campaign boards are distinct and the six chapters map to stable level numbers',()=>{
  assert.equal(BUBBLE_LEVELS.length,60);
  assert.equal(new Set(BUBBLE_LEVELS.map(l=>l.name)).size,60);
  assert.equal(new Set(BUBBLE_LEVELS.map(l=>l.rows.join('/'))).size,60);
  BUBBLE_CHAPTERS.forEach((ch,i)=>{
    assert.equal(ch.first,i*10+1);
    assert.equal(ch.levels.length,10);
    for(const [j,l] of ch.levels.entries()){
      assert.equal(BUBBLE_LEVELS[ch.first+j-1],l);
      l.rows.forEach((row,r)=>{assert.equal(row.length,9-r%2);assert.match(row,/^[.1-4]+$/);});
      assert.match(l.balls,/^[1-4]+$/);
    }
  });
});

test('each harbor puzzle can be cleared within its shot allowance, including mirrored challenges',()=>{
  assert.equal(solutions.length,BUBBLE_LEVELS.length);
  for(const [i,angles] of solutions.entries()){
    for(const seed of [0,42,212]){
      const game=createBubble(i+1,seed), same=seed===0||noise(seed,0)<=.5;
      for(const a of angles)shootBubble(game,toAngle(same?a:-a));
      assert.equal(game.phase,'won',`level ${i+1}, seed ${seed}`);
      assert.ok(game.shots<=game.limit);
    }
  }
});

test('opening straight shot pops three beads, then releases the entire hanging cluster',()=>{
  const g=createBubble(),hit=shootBubble(g,0);
  assert.equal(hit.popped.length,3);
  assert.equal(hit.dropped.length,4);
  assert.equal(g.phase,'won');
  assert.equal(shootBubble(g,0),null);
});

test('guides and projectiles take the same reflected path and stop at an empty valid socket',()=>{
  const g=createBubble(4,123),a=toAngle(60),predicted=traceBubble(g,a);
  assert.ok(predicted.path.length>2);
  assert.equal(g.grid[predicted.target.row][predicted.target.col],0);
  const actual=shootBubble(g,a);
  assert.deepEqual(actual.path,predicted.path);assert.deepEqual(actual.target,predicted.target);
});

test('missed shots stick, exhaust the allowance, and same-seed retries reproduce the board',()=>{
  const g=createBubble();
  const initial=bubblesOnBoard(g).length, trace=shootBubble(g,toAngle(-15));
  assert.equal(trace.popped.length,0);assert.equal(bubblesOnBoard(g).length,initial+1);
  for(let i=1;i<g.limit;i++)shootBubble(g,toAngle(20));
  assert.equal(g.phase,'lost');assert.equal(g.shots,g.limit);assert.equal(shootBubble(g,0),null);
  const a=createBubble(7,123),b=createBubble(7,123);
  for(const deg of [-23,12,37]){shootBubble(a,toAngle(deg));shootBubble(b,toAngle(deg));}
  assert.deepEqual(a,b);
});

test('challenge accepts bounded unsigned seeds and possible shared scores',()=>{
  const parse=s=>parseBubbleChallenge(new URLSearchParams(s));
  assert.deepEqual(parse('level=2&seed=4294967295&shots=2'),{level:2,seed:4294967295,shots:2});
  assert.equal(parse('level=1&seed=-10'),null);
  assert.equal(parse('level=61&seed=0'),null);
  assert.equal(parse('level=60&seed=0').level,60);
  assert.equal(parse('level=1&seed=4294967296'),null);
  assert.equal(parse('level=1&seed=0&shots=17').shots,null);
});
