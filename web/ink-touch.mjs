import {screenFraction, screenDelta, rotatedScreen} from './screen-coordinates.mjs';

// Assign a gesture at touchdown. Crossing the other thumb's zone never steals its control.
export function bindInkControls({canvas, movePad, aimPad, diveButton, enabled, move, aimAt, aimAlong, fire, dive}) {
  const field = canvas.parentElement;
  const fingers = new Map();
  function update(e, finger) {
    if (finger.type === 'dive') return;
    if (finger.type === 'point') {
      aimAt(screenFraction(canvas.getBoundingClientRect(), e, rotatedScreen(canvas)));
      return;
    }
    const px=e.clientX-finger.x, py=e.clientY-finger.y;
    const delta = screenDelta(px,py,finger.rotated);
    const distance = Math.hypot(px,py);
    // Let the neutral point follow a long drag. Backtracking never needs the whole screen.
    if(distance>finger.radius){
      finger.x=e.clientX-px*finger.radius/distance;
      finger.y=e.clientY-py*finger.radius/distance;
    }
    const strength = Math.min(1, Math.max(0, (distance-2)/(finger.radius*.82-2)));
    const x = distance ? delta.x/distance*strength : 0;
    const y = distance ? delta.y/distance*strength : 0;
    finger.pad.querySelector('i').style.transform = `translate(${x*finger.radius}px,${y*finger.radius}px)`;
    if (finger.type === 'move') move(x,y);
    else if (strength) aimAlong(x,y);
  }
  function release(id, cancelled) {
    const finger = fingers.get(id);
    if (!finger) return;
    fingers.delete(id);
    if (finger.pad) {
      finger.pad.style.transform = '';
      finger.pad.querySelector('i').style.transform = '';
      delete finger.pad.dataset.held;
    }
    if (finger.type === 'move') move(0,0);
    else if (finger.type === 'dive') {
      diveButton.setAttribute('aria-pressed','false');
      dive(false);
    } else {
      if (finger.type !== 'point' || finger.pointerType !== 'mouse' || cancelled) aimAt(null);
      fire?.(false,cancelled);
    }
    if (field.hasPointerCapture(id)) field.releasePointerCapture(id);
  }
  field.onpointerdown = e => {
    if (!enabled() || e.button !== 0) return;
    let type, floating = false;
    if (movePad.contains(e.target)) type = 'move';
    else if (aimPad.contains(e.target)) type = 'aim';
    else if (diveButton.contains(e.target)) type = 'dive';
    else if (e.target === canvas) {
      const f = screenFraction(canvas.getBoundingClientRect(),e,rotatedScreen(canvas));
      floating = e.pointerType === 'touch' && f.x < .48 && f.y > .34;
      type = floating ? 'move' : 'point';
    } else return;
    const role = type === 'point' ? 'aim' : type;
    if ([...fingers.values()].some(p => p.role === role)) return;
    const finger = {type,role,pointerType:e.pointerType,rotated:rotatedScreen(canvas)};
    if (type === 'move' || type === 'aim') {
      const pad = type === 'move' ? movePad : aimPad;
      const bounds = pad.getBoundingClientRect();
      const cx = bounds.left+bounds.width/2, cy = bounds.top+bounds.height/2;
      const relative=floating||e.pointerType==='touch'||e.pointerType==='pen';
      if (relative) {
        const shift = screenDelta(e.clientX-cx,e.clientY-cy,finger.rotated);
        pad.style.transform = `translate(${shift.x}px,${shift.y}px)`;
      }
      Object.assign(finger,{pad,x:relative?e.clientX:cx,y:relative?e.clientY:cy,radius:Math.min(24,pad.clientWidth*.28)});
      pad.dataset.held = 'true';
    }
    fingers.set(e.pointerId,finger);
    field.setPointerCapture(e.pointerId);
    e.preventDefault();
    if (role === 'aim') fire?.(true,false);
    if (type === 'dive') { diveButton.setAttribute('aria-pressed','true'); dive(true); }
    update(e,finger);
  };
  // Browsers that expose raw samples can update the thumb before the coalesced pointermove.
  if('onpointerrawupdate' in field)field.onpointerrawupdate=e=>{
    const finger=fingers.get(e.pointerId);
    if(!enabled()||!finger)return;
    finger.rawAt=e.timeStamp;
    update(e,finger);
  };
  field.onpointermove = e => {
    if (!enabled()) return;
    const finger = fingers.get(e.pointerId);
    if (finger) {if(finger.rawAt===undefined||e.timeStamp>finger.rawAt)update(e,finger);}
    else if (e.target === canvas && e.pointerType === 'mouse' && ![...fingers.values()].some(p=>p.role==='aim')) {
      aimAt(screenFraction(canvas.getBoundingClientRect(),e,rotatedScreen(canvas)));
    }
  };
  field.onpointerleave = e => { if (e.pointerType === 'mouse' && !fingers.size) aimAt(null); };
  field.onpointerup = e => release(e.pointerId,false);
  field.onpointercancel = e => release(e.pointerId,true);
  field.onlostpointercapture = e => { if (e.target === field) release(e.pointerId,true); };
  field.oncontextmenu = e => e.preventDefault();
  return () => { for (const id of fingers.keys()) release(id,true); };
}
