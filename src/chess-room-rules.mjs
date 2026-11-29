import * as strategy from './strategy-chess.mjs';
import {chessPlan,chooseChessLoot,friendChessView} from './chess.mjs';
import {chessView} from './chess-v1.mjs';

export const rules={
 strategy,configure:()=>({}),chooseChessLoot,
 view:(state,actor)=>(state.friendLeague?friendChessView:chessView)(state,actor),
 prepareLeague(room){
  const state=room.match.state;
  if(state.phase!=='prep')return;
  for(let seat=2;seat<8;seat++)if(state.players[seat].hp>0&&!state.players[seat].ready){
   for(const action of chessPlan(room.match.state,seat))strategy.advanceStrategy(room.match,seat,action);
  }
 }
};
