import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from './playwright.mjs';
import {sitePreview} from './site-preview.mjs';
import {harborLevel,HARBOR_LEVELS} from '../src/harbor-levels.mjs';
import {PARTS,encodePlan,placementError,kitTypes,starter,COLS,ROWS,directions,ferryLanding} from '../src/harbor.mjs';
import {projection,screenCell} from '../web/harbor-art.mjs';

const server=await sitePreview('/bay/');await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/bay/';
const b=await chromium.launch(),level=harborLevel(36),errors=[];
const picked='.harbor-palette [aria-pressed=true]';
async function visit(page,l,plan){
  await page.goto(base+'#build?level='+l.id+'&v='+(l.edition||1)+'&plan='+encodePlan(plan));
  await page.locator('#build[data-level="'+l.id+'"] .harbor-board').waitFor();
}
async function point(page,l,part,touch=false){
  const box=await page.locator('.harbor-board').boundingBox(),view=projection(box.width,box.height,l),at=screenCell(view,part.x,part.y);
  if(touch)await page.touchscreen.tap(box.x+at.x,box.y+at.y);else await page.mouse.click(box.x+at.x,box.y+at.y);
  return {view,at};
}
function meanColor(c,{color,x,y,r}){
  const ctx=c.getContext('2d'),scale=c.width/c.clientWidth,ox=Math.max(0,Math.floor((x-r)*scale)),oy=Math.max(0,Math.floor((y-r)*scale));
  const w=Math.min(c.width-ox,Math.ceil(r*scale*2)),h=Math.min(c.height-oy,Math.ceil(r*scale*2)),data=ctx.getImageData(ox,oy,w,h).data;
  let px=0,py=0,n=0;
  for(let i=0;i<data.length;i+=4)if(data[i]===color[0]&&data[i+1]===color[1]&&data[i+2]===color[2]){
    px+=ox+(i/4)%w;py+=oy+Math.floor(i/(4*w));n++;
  }
  return n?[px/n/scale,py/n/scale]:null;
}
try{
  await mkdir('.runtime/harbor-selection',{recursive:true});
  for(const touch of [false,true]){
    const page=await b.newPage(touch?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1200,height:900}});
    page.on('pageerror',e=>errors.push(e.message));
    const boat={type:'ferry',x:3,y:4,r:0},plan=starter(level).map(p=>p.type==='ferry'?boat:p);
    await visit(page,level,plan);const {view,at}=await point(page,level,boat,touch);
    const board=page.locator('.harbor-board'),status=page.locator('.harbor-status'),turn=page.locator('[data-act=turn]');
    for(let r=0;r<4;r++){
      assert.equal(await page.locator(picked).count(),0);assert.ok(await page.locator('[data-act=remove]').isEnabled());
      assert.match(await status.textContent(),new RegExp(['右下','左下','左上','右上'][r]));
      assert.match(await status.textContent(),ferryLanding(level,{...boat,r})?/开航后可渡/:/未对准渡口/);
      const [dx,dy]=directions[r],fx=dx*view.u[0]+dy*view.v[0],fy=dx*view.u[1]+dy*view.v[1];
      for(const [color,height] of [[[222,99,70],3.4],[[255,203,98],0]]){
        const pt=await board.evaluate(meanColor,{color,x:at.x,y:at.y,r:32*view.s});
        assert.ok(pt,'船头与箭头在休航时也应可见');
        const x=pt[0]-at.x,y=pt[1]-at.y+height*view.s;
        assert.ok((fx*x+fy*y)/(Math.hypot(fx,fy)*Math.hypot(x,y))>.84,'船头和箭头须对准实际航向');
      }
      if(r===2&&touch)await page.screenshot({path:'.runtime/harbor-selection/level36.png'});
      if(touch)await turn.tap();else{await board.focus();await page.keyboard.press('r');}
    }
    await page.locator('[data-part=bend]').click();assert.equal(await page.locator(picked).count(),1);assert.ok(await page.locator('[data-act=remove]').isDisabled());
    await page.locator('[data-part=ferry]').click();assert.equal(await page.locator(picked).count(),0);assert.ok(await page.locator('[data-act=remove]').isEnabled());
    await page.close();
  }
  const page=await b.newPage({viewport:{width:1150,height:850}});page.on('pageerror',e=>errors.push(e.message));
  for(const type of Object.keys(PARTS)){
    const l=HARBOR_LEVELS.find(l=>kitTypes(l).includes(type)),candidates=[];
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)for(let r=0;r<4;r++){
      const p={type,x,y,r};if(!placementError([],p,-1,l))candidates.push(p);
    }
    const p=candidates[0];assert.ok(p,type);await visit(page,l,[p]);await point(page,l,p);
    assert.ok(await page.locator('[data-act=remove]').isEnabled(),type);
    assert.equal(await page.locator(picked).count(),0,type+' 的零件盒不能与棋盘同时选中');
  }
  assert.deepEqual(errors,[]);console.log('第 36 关四个船头、泊位和休航箭头在横竖布局通过，全部 11 类积木仅有一个选中来源');
}finally{await b.close();server.close();}
