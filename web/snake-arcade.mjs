import {snakeArena} from '../src/snake-arena.mjs';
import {snakeMoves,safeOptions} from '../src/snake.mjs';
import {planSnake,snakePlans} from '../src/snake-planner.mjs';
import {openWindow} from '../src/decisions.mjs';
import {drawSnake} from './snake-board.mjs';
import {createArcadeEntry} from './arcade-game.mjs';

export {closeGame,musicActive,setProviders} from './arcade-game.mjs';
export const {openGame,watchGame,validateReplay}=createArcadeEntry('snake',{
  definition:snakeArena,draw:drawSnake,snakeMoves,safeOptions,planSnake,snakePlans,openWindow
});
