import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HALF,HEIGHT} from '../src/pong.mjs';
import {bindPongDrag} from '../web/pong-drag.mjs';

function court(side) {
  const vertical=side==='top'||side==='bottom';
  const canvas=new EventTarget(),captures=new Set();
  Object.assign(canvas,{
    clientWidth:(vertical?600:1000)+28,clientHeight:(vertical?1000:600)+24,
    getBoundingClientRect:()=>({left:0,top:0}),focus(){},
    setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),
    releasePointerCapture:id=>captures.delete(id)
  });
  const moves=[];
  const cancel=bindPongDrag(canvas,{active:()=>true,view:()=>side,paddle:()=>moves.at(-1)??300,move:y=>moves.push(y)});
  function send(type,x,y,id=1,pointerType='touch') {
    canvas.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{clientX:x,clientY:y,pointerId:id,pointerType,button:0}));
  }
  return {moves,send,cancel,captures};
}

test('a new touch starts from the paddle and a second finger never takes its drag',()=>{
  for(const [side,horizontal,sign] of [['bottom',true,1],['top',true,-1],['left',false,1],['right',false,-1]]){
    const {moves,send,captures}=court(side);
    send('pointerdown',100,100);
    assert.equal(moves.at(-1),300);
    send('pointerdown',490,470,2);send('pointermove',510,500,2);send('pointerup',510,500,2);
    assert.equal(moves.length,1);assert.ok(captures.has(1));
    send('pointerup',horizontal?140:100,horizontal?100:140);
    assert.equal(moves.at(-1),300+sign*46);
    assert.equal(captures.size,0);
    send('pointerdown',20,19);assert.equal(moves.at(-1),300+sign*46);
    send('pointercancel',20,19);
    const count=moves.length;
    send('pointermove',100,100);assert.equal(moves.length,count);
  }
});

test('reversing immediately leaves the edge, cancel releases capture, and mouse targeting stays absolute',()=>{
  const {moves,send,cancel,captures}=court('bottom');
  send('pointerdown',20,20);send('pointermove',990,20);
  assert.equal(moves.at(-1),HEIGHT-HALF);
  send('pointermove',980,20);assert.ok(moves.at(-1)<HEIGHT-HALF);
  cancel();assert.equal(captures.size,0);
  send('pointermove',94,50,3,'mouse');assert.equal(moves.at(-1),80);
});
