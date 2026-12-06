const TAU=Math.PI*2;
export function oval(c,x,y,rx,ry,color,angle=0){
  if(rx<=0||ry<=0)return;c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fill();
}
export function poly(c,pts,color){
  c.fillStyle=color;c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.closePath();c.fill();
}
export function line(c,pts,color,w=1){
  c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();
}
export function ring(c,x,y,rx,ry,color,w=1,start=0,end=TAU,angle=0){
  if(rx<=0||ry<=0)return;c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(x,y,rx,ry,angle,start,end);c.stroke();
}
export function light(c,x,y,r,inner,outer){
  const grad=c.createRadialGradient(x,y,0,x,y,Math.max(1,r));grad.addColorStop(0,inner);grad.addColorStop(1,outer);oval(c,x,y,r,r,grad);
}
export function spark(c,x,y,r,color){poly(c,[[x,y-r],[x+r*.22,y-r*.22],[x+r*.7,y],[x+r*.22,y+r*.22],[x,y+r],[x-r*.22,y+r*.22],[x-r*.7,y],[x-r*.22,y-r*.22]],color);}
