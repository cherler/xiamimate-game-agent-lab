import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,aimAt,cancelCast,charge,createEncounter,readJournal,releaseCast,setArenaSize,spiritPosition,startCast} from '../src/spirit.mjs';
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
