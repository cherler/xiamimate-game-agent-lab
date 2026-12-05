import {starter} from '../../src/harbor.mjs';
import {FIRST_EDITION_ATLAS,atlasPieces} from '../../src/harbor-atlas.mjs';
import {outerPlans} from './harbor-outer-plans.mjs';
import {atlasFinishes} from './harbor-atlas-finishes.mjs';

const piece = (type,x,y,r=0) => ({type,x,y,r});
const bend=(x,y,r)=>piece('bend',x,y,r), road=(x,y,r=0)=>piece('road',x,y,r);
const bridge=(x,y,r=0)=>piece('bridge',x,y,r), gate=(x,y,r=0)=>piece('gate',x,y,r);
export const firstEditionSolutions = [
  [...starter(),bridge(3,2)],
  [bend(1,2,2),bend(1,1,0),road(2,1),bridge(3,1),road(5,1),bend(6,1,1)],
  [road(1,2),piece('plaza',2,2),road(2,1,1),bridge(3,2),road(5,2)],
  [road(1,3),bend(2,3,2),piece('ramp',2,2,3),bend(2,1,0),road(3,1),road(4,1),road(5,1)],
  [road(1,3),bend(2,3,2),gate(2,2,1),gate(5,1),bend(6,1,1)],
  [bend(1,4,2),road(1,3,1),bridge(1,2,3),bend(1,0,0),road(3,0),road(4,0),bend(5,0,1),bridge(5,1,1),bend(5,4,3)],
  [bend(1,4,2),road(1,3,1),bridge(1,2,3),gate(2,0,2),gate(4,3),piece('ramp',5,3),
    bend(6,3,2),road(6,1,1),bend(6,0,1),road(5,0)],
  ...FIRST_EDITION_ATLAS.map((level,i)=>[...starter(level),...atlasPieces(atlasFinishes[i])])
];

const newConstructions={
  10:{ferry:'412',road:'631 621 510 100',bend:'611 201'},
  13:{ferry:'110',bridge:'621',bend:'013 642',road:'510 540 440'},
  18:{dial:'222 421',road:'120 211 320 411 520'},
  23:{viaduct:'220',plaza:'310',bend:'210 242',road:'231 140'},
  25:{viaduct:'310',ramp:'540',plaza:'610',bend:'010 642 343',road:'110 210 410 510 631 440 331 321'},
  35:{ferry:'210',dial:'523 541',bend:'013 621',road:'110 631 531 440'},
  36:{ferry:'310',bridge:'130',bend:'033 332',road:'011 021 631'}
};
export const harborSolutions=firstEditionSolutions.map((plan,i)=>newConstructions[i+1]?atlasPieces(newConstructions[i+1]):plan).concat(outerPlans.map(atlasPieces));
export const otherCoastRoutes={
  10:atlasPieces({ferry:'432',bend:'443 133 101',road:'540 121 111'}),
  25:atlasPieces({viaduct:'330',ramp:'540',plaza:'630',bend:'033 642 343',road:'130 230 430 530 440 321 311'}),
  34:harborSolutions[33].filter(p=>!(p.x===3&&[0,1,3].includes(p.y))).concat(gate(3,3,1))
};
