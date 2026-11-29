// A one-percent margin around a tie stops adjacent cells trading the lead cue
// every frame. Remember the last clear leader across ties.
export function createInkMatchFeedback(team) {
 let leader=0, lastTick=-1, announcedAt=-Infinity, notice='', finale=false;
 function syncFinale(next){
  if(finale===next)return;
  finale=next;
  window.dispatchEvent(new CustomEvent('glimmer-ink-finale',{detail:next}));
 }
 function update(state,playing){
  const {tick,scores,total}=state;
  syncFinale(playing && tick>=4500 && tick<5400);
  if(tick<lastTick || !playing){
   leader=0;notice='';announcedAt=-Infinity;
  }
  lastTick=tick;
  if(!playing)return '';
  const diff=scores[team]-scores[1-team];
  if(Math.abs(diff)>=total*.01){
   const side=Math.sign(diff);
   if(leader && leader!==side && tick-announcedAt>=90){
    announcedAt=tick;
    notice=side>0?'我方反超':'对方反超';
    window.dispatchEvent(new CustomEvent('glimmer-effect',{detail:side>0?'ink-lead':'ink-behind'}));
   }
   leader=side;
  }
  return tick-announcedAt<36?notice:'';
 }
 return {update,close:()=>syncFinale(false)};
}
