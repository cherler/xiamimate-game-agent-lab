import {HARBOR_ATLAS,FIRST_EDITION_ATLAS,OUTER_ATLAS} from './harbor-atlas.mjs';
const tile = (x, y) => ({x, y});
const part = (type, x, y, r = 0) => ({type, x, y, r});

// Terrain is written north to south. A dot is shore, ~ water, # reef,
// ^ a raised terrace and o a tide-gate socket.
export const HARBOR_LEVELS = [
  {
    id:1, name:'晨光小港', theme:'harbor', hint:'把道路接到灯塔', tool:'bridge',
    map:['...~~..','...~~..','...~~..','...~~..','...~~..'],
    post:tile(0,2), pier:tile(6,2), stamps:[], kit:null,
    start:[part('road',1,2),part('road',2,2),part('road',5,2),
      part('booth',1,0),part('tree',0,1),part('tree',6,4,1)]
  },
  {
    id:2, name:'礁石折巷', theme:'coral', hint:'转一转弯道，绕过礁石', tool:'bend',
    map:['#..~~.#','...~~..','..#~~#.','...~~..','.##~~..'],
    post:tile(0,2), pier:tile(6,2), stamps:[], kit:{bend:3,road:2,bridge:1},
    start:[part('road',2,1),part('road',5,1),part('bend',1,2,0)]
  },
  {
    id:3, name:'鱼市盖印', theme:'market', hint:'先到鱼市盖章，再送往灯塔', tool:'plaza',
    map:['.#.~~..','...~~.#','...~~..','#..~~..','..~~~.#'],
    post:tile(0,2), pier:tile(6,2), stamps:[tile(2,0)], kit:{plaza:1,road:3,bridge:1},
    start:[part('road',1,2),part('road',2,2),part('bridge',3,2),part('road',5,2)]
  },
  {
    id:4, name:'石阶灯塔', theme:'terrace', hint:'石阶的高口接高台', tool:'ramp',
    map:['##^^^^^','..^^^^^','...##^^','...~~##','#..~~..'],
    post:tile(0,3), pier:tile(6,1), stamps:[], kit:{ramp:1,bend:2,road:4},
    start:[part('road',1,3),part('road',4,1),part('road',5,1)]
  },
  {
    id:5, name:'双门渡口', theme:'tide', hint:'把两座潮门的开口朝向道路', tool:'gate',
    map:['.#.~~..','...~~o.','..o~~..','...~~#.','..~~~..'],
    post:tile(0,3), pier:tile(6,2), stamps:[], kit:{gate:2,bend:2,road:1},
    start:[part('road',1,3),part('bend',6,1,1),part('gate',5,1)]
  },
  {
    id:6, name:'双桥巡邮', theme:'lagoon', hint:'跨过两道桥，依次盖满两枚邮戳', tool:'bridge',
    map:['.......','~~~~~~~','~~~~~~~','...#...','...#...'],
    post:tile(0,4), pier:tile(6,4), stamps:[tile(2,0),tile(5,3)], kit:{bridge:2,bend:4,road:3},
    start:[part('bend',1,4,2),part('road',1,3,1),part('road',3,0),part('bend',5,0,1)]
  },
  {
    id:7, name:'星潮夜邮', theme:'night', hint:'过桥盖章，穿过潮门，登上灯塔', tool:'bridge',
    map:['..o#^^^','~~~#.#^','~~~#..^','...#o.^','..##..#'],
    post:tile(0,4), pier:tile(4,0), stamps:[tile(1,0),tile(6,2)],
    kit:{bridge:1,bend:3,road:3,ramp:1,gate:2},
    start:[part('road',1,3,1),part('bend',1,4,0),part('gate',4,3),part('road',6,1,0),part('bend',6,0,1)]
  },
  ...HARBOR_ATLAS,...OUTER_ATLAS
];
export const FIRST_HARBOR = HARBOR_LEVELS[0];
export const harborLevel = value => HARBOR_LEVELS.find(level => String(level.id) === String(value));
export const firstEdition = level => level.edition===2?FIRST_EDITION_ATLAS.find(stop=>stop.id===level.id):level;
// Keep immediate feedback when a mechanism is introduced. Later stops are solved by following the actual mail.
export const teachesConnection = level => !level.order&&(level.id<=8||level.id===15||level.id===22);
export const hasRouteTools = level => level.edition===2||level.routePuzzle===true;
