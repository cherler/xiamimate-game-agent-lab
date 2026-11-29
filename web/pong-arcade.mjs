import {pongArena} from '../src/pong-arena.mjs';
import {motor,DIFFICULTIES,PONG_SKILLS} from '../src/pong.mjs';
import {createPongOpponent,pongOpponentAction} from '../src/pong-opponent.mjs';
import {drawPong} from './pong-board.mjs';
import {bindPongDrag} from './pong-drag.mjs';
import {createArcadeEntry} from './arcade-game.mjs';

export {closeGame,musicActive,setProviders} from './arcade-game.mjs';
export const {openGame,watchGame,validateReplay}=createArcadeEntry('pong',{
  definition:pongArena,draw:drawPong,bindDrag:bindPongDrag,motor,
  difficulties:DIFFICULTIES,skills:PONG_SKILLS,createPongOpponent,pongOpponentAction
});
