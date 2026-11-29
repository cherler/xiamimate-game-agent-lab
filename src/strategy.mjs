import * as cards from './strategy-cards.mjs';
import * as chess from './strategy-chess.mjs';
export {sealStrategy} from './strategy-record.mjs';

export function beginStrategy(game,seed,configs,format){
 if(game!=='cards'&&game!=='chess')throw Error('未知游戏');
 return (game==='cards'?cards:chess).beginStrategy(game,seed,configs,format);
}
export function advanceStrategy(match,actor,action){
 return (match.state.game==='cards'?cards:chess).advanceStrategy(match,actor,action);
}
export function replayStrategy(record){
 return (record?.game==='cards'?cards:chess).replayStrategy(record);
}
