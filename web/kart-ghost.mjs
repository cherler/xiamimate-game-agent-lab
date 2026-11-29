// Ten samples per second are enough for interpolation while keeping a full race
// small enough to store together with its finish time, in one atomic write.
export function sampleDrive(trace,state){
 if(state.countdown>0||state.tick%6!==0&&state.finishTime===null)return;
 const car=state.cars[0];
 trace.push([Math.round(state.time*1000),Math.round(car.z*10)/10,Math.round(car.x*1000)/1000]);
}

export function readKartBest(storage,key){
 try{
  const best=JSON.parse(storage.getItem(key));
  if(!best||!Number.isFinite(best.time)||best.time<=0)return null;
  const trace=best.trace;
  if(!Array.isArray(trace)||trace.length<2||trace.length>1850||trace.some((p,i)=>
   !Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||p[1]<0||Math.abs(p[2])>1.5||
   i>0&&(p[0]<=trace[i-1][0]||p[1]<trace[i-1][1]))||
   trace[0][0]!==0||trace.at(-1)[0]!==Math.round(best.time*1000))return {time:best.time};
  return {time:best.time,trace};
 }catch{return null;}
}
function bracket(trace,value,axis){
 let low=0,high=trace.length-1;
 while(high-low>1){
  const mid=Math.floor((low+high)/2);
  if(trace[mid][axis]<value)low=mid;else high=mid;
 }
 const a=trace[low],b=trace[high],width=b[axis]-a[axis];
 return {a,b,t:width>0?Math.max(0,Math.min(1,(value-a[axis])/width)):0};
}
export function ghostPosition(trace,seconds){
 if(!trace||seconds*1000>trace.at(-1)[0])return null;
 const {a,b,t}=bracket(trace,seconds*1000,0);
 return {ghost:true,z:a[1]+(b[1]-a[1])*t,x:a[2]+(b[2]-a[2])*t,slip:0,name:'个人最佳'};
}
export function ghostTimeAt(trace,z){
 if(!trace||z<0||z>trace.at(-1)[1])return null;
 const {a,b,t}=bracket(trace,z,1);
 return (a[0]+(b[0]-a[0])*t)/1000;
}
