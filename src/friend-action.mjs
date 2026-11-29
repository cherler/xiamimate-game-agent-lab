import {initSnake,stepSnake,snakeMoves} from './snake.mjs';
import {initPong,stepPong,PONG_SKILLS} from './pong.mjs';
import {createInk,stepInk,normalizeInkInput,INK_MAPS,recentInkReclaims} from './ink.mjs';

export function createFriendAction(game,options={}) {
 const seed=crypto.getRandomValues(new Uint32Array(1))[0];
 const state=game==='snake'?initSnake(seed):game==='pong'?initPong(seed):game==='ink'?createInk({seed,map:Object.hasOwn(INK_MAPS,options.map)?options.map:'dock'}):null;
 if(!state)throw Error('不支持的对战');
 return {game,state,epoch:crypto.randomUUID(),phase:'waiting',ready:[false,false],
  inputs:game==='snake'?['right','left']:game==='pong'?[300,300]:[{angle:0,fire:true},{angle:Math.PI,fire:true}],
  inputSeq:[0,0],queues:[[],[]],pace:options.pace===650?650:500,countdown:0};
}

export function acceptFriendInput(room,actor,packet) {
 if(![0,1].includes(actor)||packet?.epoch!==room.epoch||!Number.isSafeInteger(packet.seq)||packet.seq<=room.inputSeq[actor]||room.phase!=='playing')return;
 const value=packet.input;
 if(room.game==='snake'){
  if(!['up','down','left','right'].includes(value))return;
  const queue=room.queues[actor],prior=queue.at(-1)||room.state.dirs[actor];
  if(value!==prior&&value!==({up:'down',down:'up',left:'right',right:'left'})[prior]&&queue.length<2)queue.push(value);
 }else if(room.game==='pong'){
  if(!value||!Number.isFinite(value.target))return;
  room.inputs[actor]=Math.round(Math.max(0,Math.min(600,value.target)));
  if(Object.hasOwn(PONG_SKILLS,value.skill)&&room.queues[actor].length<3)room.queues[actor].push(value.skill);
 }else room.inputs[actor]=normalizeInkInput(value);
 room.inputSeq[actor]=packet.seq;
}

export function readyFriendAction(room,actor) {
 if(![0,1].includes(actor)||room.phase==='playing'||room.phase==='countdown'||room.phase==='finished')return;
 room.ready[actor]=true;
 if(room.ready.every(Boolean)){room.phase='countdown';room.countdown=3;}
}

export function pauseFriendAction(room) {
 if(room.phase==='finished')return;
 room.phase='paused';room.ready=[false,false];room.countdown=0;room.queues=[[],[]];
 if(room.game==='ink')room.inputs=[{fire:false},{angle:Math.PI,fire:false}];
}

export function stepFriendAction(room) {
 if(room.phase!=='playing')return;
 if(room.game==='snake'){
  const inputs=room.state.dirs.map((dir,actor)=>{
   const next=room.queues[actor].shift();
   return snakeMoves(room.state,actor).includes(next)?next:dir;
  });
  room.state=stepSnake(room.state,inputs);
 }else if(room.game==='pong'){
  room.state=stepPong(room.state,room.inputs.map((target,actor)=>{
   const skill=room.queues[actor].shift();return skill?{target,skill}:target;
  }));
 }else stepInk(room.state,{},false,{0:room.inputs[0],4:room.inputs[1]});
 if(room.state.winner!==null)room.phase='finished';
}

export function friendActionView(room) {
 const feedback=room.game==='ink'
  ? {reclaims:[recentInkReclaims(room.state,0),recentInkReclaims(room.state,4)]}
  : {};
 return {...feedback,game:room.game,state:room.state,epoch:room.epoch,phase:room.phase,ready:room.ready,countdown:room.countdown,pace:room.pace,inputSeq:room.inputSeq};
}
