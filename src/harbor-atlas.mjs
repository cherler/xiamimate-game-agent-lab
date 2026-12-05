import {revisedRoutes} from './harbor-routes.mjs';
import {outerChapters,ticketedLegs} from './harbor-outer-islands.mjs';

// Ports use xy and built pieces use xyr (east, south, west, north).
// f = ferry berth, t = clock socket, x = arcade foundation, o = tide gate.
const tile = code => ({x:Number(code[0]),y:Number(code[1])});
export function atlasPieces(groups){
  return Object.entries(groups).flatMap(([type,cells])=>
    cells.split(' ').map(code=>({type,...tile(code),r:Number(code[2])}))
  );
}
const chapters = ["风帆列岛","钟楼街区","云上拱廊","机关群岛","星灯环邮"];
const themes = ["lagoon","market","terrace","tide","night"];
const hints = ["帆尖指向对岸的系船桩","每盖一枚章，转台顺时针转一格","拱廊上下两条路，各走各的","把两种机关接成一条邮路","按邮戳的顺序安排换乘"];
function stop(id,name,ports,stamps,map,kit,built){
  const chapter=Math.floor((id-8)/7),[post,pier]=ports.split(' ').map(tile);
  return {id,name,chapter:chapters[chapter],theme:themes[chapter],hint:hints[chapter],tool:Object.keys(kit)[0],
    post,pier,stamps:stamps?stamps.split(' ').map(tile):[],map,kit,start:atlasPieces(built)};
}
export const FIRST_EDITION_ATLAS = [
  // 风帆列岛
  stop(8,"白帆初渡","02 62","",
    [".~~~...","..~~~..",".f~~~f.","..~~...","..~...."],{"ferry":1},{}),
  stop(9,"南风码头","04 61","",
    [".f....#",".~.....",".~..#..",".f.#...",".....#."],{"ferry":1,"bend":3,"road":3},{"road":"200 410 510","bend":"301"}),
  stop(10,"逆风归港","64 00","",
    ["..^..^#","^f~~~f^","....#..",".^..#.^","##..^.."],{"ferry":1,"bend":2,"road":2},{"bend":"543"}),
  stop(11,"红伞鱼市","04 62","50",
    ["~~~....",".~~...#",".f~~f..","...~~..","....~~."],{"ferry":1,"plaza":1,"bend":2,"road":3},{"bend":"142"}),
  stop(12,"两岸回函","00 34","61",
    [".~..#..",".~.....",".f~~~f.","..#..~~","......~"],{"ferry":1,"bend":3,"road":3},{"road":"011 131 240","bend":"023"}),
  stop(13,"拱桥换帆","04 63","53",
    ["..f~~f.","..~~~..",".~~~~..",".~.~~..","....~.."],{"ferry":1,"bridge":1,"bend":2,"road":3},{"bridge":"133","bend":"100","road":"521"}),
  stop(14,"山湾候潮","64 00","12",
    ["....f..","~...~..",".^^.~#.","...#f..",".#....."],{"ferry":1,"ramp":1,"plaza":1,"bend":2,"road":3},{"ramp":"211","road":"540 100"}),
  // 钟楼街区
  stop(15,"一刻钟广场","02 62","30",
    ["#^..^^#","^^...^^","...t...","^^#..^.","..^..##"],{"dial":1,"road":5},{"road":"120 220 311 420 520"}),
  stop(16,"钟摆花园","10 04","34",
    ["....~~~","#...~~.","..t.~..",".......","......."],{"dial":1,"bend":3,"road":4},{"road":"331 140","bend":"242"}),
  stop(17,"倒影钟楼","61 00","24",
    [".....~~",".~...~.","....t..","~~.....","~....^."],{"dial":1,"bend":5,"road":6},{"road":"520 320 211 100","bend":"442"}),
  stop(18,"西巷报时","64 50","11",
    [".~~....","..~.~..","..~.~..","...t...","..~...."],{"dial":1,"bend":3,"road":7},{"road":"540 230 121 321 311 400","bend":"343"}),
  stop(19,"桥头换轨","04 64","60",
    ["..#....","......~","..~~t..","...#...",".....#."],{"dial":1,"bridge":1,"bend":4,"road":5},{"bridge":"220","bend":"142 120 400 621","road":"500"}),
  stop(20,"双章摆街","00 62","50 44",
    ["......#","^^t...^",".......",".^...^^","##....."],{"dial":1,"bend":4,"road":8},{"road":"100 310 410 221 520","bend":"243 420"}),
  stop(21,"潮门时差","64 60","10",
    ["o.~....",".~o...#","....t..","...~...","......."],{"dial":1,"gate":2,"bend":4,"road":5},{"gate":"211","road":"540 431 320 411","bend":"443 400"}),
  // 云上拱廊
  stop(22,"云顶拱廊","12 52","",
    ["~~..#..",".~...~.",".^^x^^.","..#..~~",".^^...~"],{"viaduct":1,"road":2},{"road":"220 420"}),
  stop(23,"桥洞灯市","60 04","",
    ["...~...","..~~...","..~^x^.","...~...","......."],{"viaduct":1,"bend":2,"road":6},{"bend":"400","road":"340"}),
  stop(24,"上下两个我","02 30","64",
    ["#...#..","~......","^^^x^^^",".......",".#....."],{"viaduct":1,"ramp":1,"bend":2,"road":8},{"ramp":"633","road":"220 420 520 440 331 311"}),
  stop(25,"阁楼回旋","60 51","13",
    ["#^.^^^^","^..x..^","..#^...","^^^^.^.","..^..##"],{"viaduct":1,"ramp":1,"bend":4,"road":6},{"road":"500 210 410","bend":"300 332"}),
  stop(26,"回形书院","04 02","60",
    [".#^^...","#.^.~~.","..x....","..^~...","^^^...."],{"viaduct":1,"ramp":1,"bend":3,"road":10},{"ramp":"402","bend":"242 622","road":"231 211 520 320 120"}),
  stop(27,"红砖双层街","00 30","62 44",
    ["^.#..~~","^~...~.","^^^x^..","~~.....","~....^."],{"viaduct":1,"ramp":1,"bend":4,"road":7},{"road":"011 120 220 420 530 331 311","bend":"343"}),
  stop(28,"灯影叠桥","64 62","40 02",
    ["...^^..","..~~^..",".~~.x..","..~~^..","..~.^^^"],{"viaduct":1,"ramp":1,"bridge":1,"bend":2,"road":8},{"ramp":"200","bend":"443 000","road":"411 300 100 520"}),
  // 机关群岛
  stop(29,"海钟换乘","04 60","31",
    ["..#....","......~",".#...t.",".f~~~f.",".....#."],{"ferry":1,"dial":1,"bend":4,"road":2},{}),
  stop(30,"高架下的船","04 02","62",
    ["#^^.f~f","^^^..^.","..x....",".^^.#^^","^^^.^.."],{"ferry":1,"viaduct":1,"ramp":1,"bend":2,"road":8},{"bend":"242 200","road":"231 211 520 320 120"}),
  stop(31,"齿轮拱院","02 62","24",
    ["~~...#.",".~....#","^^x.t..","...~~..","....~~."],{"dial":1,"viaduct":1,"ramp":1,"bend":2,"road":6},{"road":"120 231","bend":"401 200"}),
  stop(32,"双岸信标","04 64","40 34",
    ["~~...o.",".~...~.",".f~~f..","..o..~~","..^...."],{"ferry":1,"gate":2,"bend":2,"road":4},{"bend":"142"}),
  stop(33,"高台校钟","60 30","10",
    [".^..~~.",".^.t~~.","..~.~..","....~..","....~.."],{"dial":1,"ramp":1,"bridge":1,"bend":6,"road":3},{"bridge":"410","bend":"612 332 133","road":"111"}),
  stop(34,"拱门彼端","00 34","64",
    ["^..o#..","^......","^^^x^^^",".......",".#...o."],{"viaduct":1,"ramp":1,"gate":2,"bend":2,"road":7},{"gate":"301","road":"011 120 520","bend":"023 621"}),
  stop(35,"潮汐钟摆","00 33","64 34",
    [".^..^^#","..f~~f^","..#..t.","^^#....","..^...."],{"ferry":1,"dial":1,"bend":3,"road":4},{"bend":"542"}),
  // 星灯环邮
  stop(36,"夜船往返","64 21","01",
    ["..~~f~~","....~~.","...~~..","....f..",".~~...."],{"ferry":1,"bridge":1,"bend":4,"road":3},{"bend":"112","road":"221"}),
  stop(37,"长夜报时","04 50","64",
    ["..#.o^~",".~.....","...t...","~...#.o","....^^."],{"dial":1,"ramp":1,"gate":2,"bend":5,"road":4},{"road":"131 220","bend":"300 522"}),
  stop(38,"星河叠岸","00 30","62 13",
    ["^~~....","^.~.~..","^^^x^..",".......",".f~~~f."],{"ferry":1,"viaduct":1,"ramp":1,"bend":3,"road":7},{"road":"011 120 631","bend":"023"}),
  stop(39,"子夜回廊","00 64","34 62",
    ["^.#...#","^.....~","^^^x.t.",".......","~....#."],{"dial":1,"viaduct":1,"ramp":1,"bend":3,"road":8},{"road":"011 120 220 511 400 311","bend":"501"}),
  stop(40,"三更换线","02 61","53 62",
    ["#^^...#","^^.....","^^^x.t.",".^..#..","##.f~~f"],{"ferry":1,"dial":1,"viaduct":1,"ramp":1,"bend":3,"road":6},{"road":"220 511 311 331","bend":"501"}),
  stop(41,"北斗渡廊","04 02","20 51",
    ["~o...#o",".~.....","..x....","..^.~..","^^^f~f."],{"ferry":1,"viaduct":1,"ramp":1,"gate":2,"bend":4,"road":6},{"bend":"242 612","road":"521 531 331"}),
  stop(42,"全港灯会","44 64","62 14",
    ["~~.f~~f","o~...~.",".tx....","..^..o~","..^^^.."],{"ferry":1,"dial":1,"viaduct":1,"ramp":1,"gate":2,"bend":5,"road":7},{"bend":"243 023 543","road":"520 320 131"}),
];

