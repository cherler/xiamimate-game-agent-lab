import {fingerprint} from './common.mjs';

const formats=['glimmer-1','glimmer-2','glimmer-3','glimmer-4','glimmer-5'];

export function sealStrategy(match){
 match.record.end={seq:match.state.seq,winner:match.state.winner,hash:fingerprint(match.state)};
 return structuredClone(match.record);
}

export function strategyRules(game,defaultFormat,limit,init,step){
 function beginStrategy(selected,seed,configs,format=defaultFormat){
  if(selected!==game)throw Error('未知游戏');
  if(!formats.includes(format))throw Error('未知规则版本');
  return {state:init(seed,configs,format),record:{format,game,seed,configs:configs||null,actions:[],end:null}};
 }
 function advanceStrategy(match,actor,action){
  match.state=step(match.state,actor,action);
  match.record.actions.push({actor,action:structuredClone(action)});
  return match.state;
 }
 function replayStrategy(record){
  if(record?.game!==game||!formats.includes(record.format)||!Array.isArray(record.actions)||record.actions.length>limit)throw Error('无法识别此回放');
  const match=beginStrategy(game,record.seed,record.configs,record.format);
  for(const row of record.actions)advanceStrategy(match,row.actor,row.action);
  if(!record.end||record.end.hash!==fingerprint(match.state)||record.end.seq!==match.state.seq||record.end.winner!==match.state.winner)throw Error('回放校验失败');
  return match.state;
 }
 return {beginStrategy,advanceStrategy,sealStrategy,replayStrategy};
}
