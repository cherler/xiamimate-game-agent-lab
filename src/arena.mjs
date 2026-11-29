import {createArena} from './arcade-record.mjs';
import {snakeArena} from './snake-arena.mjs';
import {pongArena} from './pong-arena.mjs';

export {describeAction,LABELS,RULES,seal} from './arcade-record.mjs';
export const GAMES={snake:snakeArena,pong:pongArena};
export const {startingState,begin,advance,playback,checkReplay,pick,simulate}=createArena(GAMES);
