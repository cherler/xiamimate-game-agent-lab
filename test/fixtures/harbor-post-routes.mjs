import {starter} from '../../src/harbor.mjs';
import {HARBOR_ATLAS,atlasPieces} from '../../src/harbor-atlas.mjs';
import {atlasFinishes} from './harbor-atlas-finishes.mjs';

const piece = (type,x,y,r=0) => ({type,x,y,r});
const bend=(x,y,r)=>piece('bend',x,y,r), road=(x,y,r=0)=>piece('road',x,y,r);
const bridge=(x,y,r=0)=>piece('bridge',x,y,r), gate=(x,y,r=0)=>piece('gate',x,y,r);
export const harborSolutions = [
  [...starter(),bridge(3,2)],
  [bend(1,2,2),bend(1,1,0),road(2,1),bridge(3,1),road(5,1),bend(6,1,1)],
  [road(1,2),piece('plaza',2,2),road(2,1,1),bridge(3,2),road(5,2)],
  [road(1,3),bend(2,3,2),piece('ramp',2,2,3),bend(2,1,0),road(3,1),road(4,1),road(5,1)],
  [road(1,3),bend(2,3,2),gate(2,2,1),gate(5,1),bend(6,1,1)],
  [bend(1,4,2),road(1,3,1),bridge(1,2,3),bend(1,0,0),road(3,0),road(4,0),bend(5,0,1),bridge(5,1,1),bend(5,4,3)],
  [bend(1,4,2),road(1,3,1),bridge(1,2,3),gate(2,0,2),gate(4,3),piece('ramp',5,3),
    bend(6,3,2),road(6,1,1),bend(6,0,1),road(5,0)],
  ...HARBOR_ATLAS.map((level,i)=>[...starter(level),...atlasPieces(atlasFinishes[i])])
];
