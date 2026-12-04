import {delivery,sameCell} from './harbor.mjs';

// Each optional order uses an existing island and the ordinary placement rules.
export const commissions={
  11:{name:'五件快递',hint:'最多用 5 件积木，把信送到灯塔',limit:5},
  20:{name:'倒序双章',hint:'转台 → ① 南章 → 转台 → ② 北章',reverseStamps:true,dialSeats:[[2,1],[4,2]],extraKit:{plaza:1}},
  32:{name:'末班回信',hint:'☀ 渡船去灯塔 → ☾ 潮门回邮局',returnMail:true,extraKit:{plaza:2}}
};

export function commissionBoard(base){
  const order=commissions[base.id];
  if(!order)return null;
  let map=base.map;
  if(order.dialSeats){
    const rows=map.map(row=>[...row]);
    for(const [x,y] of order.dialSeats)rows[y][x]='T'; // An unused brass seat can carry an ordinary road.
    map=rows.map(row=>row.join(''));
  }
  return {...base,order,map,hint:order.hint,kit:{...base.kit,...order.extraKit},
    stamps:order.reverseStamps?[...base.stamps].reverse():base.stamps};
}

export function mailTrip(plan,level){
  const order=level.order;
  const outward=delivery(plan,level,{gatesOpen:!order?.returnMail});
  if(!outward.arrived||!order)return outward;
  if(order.limit&&plan.length>order.limit){
    return {...outward,arrived:false,reason:'budget',over:plan.length-order.limit};
  }
  if(order.reverseStamps){
    const dial=plan.find(p=>p.type==='dial'),[south,north]=outward.stampSteps;
    const passed=leg=>dial&&leg.some(tile=>sameCell(tile,dial));
    if(!passed(outward.path.slice(0,south))||!passed(outward.path.slice(south+1,north))){
      return {...outward,arrived:false,reason:'missedDial'};
    }
  }
  if(!order.returnMail)return outward;
  if(!outward.sails.length)return {...outward,arrived:false,reason:'missedFerry'};
  // Both legs use the same built board, including junctions at the stamped counters.
  const turnaround=outward.path.length-1;
  const reply=delivery(plan,level,{start:level.pier,destination:level.post,stamps:[],initialStamps:outward.stampSteps.length,ferries:false});
  const missedGate=reply.arrived&&!reply.warps.length;
  return {...reply,arrived:reply.arrived&&!missedGate,reason:missedGate?'missedGate':reply.reason,
    turnaround,path:[...outward.path,...reply.path.slice(1)],stampSteps:outward.stampSteps,
    sails:outward.sails,warps:reply.warps.map(step=>step+turnaround)};
}
