import {HALF, HEIGHT} from '../src/pong.mjs';
import {pongGeometry} from './pong-board.mjs';
import {pongTarget} from './arcade-view.mjs';

// A finger can start anywhere on the court. Track its travel, so lifting and
// repositioning the thumb never teleports the paddle to the point of contact.
export function bindPongDrag(canvas,{active,view,paddle,move}) {
  let finger=null;
  const coordinate=(e,side)=>side==='top'||side==='bottom'?e.clientX:e.clientY;
  function mouseAim(e) {
    const side=view(),g=pongGeometry(canvas,side),rect=canvas.getBoundingClientRect();
    move(Math.round(pongTarget(side,(e.clientX-rect.left-g.x)/g.scale,(e.clientY-rect.top-g.y)/g.scale)));
  }
  function drag(e) {
    if(e.pointerId!==finger?.id)return;
    const position=coordinate(e,finger.side),delta=(position-finger.position)*finger.gain;
    finger.position=position;
    finger.target=Math.max(HALF,Math.min(HEIGHT-HALF,finger.target+delta));
    move(Math.round(finger.target));
  }
  function cancel() {
    const id=finger?.id;
    finger=null;
    if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active()||finger||e.button!==0)return;
    canvas.focus({preventScroll:true});
    if(e.pointerType==='mouse'){mouseAim(e);return;}
    e.preventDefault();
    const side=view(),g=pongGeometry(canvas,side);
    if(!(g.scale>0))return;
    const sign=side==='top'||side==='right'?-1:1;
    finger={id:e.pointerId,side,position:coordinate(e,side),target:paddle(),gain:1.15*sign/g.scale};
    canvas.setPointerCapture(e.pointerId);
    move(Math.round(finger.target));
  });
  canvas.addEventListener('pointermove',e=>{
    if(!active())return;
    if(finger)drag(e);
    else if(e.pointerType==='mouse')mouseAim(e);
  });
  canvas.addEventListener('pointerup',e=>{
    if(finger?.id!==e.pointerId)return;
    if(active())drag(e);
    cancel();
  });
  for(const type of ['pointercancel','lostpointercapture']){
    canvas.addEventListener(type,e=>{if(e.pointerId===finger?.id)cancel();});
  }
  return cancel;
}
