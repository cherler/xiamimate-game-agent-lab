import test from 'node:test';
import assert from 'node:assert/strict';
import {INK_RULES as R,beginInk,inkStride,advanceInk} from '../src/ink.mjs';
import {inkView,inkWorldPoint,inkPointerAngle} from '../web/ink-board.mjs';

test('a compact camera follows outside the middle band, stays on the map and unprojects pointers after a pan',()=>{
  for(const [w,h] of [[844,306],[390,751],[320,470]]){
    const p={x:450,y:270},v=inkView(w,h,p),full=inkView(w,h,p,'full');
    assert.ok(v.scale>full.scale);assert.ok(v.following);
    const slight=inkView(w,h,{x:452,y:271},'auto',v);
    assert.equal(v.x,slight.x);assert.equal(v.y,slight.y);
    const me={x:760,y:440},next=inkView(w,h,me,'auto',v);
    assert.ok(next.x!==v.x||next.y!==v.y);
    const tap={x:.66,y:.37},target=inkWorldPoint(next,tap.x*w,tap.y*h);
    assert.equal(inkPointerAngle(next,tap,me,0),Math.atan2(target.y-me.y,target.x-me.x));
    assert.equal(inkPointerAngle(v,null,p,1),1);
  }
  assert.equal(inkView(1140,680,{x:40,y:90}).following,false);
});
test('between-tick walking uses the same walls and stride as a recorded turn without advancing the match',()=>{
  const m=beginInk({seed:15}),s=m.state,p=s.players[0],a={x:1,y:0,angle:0,fire:false,dive:false};
  const start=p.x,half=inkStride(s,p,a,R.dt/2),end=inkStride(s,p,a,R.dt);
  assert.equal(p.x,start);assert.equal(s.tick,0);assert.ok(Math.abs((half.x-start)*2-(end.x-start))<1e-8);
  advanceInk(m,a);assert.equal(p.x,end.x);assert.equal(s.tick,1);
  const blocked={...p,x:216-R.radius,y:100};
  assert.equal(inkStride(s,blocked,a,R.dt/2).x,blocked.x);
});
