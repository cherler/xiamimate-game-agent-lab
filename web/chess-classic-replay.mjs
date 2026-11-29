import {initChess,stepChess,UNITS,synergyLabels} from '../src/chess-v1.mjs';
import {strategyRules} from '../src/strategy-record.mjs';
import {portrait} from './art.mjs';

const rules=strategyRules('chess','glimmer-1',10000,(seed)=>initChess(seed),stepChess);
const root=()=>document.getElementById('strategy');
let timer=null;

export function validateReplay(record){
 if(record?.format!=='glimmer-1')throw Error('无法识别此回放');
 return rules.replayStrategy(record);
}
export function closeGame(){clearTimeout(timer);timer=null;}

function chessCells(units){
 return Array.from({length:36},(_,cell)=>{
  const u=units.find(unit=>unit.cell===cell);
  const info=u&&(UNITS[u.type]||{name:'维修偶',art:'T02'});
  const health=u?.hp===undefined?'':'<span class="piece-health"><i style="width:'+Math.max(0,u.hp/u.maxHp*100)+'%"></i></span>';
  return '<div class="chess-cell '+(cell>=18?'home-cell':'away-cell')+'" data-cell="'+cell+'">'+(u?
   '<span class="chess-piece '+(u.actor===0?'own-piece':'enemy-piece')+'">'+portrait(info.art)+'<span class="piece-name">'+info.name+'</span><span class="piece-stars">'+'★'.repeat(u.star)+'</span>'+health+'</span>':'')+'</div>';
 }).join('');
}
function render(state,status,units,record){
 const [home,away]=state.players,board=home.units.filter(u=>u.cell!==null),bench=home.units.filter(u=>u.cell===null);
 root().innerHTML='<div class="tabletop-head"><h1>微光棋阵</h1><span class="table-status">'+status+'</span></div>'+
  '<section class="chess-table"><div class="chess-score"><span>对手 ♥ '+Math.max(0,away.hp)+'</span><strong>第 '+state.round+' 轮</strong><span>你 ♥ '+Math.max(0,home.hp)+'</span></div>'+
  '<div class="chess-grid" aria-label="六乘六棋盘">'+chessCells(units)+'</div><div class="chess-synergies">'+synergyLabels(board).join(' / ')+'</div>'+
  '<div class="bench-label">备战席 '+bench.length+'/5</div><div class="chess-bench">'+Array.from({length:5},(_,i)=>{
   const u=bench[i],c=u&&UNITS[u.type];return c?'<div class="bench-piece">'+portrait(c.art)+c.name+' '+'★'.repeat(u.star)+'</div>':'<div class="bench-empty"></div>';
  }).join('')+'</div><div class="shop-heading">'+home.gold+' 金币</div><div class="chess-shop">'+home.shop.map(id=>{
   const c=UNITS[id];return c?'<div class="shop-piece"><strong>'+c.cost+' 金币</strong>'+portrait(c.art)+c.name+'</div>':'<div class="shop-empty">已购买</div>';
  }).join('')+'</div></section><button id="chess-export" class="quiet">导出回放</button>';
 root().querySelector('#chess-export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'})),link=document.createElement('a');
  link.href=url;link.download='glimmer-chess-'+record.seed+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
}
export function watchGame(record){
 validateReplay(record);
 closeGame();
 const match=rules.beginStrategy('chess',record.seed,record.configs,'glimmer-1');
 let index=0;
 function show(){
  const state=match.state,battle=state.phase==='battle'&&state.battle;
  const placed=state.players.flatMap((p,actor)=>p.units.filter(u=>u.cell!==null).map(u=>({...u,actor})));
  const frames=battle?battle.frames:[];
  const done=index===record.actions.length;
  render(state,battle?'自动战斗':done?'回放结束':'回放',frames[0]?.units||placed,record);
  const start=performance.now();
  function next(){
   if(battle){
    const tick=Math.floor((performance.now()-start)/100);
    const units=(frames.findLast(frame=>frame.tick<=tick)||frames[0])?.units||placed;
    root().querySelector('.chess-grid').innerHTML=chessCells(units);
    if(tick<battle.ticks){timer=setTimeout(next,100);return;}
   }
   if(done){root().querySelector('.table-status').textContent='回放结束';return;}
   const row=record.actions[index++];
   rules.advanceStrategy(match,row.actor,row.action);
   show();
  }
  timer=setTimeout(next,battle?100:450);
 }
 show();
}
