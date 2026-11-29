import test from 'node:test';
import assert from 'node:assert/strict';

// The room is open, but the remote host has not answered the join request.
function delayedJoin(){
  let answer,fail,notify,closed=false;
  const started=new Promise(resolve=>{notify=resolve;});
  const reply=new Promise((resolve,reject)=>{answer=resolve;fail=reject;});
  const connect=async()=>({
    actor:1,
    request:()=>{notify();return reply;},
    close:()=>{closed=true;}
  });
  return {connect,started,answer,fail,get closed(){return closed;}};
}

globalThis.window=new EventTarget();
globalThis.document=Object.assign(new EventTarget(),{
  getElementById:()=>null,
  body:{classList:{remove(){}}}
});
globalThis.cancelAnimationFrame=()=>{};
const {startActionFriend,closeActionFriend}=await import('../web/peer-action.mjs');
const {startRaceFriend,closeRaceFriend}=await import('../web/peer-race.mjs');

for(const kind of ['action','race']){
  for(const success of [true,false]){
    test(kind+' room closed while joining ignores a late '+(success?'reply':'error'),async t=>{
      const network=delayedJoin(),messages=[];
      const status=e=>messages.push(e.detail);
      window.addEventListener('glimmer-friend-status',status);
      t.after(()=>window.removeEventListener('glimmer-friend-status',status));
      const intervals=t.mock.method(globalThis,'setInterval',()=>0);
      const listeners=t.mock.method(window,'addEventListener');
      const entering=kind==='action'?startActionFriend('pong','180027',network.connect)
        :startRaceFriend('kart','180027',{options:()=>({}),enter:()=>assert.fail('entered abandoned game')},network.connect);
      await network.started;
      if(kind==='action')closeActionFriend(true);
      else closeRaceFriend();
      assert.ok(network.closed);
      if(success)network.answer({});
      else network.fail(Error('old room disconnected'));
      if(kind==='race'&&!success)await assert.rejects(entering,/old room/);
      else await entering;
      assert.deepEqual(messages,[]);
      assert.equal(intervals.mock.callCount(),0);
      assert.equal(listeners.mock.callCount(),0);
    });
  }
}
