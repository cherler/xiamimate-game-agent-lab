import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,aimAt,beacons,bellShells,cancelCast,charge,createEncounter,flowerWicks,freezeSeconds,harborLights,nextUndiscovered,readJournal,reflection,releaseCast,setArenaSize,spiritPosition,startCast} from '../src/spirit.mjs';
import {handPose,previewPoint,SpellHand} from '../src/spirit-gesture.mjs';

function charged(g,spell,point=spiritPosition(g)){
  assert.ok(startCast(g,spell,point));advance(g,.6);assert.equal(charge(g),1);
}
test('引星可以拖到目标，不能点按或套空，捕捉只登记一次',()=>{
  const g=createEncounter();setArenaSize(g,1100,600);
  startCast(g,'gravity',g.aim);assert.equal(releaseCast(g),'fizzle');
  charged(g,'gravity',{x:.94,y:.24});assert.equal(releaseCast(g),'miss');advance(g,1);
  charged(g,'gravity',{x:.03,y:.07});aimAt(g,spiritPosition(g));assert.equal(releaseCast(g),'capture');
  assert.equal(releaseCast(g),null);assert.equal(startCast(g,'ember',g.aim),false);
  assert.equal(advance(g,1),null);assert.equal(advance(g,.5),'stamp');assert.equal(advance(g,4),null);
});
test('藤巢挡住引星，流火必须命中；藤巢散开后才能登记灯穗',()=>{
  const g=createEncounter(1);setArenaSize(g,390,750);
  charged(g,'gravity');assert.equal(releaseCast(g),'blocked');
  charged(g,'ember',{x:.03,y:.05});assert.equal(releaseCast(g),'launch');
  assert.equal(startCast(g,'gravity',g.aim),false);assert.equal(advance(g,.39),'flare');assert.ok(g.covered);
  charged(g,'ember');releaseCast(g);assert.equal(advance(g,.25),null);assert.ok(g.covered);
  assert.equal(advance(g,.16),'bloom');assert.equal(g.spell,'gravity');assert.equal(g.covered,false);assert.ok(g.charredAt>0);
  charged(g,'gravity');assert.equal(releaseCast(g),'capture');assert.equal(advance(g,1.49),'stamp');
  assert.equal(g.phase,'caught');assert.equal(advance(g,4),null);
});
test('中断施法保留场地和图鉴，图鉴排除无效旧记录',()=>{
  const g=createEncounter(1);charged(g,'ember');cancelCast(g);
  assert.equal(releaseCast(g),null);assert.ok(g.covered);assert.equal(g.flight,null);
  assert.deepEqual(readJournal('[1,1,42,0]'),[0,1]);assert.deepEqual(readJournal('broken'),[]);
});
const at={x:.52,y:.55};
const open={other:3,index:true,gap:.81,open:true,closedFist:false,finger:at,palm:at,pinch:at};
const pinch={...open,gap:.14,open:false,index:false};
const fist={...pinch,other:0,closedFist:true};
function hold(hand,pose,t){hand.sample(pose,t);return hand.sample(pose,t+80);}
test('两种手势必须先张掌，握住不重放，张手释放使用蓄力时的落点',()=>{
  for(const [pose,spell] of [[pinch,'gravity'],[fist,'ember']]){
    const h=new SpellHand();assert.notEqual(hold(h,pose,0).kind,'start');
    hold(h,open,100);assert.equal(hold(h,pose,200).spell,spell);assert.equal(h.held,spell);
    assert.equal(h.sample(pose,420).kind,'aim');
    const moved={...open,finger:{x:.1,y:.1}};
    assert.deepEqual(hold(h,moved,450),{kind:'release',spell,point:at});
    assert.equal(h.sample(open,580).kind,'aim');
  }
});
test('丢手或检测卡顿会撤销蓄力，镜头里直接出现捏合手势不会施放',()=>{
  const h=new SpellHand();hold(h,open,0);hold(h,pinch,100);
  assert.equal(h.sample(null,220).kind,'waiting');assert.equal(h.sample(null,430).kind,'cancel');
  assert.notEqual(hold(h,pinch,500).kind,'start');
  hold(h,open,640);hold(h,fist,750);assert.equal(h.sample(open,1350).kind,'cancel');
});
test('张开的手识别与画面裁切、镜像使用相同坐标',()=>{
  const pts=Array.from({length:21},()=>({x:.5,y:.78}));
  for(const [i,xx] of [[5,.36],[9,.46],[13,.56],[17,.65]]){
    for(let j=0;j<4;j++)pts[i+j]={x:xx,y:.55-.11*j};
  }
  pts[4]={x:.18,y:.57};assert.ok(handPose(pts,640,480).open);
  assert.equal(handPose(pts.slice(1)),null);assert.deepEqual(previewPoint({x:.75,y:.5},640,480,480,360),{x:.25,y:.5});
  assert.ok(previewPoint({x:.75,y:.5},640,480,360,720).x<0);
});

