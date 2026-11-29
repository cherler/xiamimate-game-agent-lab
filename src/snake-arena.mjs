import {noise} from './common.mjs';
import {initSnake,stepSnake,snakeOptions,snakeRule,SNAKE_LIMIT} from './snake.mjs';
import {planSnake} from './snake-planner.mjs';

export const snakeArena={
  name:'双蛇争食',init:initSnake,step:stepSnake,max:SNAKE_LIMIT,interval:500,
  start:(seed,rules)=>initSnake(seed,{legacy:rules==='round2.1'}),
  pick(state,actor,policy,salt){
    const entropy=Math.floor(noise(state.seed^salt,state.tick,actor+31)*0xffffffff);
    const options=snakeOptions(state,actor);
    if(policy==='random')return options[Math.floor(noise(entropy,7)*options.length)].id;
    return policy==='rule'?snakeRule(options,entropy):planSnake(state,actor).id;
  },
  createBot:()=> (_state,choose)=>[choose(0),choose(1)]
};
