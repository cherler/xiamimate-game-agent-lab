import {clamp, noise} from './common.mjs';

export const DURATION = 30;
export const FRUIT = ['瓜', '橙', '梨', '莓'];
export const practiceMelon = {kind:0, x:200, y:259, radius:42};
const gravity = 450;

function nextOrder(seed,index) {
  const first=Math.floor(noise(seed,index,61)*4);
  const second=(first+1+Math.floor(noise(seed,index,62)*3))%4;
  const pair=index%2===1;
  const kinds=[first,second];
  if(!pair&&index>=2)kinds.push((first+2)%4===second?(first+3)%4:(first+2)%4);
  return {pair,kinds,filled:0};
}
export function newRound(seed = Math.floor(Math.random() * 0xffffffff), mode='classic') {
  return {seed,mode,elapsed:0,nextWave:0,wave:0,fruit:[],score:0,cuts:0,drinks:0,finished:false,
    served:0,harvestDue:false,order:mode==='orders'?nextOrder(seed,0):null};
}

// Bursts have a common apex and adjacent fruit arrive together. A diagonal
// or horizontal sweep can reach all three without waiting for a random alignment.
function launch(round) {
  const wave = round.wave++;
  const random = channel => noise(round.seed, wave, channel);
  const order=round.order, golden=round.harvestDue;
  round.harvestDue=false;
  const regularCount=order||wave%3!==1?3:2;
  const count=golden?5:regularCount;
  const center = order?200:159 + random(1) * 82;
  const apex = 135 + random(2) * 100;
  const base = Math.floor(random(3) * FRUIT.length);
  const sign = random(4) < .5 ? 1 : -1;
  const spacing = golden?53:order?92:64+random(5)*12;
  let kinds=Array.from({length:count},(_,i)=>(base+i)%FRUIT.length);
  if(order&&!golden){
    // Every regular crate contains the whole ticket. For a double cut its two fruits stay adjacent.
    kinds=[...order.kinds];
    if(kinds.length<3){
      const spare=[0,1,2,3].filter(k=>!kinds.includes(k));
      const index=order.pair?(random(54)<.5?0:2):Math.floor(random(54)*3);
      kinds.splice(index,0,spare[Math.floor(random(55)*spare.length)]);
    }
    if(random(56)<.5)kinds.reverse();
  }
  for (let i = 0; i < count; i++) {
    const offset = i - (count - 1) / 2;
    const target = center + offset * spacing;
    const x = clamp(target + sign * (38 + 68 * random(10 + i)), 24, 376);
    const height = apex + offset * (random(6) * 22 - 11);
    const vy = -Math.sqrt(2 * gravity * (529 - height));
    round.fruit.push({
      kind:kinds[i],golden,x,y:529,radius:(golden?19:24)+3*random(20+i),
      vx:(target - x) / (-vy / gravity), vy, angle:(random(30 + i) - .5) * .8,
      spin:(random(40 + i) - .5) * 1.8
    });
  }
  round.nextWave += 2.05 - .32 * Math.min(1, round.elapsed / DURATION);
}

export function advance(round, seconds) {
  if (round.finished || seconds <= 0) return;
  const dt = Math.min(seconds, DURATION - round.elapsed);
  round.elapsed += dt;
  for (const fruit of round.fruit) {
    fruit.x += fruit.vx * dt;
    fruit.y += fruit.vy * dt + .5 * gravity * dt * dt;
    fruit.vy += gravity * dt;
    fruit.angle += fruit.spin * dt;
  }
  round.fruit = round.fruit.filter(f => f.y <= 565);
  if (round.elapsed >= DURATION) {
    round.finished = true;
    return;
  }
  if (round.elapsed >= round.nextWave) launch(round);
}

export function meetsSlice(fruit, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, squared = dx * dx + dy * dy;
  if (!squared) return false;
  const t = clamp(((fruit.x - a.x) * dx + (fruit.y - a.y) * dy) / squared, 0, 1);
  return Math.hypot(fruit.x - (a.x + t * dx), fruit.y - (a.y + t * dy)) <= fruit.radius;
}

export function beginSlice() {
  return {kinds:new Set(),bonus:false,orderIndex:null,ingredients:[],harvestHits:0};
}

function serve(round){
  round.score+=round.order.pair?12:8;
  round.served++;
  if(round.served%3===0)round.harvestDue=true;
  round.order=nextOrder(round.seed,round.served);
}
export function finishSlice(round,stroke){
  if(round.finished||!round.order?.pair||stroke?.orderIndex!==round.served)return false;
  const kinds=round.order.kinds;
  if(stroke.ingredients.length!==2||!kinds.every(k=>stroke.ingredients.includes(k)))return false;
  serve(round);return true;
}
export function cut(round, stroke, a, b) {
  if (round.finished || !stroke) return [];
  const hits = round.fruit.filter(fruit => meetsSlice(fruit, a, b));
  if(round.order){
    // A long, fast stroke can hit multiple fruit between input samples. Read them in blade order.
    const dx=b.x-a.x,dy=b.y-a.y;
    hits.sort((f,g)=>(f.x-g.x)*dx+(f.y-g.y)*dy);
    if(hits.some(f=>!f.golden))stroke.orderIndex??=round.served;
  }
  for (const fruit of hits) {
    stroke.kinds.add(fruit.kind);
    round.cuts++;
    round.score++;
    if(fruit.golden)round.score+=++stroke.harvestHits;
    else if(round.order&&stroke.orderIndex===round.served){
      const order=round.order,k=fruit.kind;
      stroke.ingredients.push(k);
      if(!order.pair){
        order.filled=k===order.kinds[order.filled]?order.filled+1:Number(k===order.kinds[0]);
        if(order.filled===order.kinds.length)serve(round);
      }
    }
  }
  if (hits.length) {
    round.fruit = round.fruit.filter(fruit => !hits.includes(fruit));
    if (!round.order && stroke.kinds.size >= 3 && !stroke.bonus) {
      stroke.bonus = true;
      round.score += 5;
      round.drinks++;
    }
  }
  return hits;
}
