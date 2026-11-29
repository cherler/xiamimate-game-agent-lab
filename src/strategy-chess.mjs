import {initChess,stepChess} from './chess.mjs';
import * as first from './chess-v1.mjs';
import * as second from './chess-v2.mjs';
import {strategyRules} from './strategy-record.mjs';

function init(seed,configs,format){
 switch(format){
  case 'glimmer-1':return first.initChess(seed);
  case 'glimmer-4':return initChess(seed,3);
  case 'glimmer-5':return initChess(seed,4,configs?.friendLeague===true);
  default:return second.initChess(seed);
 }
}
const steps={1:first.stepChess,2:second.stepChess};
export const {beginStrategy,advanceStrategy,sealStrategy,replayStrategy}=strategyRules('chess','glimmer-5',10000,init,
 (state,actor,action)=>(steps[state.version]||stepChess)(state,actor,action,{trace:true}));
