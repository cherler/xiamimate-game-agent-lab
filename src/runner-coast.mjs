import {noise} from './common.mjs';

export const courierWorlds=['station','market','river','forest','canyon','snow','huandao','boardwalk','shanhai'];
export function courierDistrict(chapter,start='station',version=5){
 const count=version<3?3:version<5?6:courierWorlds.length;
 const index=courierWorlds.indexOf(start);
 const offset=version>=3&&index>=0&&index<count?index:0;
 return courierWorlds[(offset+chapter)%count];
}
// Each phrase names the safe lane and a separate optional action for double coins.
// On the coast the opening weaves, the pier holds a line, and the hillside doubles back.
const districts={
 huandao:[
  [[0,'barrier'],[1,'arch'],[2,'barrier'],[2],[2,'gap'],[1,'arch'],[0,'barrier'],[0]],
  [[1,'arch'],[0,'barrier'],[1,'gap'],[1],[0,'barrier'],[1,'arch'],[2,'gap'],[2]]
 ],
 boardwalk:[
  [[0,'gap'],[0,'arch'],[0,'gap'],[1],[2,'arch'],[2,'gap'],[2,'arch'],[1]],
  [[1,'gap'],[1,'gap'],[1,'arch'],[0],[0,'gap'],[0,'arch'],[1,'barrier'],[1]]
 ],
 shanhai:[
  [[0,'arch'],[1,'barrier'],[0,'arch'],[1],[2,'barrier'],[1,'arch'],[2,'barrier'],[1]],
  [[2,'barrier'],[1,'arch'],[2,'gap'],[1],[0,'arch'],[1,'barrier'],[0,'gap'],[1]]
 ]
};
export function coastObstaclePattern(district,seed,chapter,slot){
 const variants=districts[district];if(!variants)return null;
 const base=noise(seed,courierWorlds.indexOf(district),81)<.5?0:1;
 const phrase=variants[(base+Math.floor(chapter/courierWorlds.length))%variants.length];
 const [safe,action]=phrase[slot],lanes=[null,null,null];
 if(!action)return {safe,lanes};
 const bonus=safe===1?(slot%2===0?0:2):1;
 lanes[bonus]=action;lanes[3-safe-bonus]='train';
 return {safe,bonus,lanes};
}
