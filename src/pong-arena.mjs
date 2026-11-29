import {noise} from './common.mjs';
import {initPong,stepPong,motor,pongRule,TACTICS,PONG_LIMIT} from './pong.mjs';
import {createPongOpponent,pongOpponentInput} from './pong-opponent.mjs';

export const pongArena={
  name:'球台对攻',init:initPong,step:stepPong,max:PONG_LIMIT,interval:1000/60,
  start:(seed,rules)=>initPong(seed,{version:rules==='round2.4'?3:rules==='round2.3'?2:1}),
  pick(state,actor,policy,salt){
    if(policy==='fixed')return 'steady';
    if(policy==='random'){
      const entropy=Math.floor(noise(state.seed^salt,state.tick,actor+31)*0xffffffff);
      return TACTICS[Math.floor(noise(entropy,state.epoch)*TACTICS.length)];
    }
    return pongRule(state,actor);
  },
  createBot(policies,opts){
    const brains=[createPongOpponent(),createPongOpponent()],readKeys=['',''];
    let epoch=-1,tactics=['steady','steady'];
    return (state,choose,report)=>{
      if(state.version>=3)return brains.map((brain,actor)=>{
        const target=pongOpponentInput(state,brain,{side:actor,policy:policies[actor],difficulty:opts.difficulty||'normal'});
        const key=brain.observedEpoch+'/'+brain.phase;
        if(key!==readKeys[actor]){readKeys[actor]=key;report(actor,brain.phase,0);}
        return target;
      });
      if(state.epoch!==epoch){epoch=state.epoch;tactics=[choose(0),choose(1)];}
      return tactics.map((t,i)=>motor(state,i,t));
    };
  }
};
