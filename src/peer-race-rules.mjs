// Race results use each player's simulated course or song time. Network delay
// affects the live scoreboard, never the local rhythm judgment window.
export function raceWinner(game,players) {
 if(players.some(player=>!player?.done))return null;
 const [a,b]=players;
 let difference;
 if(game==='kart') {
  if(a.finishTime!==null||b.finishTime!==null) {
   if(a.finishTime===null)return 1;
   if(b.finishTime===null)return 0;
   difference=b.finishTime-a.finishTime;
  } else difference=a.distance-b.distance;
 } else if(game==='runner') difference=a.distance-b.distance || a.score-b.score;
 else difference=a.score-b.score;
 return Math.abs(difference)<.0001?-1:difference>0?0:1;
}
export function raceProgress(value,previous=null) {
 if(!value||typeof value!=='object'||!Number.isSafeInteger(value.seq)||value.seq<0||value.seq>3_600_000||
    typeof value.done!=='boolean'||!['time','distance','score'].every(k=>Number.isFinite(value[k])&&value[k]>=0&&value[k]<=100_000_000)||
    value.finishTime!==null&&(!Number.isFinite(value.finishTime)||value.finishTime<0||value.finishTime>3600))throw Error('竞赛进度无效');
 if(previous&&(previous.done||value.seq<previous.seq))return previous;
 return {seq:value.seq,time:value.time,distance:value.distance,score:value.score,done:value.done,finishTime:value.finishTime,x:Number.isFinite(value.x)?Math.max(-1.5,Math.min(1.5,value.x)):0};
}