// Keep the original islands addressable by their already-shared, unversioned blueprints.
export const HARBOR_ATLAS=FIRST_EDITION_ATLAS.map(base=>{
  const route=revisedRoutes[base.id];
  if(!route)return base;
  const [post,pier]=route.ports?route.ports.split(' ').map(tile):[base.post,base.pier];
  const kit=route.kit||base.kit;
  return {...base,edition:2,post,pier,map:route.map||base.map,stamps:route.stamps?route.stamps.split(' ').map(tile):base.stamps,
    kit,tool:Object.keys(kit)[0],hint:route.hint,timetable:route.timetable,start:atlasPieces(route.built)};
});

// Keep campaign IDs stable for saved drawings and links. New chapters follow the original 42.
let nextIsland=43;
export const OUTER_ATLAS=outerChapters.flatMap(([chapter,theme,hint,charts])=>
  charts.map(([name,ports,map,kit,built,timetable])=>{
    const [post,pier,...stamps]=ports.split(' ').map(tile);
    const id=nextIsland++,via=ticketedLegs[id];
    const itinerary=via?.flatMap((ride,i)=>ride?[(i===stamps.length?'灯塔':(i+1)+'号邮戳')+(ride==='ferry'?'搭船':'走潮门')]:[]).join(' · ');
    return {id,name,chapter,theme,hint:itinerary||hint,post,pier,stamps,map,kit,timetable,via,
      routePuzzle:true,tool:Object.keys(kit)[0],start:atlasPieces(built)};
  })
);
