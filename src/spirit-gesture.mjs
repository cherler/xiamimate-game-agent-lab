// Coordinates stay in camera pixels for the finger tests, including non-square frames.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function center(points) {
  return {x:points.reduce((sum,p)=>sum+p.x,0)/points.length,y:points.reduce((sum,p)=>sum+p.y,0)/points.length};
}
export function handPose(landmarks, width=1, height=1) {
  if(landmarks?.length!==21 || !landmarks.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))) return null;
  const p=landmarks.map(q=>({x:q.x*width,y:q.y*height}));
  const palm=dist(p[0],p[9]);
  if(palm<.001) return null;
  function extended(base,mid,tip) {
    const a=p[base],b=p[mid],c=p[tip];
    const alignment=((b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y))/Math.max(.001,dist(a,b)*dist(b,c));
    return alignment>.48 && dist(c,p[0])>dist(b,p[0])+palm*.12;
  }
  const middle=extended(9,10,12),ring=extended(13,14,16),little=extended(17,18,20);
  const other=Number(middle)+Number(ring)+Number(little);
  const index=extended(5,6,8);
  const gap=dist(p[4],p[8])/palm;
  const pinch=center([landmarks[4],landmarks[8]]);
  const knuckles=center([landmarks[5],landmarks[9],landmarks[13],landmarks[17]]);
  return {other,index,gap,pinch,palm:knuckles,finger:landmarks[8],fork:center([landmarks[8],landmarks[12]]),
    two:index&&middle&&!ring&&!little&&gap>.38,one:index&&other===0&&gap>.48,open:index&&other>=2&&gap>.48,
    closedFist:!index&&other===0&&[8,12,16,20].every(i=>dist(p[i],p[0])<palm*1.25)};
}
// The camera preview uses object-fit:cover and a mirrored front camera.
export function previewPoint(p,videoWidth,videoHeight,width,height) {
  const scale=Math.max(width/videoWidth,height/videoHeight);
  return {x:.5-(p.x-.5)*videoWidth*scale/width,y:.5+(p.y-.5)*videoHeight*scale/height};
}
export class SpellHand {
  constructor(){this.reset();}
  reset(){this.armed=false;this.held=null;this.candidate='';this.since=0;this.lastSeen=-Infinity;this.lastAim=null;}
  sample(pose,now,available=['gravity','ember','frost','arc']) {
    if(!pose) {
      this.candidate='';
      if(now-this.lastSeen>190) {
        const held=this.held;this.reset();
        return {kind:held?'cancel':'absent'};
      }
      return {kind:'waiting'};
    }
    // A gap in inference must never turn a changed pose into a release.
    if(now-this.lastSeen>330 && this.lastSeen!==-Infinity) {
      const held=this.held;this.reset();this.lastSeen=now;
      if(held) return {kind:'cancel'};
    }
    this.lastSeen=now;
    let wants='';
    if(this.held==='gravity')wants=pose.gap>.50&&!pose.closedFist?'open':'';
    else if(pose.open)wants='open';
    else if(!this.held){
      const spell=pose.closedFist?'ember':pose.two?'frost':pose.one?'arc':pose.gap<.31&&pose.other>=1?'gravity':'';
      if(available.includes(spell))wants=spell;
    }
    const active=this.held||wants;
    const aim=active==='ember'?pose.palm:active==='gravity'?pose.pinch:active==='frost'?pose.fork:pose.finger;
    if(wants!=='open'||!this.held)this.lastAim=aim;
    if(wants!==this.candidate){this.candidate=wants;this.since=now;}
    if(wants && now-this.since>=65) {
      if(wants==='open') {
        const held=this.held;this.armed=true;this.held=null;
        if(held)return {kind:'release',spell:held,point:this.lastAim};
      }else if(this.armed && !this.held) {
        this.held=wants;this.armed=false;return {kind:'start',spell:wants,point:aim};
      }
    }
    return {kind:'aim',point:this.held&&wants==='open'?this.lastAim:aim,open:pose.open};
  }
}