test('旧图鉴接续第一个未探索海湾，集齐后可以再访',()=>{
  assert.equal(nextUndiscovered(readJournal('[0,1]')),2);
  assert.equal(nextUndiscovered(readJournal('[0,1,2,3]')),4);
  assert.equal(nextUndiscovered(readJournal('[0,1,2,3,4,5,6,7]')),0);
  assert.equal(nextUndiscovered(readJournal('[2]')),0);
});
function releaseOnTarget(g,spell){
  charged(g,spell);aimAt(g,spiritPosition(g));return releaseCast(g);
}
test('追浪需要命中凝霜，解冻从原地平滑恢复，凝霜可重试',()=>{
  const g=createEncounter(2);setArenaSize(g,400,730);
  assert.equal(releaseOnTarget(g,'gravity'),'slipped');
  charged(g,'frost',{x:.99,y:.03});assert.equal(releaseCast(g),'iceMiss');
  assert.equal(releaseOnTarget(g,'frost'),'frozen');const pos=spiritPosition(g);
  assert.equal(g.spell,'gravity');advance(g,freezeSeconds-.02);assert.deepEqual(spiritPosition(g),pos);
  assert.equal(advance(g,.03),'thaw');const moved=spiritPosition(g);
  assert.ok(Math.abs(pos.x-moved.x)<.004);assert.notDeepEqual(pos,moved);assert.equal(g.spell,'frost');
  assert.equal(releaseOnTarget(g,'gravity'),'slipped');
  assert.equal(releaseOnTarget(g,'frost'),'frozen');assert.equal(releaseOnTarget(g,'gravity'),'capture');
});
test('必须在一次施法中从亮灯牵到暗灯，解除雷印后才可以冰冻与捕捉',()=>{
  const g=createEncounter(3);setArenaSize(g,1000,600);const [source,receiver]=beacons(g);
  assert.equal(releaseOnTarget(g,'frost'),'sealed');assert.equal(releaseOnTarget(g,'gravity'),'sealed');
  for(const end of [source,receiver]){charged(g,'arc',end);assert.equal(releaseCast(g),'unlinked');}
  assert.ok(g.sealed);charged(g,'arc',receiver);aimAt(g,source);assert.equal(releaseCast(g),'unlinked');
  charged(g,'arc',source);cancelCast(g);charged(g,'arc',receiver);assert.equal(releaseCast(g),'unlinked');
  charged(g,'arc',source);aimAt(g,receiver);assert.equal(releaseCast(g),'linked');assert.equal(g.spell,'frost');
  assert.equal(releaseOnTarget(g,'gravity'),'slipped');
  assert.equal(releaseOnTarget(g,'frost'),'frozen');assert.equal(releaseOnTarget(g,'gravity'),'capture');
});
test('食指和双指只在相应海湾启用，张掌使用最后一帧有效的瞄准位置',()=>{
  for(const [shape,spell] of [[{one:true},'arc'],[{two:true},'frost']]){
    const gesture=new SpellHand(),point={x:.24,y:.42},pose={...open,...shape,open:false,other:0,fork:point,finger:point};
    hold(gesture,open,0);gesture.sample(pose,100,['gravity']);assert.equal(gesture.sample(pose,180,['gravity']).kind,'aim');
    gesture.sample(pose,200,[spell]);assert.equal(gesture.sample(pose,280,[spell]).kind,'start');
    const next={x:.75,y:.50};gesture.sample({...pose,finger:next,fork:next},350,[spell]);
    assert.deepEqual(hold(gesture,open,400),{kind:'release',point:next,spell});
  }
});
test('三只铜壳的双响线索能走通每个位置，空壳与空放不会授印',()=>{
  for(const roll of [.05,.5,.99]){
    const g=createEncounter(4,roll);setArenaSize(g,390,750);const shells=bellShells(g);
    charged(g,'gravity',shells[(g.variant+1)%3]);assert.equal(releaseCast(g),'hollow');
    charged(g,'gravity',{x:.98,y:.1});assert.equal(releaseCast(g),'miss');
    charged(g,'gravity',shells[g.variant]);assert.equal(releaseCast(g),'capture');assert.equal(advance(g,1.5),'stamp');
  }
});
test('花房任意顺序点灯，重复或打空不会点亮另一盏',()=>{
  for(const order of [[0,1],[1,0]]){
    const g=createEncounter(5);setArenaSize(g,920,580);const lamps=flowerWicks(g);
    function ignite(p){charged(g,'ember',p);releaseCast(g);return advance(g,.4);}
    assert.equal(ignite({x:.04,y:.03}),'flare');assert.equal(releaseOnTarget(g,'gravity'),'coldWicks');
    assert.equal(ignite(lamps[order[0]]),'kindle');assert.equal(ignite(lamps[order[0]]),'warmWick');
    assert.equal(releaseOnTarget(g,'gravity'),'coldWicks');assert.equal(ignite(lamps[order[1]]),'awaken');
    assert.equal(g.spell,'gravity');assert.equal(releaseOnTarget(g,'gravity'),'capture');
  }
});
test('凝霜打到倒影会穿过，真身在两侧都能被冻住，冰融后可重试',()=>{
  for(const roll of [.04,.55]){
    const g=createEncounter(6,roll);setArenaSize(g,320,650);
    charged(g,'frost');aimAt(g,reflection(g));assert.equal(releaseCast(g),'mirage');assert.equal(g.frozenUntil,0);
    assert.equal(releaseOnTarget(g,'gravity'),'slipped');assert.equal(releaseOnTarget(g,'frost'),'frozen');
    advance(g,freezeSeconds+.05);assert.equal(releaseOnTarget(g,'frost'),'frozen');assert.equal(releaseOnTarget(g,'gravity'),'capture');
  }
});
test('归航可以一笔或分两次过中灯，取消、跳过和反向不能点亮，幼鲸入港后才留印',()=>{
  for(const continuous of [false,true]){
    const g=createEncounter(7);setArenaSize(g,844,390);const [a,b,c]=harborLights(g);
    function trace(...points){charged(g,'arc',points[0]);for(const point of points.slice(1))aimAt(g,point);return releaseCast(g);}
    assert.equal(releaseOnTarget(g,'gravity'),'darkHarbor');assert.equal(trace(a,c),'unlinked');
    assert.equal(trace(c,b),'unlinked');charged(g,'arc',a);aimAt(g,b);cancelCast(g);assert.equal(g.legs,0);
    if(continuous)assert.equal(trace(a,b,c),'homeLit');
    else{
      assert.equal(trace(a,b),'waypoint');assert.equal(g.legs,1);assert.equal(trace(a,c),'unlinked');
      assert.equal(trace(b,c),'homeLit');
    }
    assert.equal(g.legs,2);assert.equal(g.spell,'gravity');assert.equal(releaseOnTarget(g,'gravity'),'capture');
    assert.equal(advance(g,1.49),null);assert.equal(advance(g,1.23),'stamp');assert.equal(advance(g,4),null);
  }
});
