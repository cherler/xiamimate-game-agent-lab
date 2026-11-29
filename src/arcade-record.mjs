import {fingerprint} from './common.mjs';

export const RULES='round2.4';
export const LABELS={up:'向上',right:'向右',down:'向下',left:'向左',upper:'压上侧',lower:'压下侧',steady:'守中',change:'变落点',watch:'观察球路',track:'跟随来球',center:'守住中线'};
export function describeAction(game, value) {
  return LABELS[value] ?? String(value);
}

export function seal(match) {
  const s=match.state;
  match.record.end={tick:s.tick,score:[...s.score],winner:s.winner,hash:fingerprint(s)};
  return match.record;
}

// The CLI registers both rulesets. Each web entry registers only its own.
export function createArena(games) {
  function startingState(game, seed, opening=[],rules=RULES) {
    if(!Object.hasOwn(games,game)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff) throw new Error('无效游戏或种子');
    if(!Array.isArray(opening)||opening.length) throw new Error('无效起始局面');
    return games[game].start(seed,rules);
  }
  function begin(game,seed,opening=[],rules=RULES) {
    return {state:startingState(game,seed,opening,rules),record:{format:1,rules,game,seed,opening:[...opening],
      frames:[],decisions:[],end:null}};
  }
  function advance(match,input) {
    const before=match.state;
    const next=games[before.game].step(before,input);
    const val=Array.isArray(input)?structuredClone(input):input;
    const frames=match.record.frames, last=frames.at(-1);
    if(before.game==='pong'&&last&&JSON.stringify(last[1])===JSON.stringify(val)) last[0]++;
    else frames.push([1,val]);
    match.state=next;
    if(next.winner!==null) seal(match);
    return next;
  }
  function* playback(record) {
    if(record?.format!==1||!['round2.1','round2.2','round2.3',RULES].includes(record.rules)||!Object.hasOwn(games,record.game)||!Array.isArray(record.frames)||
      !Array.isArray(record.decisions)||record.decisions.length>2000) throw new Error('回放格式或版本不匹配');
    let s=startingState(record.game,record.seed,record.opening,record.rules), total=s.tick;
    for(const frame of record.frames) {
      if(!Array.isArray(frame)||frame.length!==2) throw new Error('回放帧无效');
      const [n,input]=frame;
      if(!Number.isInteger(n)||n<1||(total+=n)>games[record.game].max) throw new Error('回放超出局长');
      for(let i=0;i<n;i++){s=games[record.game].step(s,input); yield s;}
    }
    if(!record.end||record.end.tick!==s.tick||record.end.hash!==fingerprint(s)||
      record.end.winner!==s.winner||JSON.stringify(record.end.score)!==JSON.stringify(s.score)) throw new Error('回放终态校验失败');
  }
  function checkReplay(record) {
    let state=startingState(record.game,record.seed,record.opening,record.rules);
    for(const frame of playback(record)) state=frame;
    return state;
  }
  function pick(state,actor,policy='rule',salt=0) {
    return games[state.game].pick(state,actor,policy,salt);
  }
  function simulate(game,seed,policies,opts={}) {
    const match=begin(game,seed,opts.opening||[]);
    let state=match.state,decisions=0;
    const report=(actor,id,ms)=>{
      decisions++;
      if(opts.record)match.record.decisions.push({tick:state.tick,actor,id,source:policies[actor],ms});
    };
    const choose=actor=>{
      const now=performance.now(),id=pick(state,actor,policies[actor],opts.salt||0);
      report(actor,id,Math.round((performance.now()-now)*100)/100);
      return id;
    };
    const bot=games[game].createBot(policies,opts);
    while(state.winner===null){
      const action=bot(state,choose,report);
      state=opts.record?advance(match,action):games[game].step(state,action);
    }
    return {state,decisions,record:opts.record?match.record:null};
  }
  return {startingState,begin,advance,playback,checkReplay,pick,simulate};
}
