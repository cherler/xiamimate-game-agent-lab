// The friend room switches between boards within one shared match interface.
import {drawSnake,snakeGeometry} from './snake-board.mjs';
import {drawPong,pongGeometry} from './pong-board.mjs';

export function draw(canvas,state,options){
  return state.game==='snake'?drawSnake(canvas,state,options):drawPong(canvas,state,options);
}
export function geometry(canvas,game,view){
  if(game==='snake')return snakeGeometry(canvas);
  if(game==='pong')return pongGeometry(canvas,view);
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(w-23,h-23)/3.75;
  return {x:(w-3*scale)/2,y:(h-3*scale)/2,scale,w,h};
}
