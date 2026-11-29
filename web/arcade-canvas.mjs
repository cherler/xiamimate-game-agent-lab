export const color=['#79ded1','#ffa487'];
export function rounded(ctx,x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
export function circle(ctx,x,y,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
export function line(ctx,x1,y1,x2,y2,width,stroke){
  ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}

export function prepareBoard(canvas,g){
  if(!(g.scale>0))return null;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const pw=Math.round(g.w*dpr),ph=Math.round(g.h*dpr);
  if(pw!==canvas.width||ph!==canvas.height){canvas.width=pw;canvas.height=ph;}
  const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
  c.fillStyle='#17354a';c.fillRect(0,0,g.w,g.h);
  return c;
}
