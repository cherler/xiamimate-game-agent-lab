import {clamp, noise} from './common.mjs';

export const DURATION = 30;
export const FRUIT = ['瓜', '橙', '梨', '莓'];
export const practiceMelon = {kind:0, x:200, y:259, radius:42};
const gravity = 450;

export function newRound(seed = Math.floor(Math.random() * 0xffffffff)) {
  return {seed, elapsed:0, nextWave:0, wave:0, fruit:[], score:0, cuts:0, drinks:0, finished:false};
}

// Bursts have a common apex and adjacent fruit arrive together. A diagonal
// or horizontal sweep can reach all three without waiting for a random alignment.
function launch(round) {
  const wave = round.wave++;
  const random = channel => noise(round.seed, wave, channel);
  const count = wave === 0 || wave % 3 !== 1 ? 3 : 2;
  const center = 159 + random(1) * 82;
  const apex = 135 + random(2) * 100;
  const base = Math.floor(random(3) * FRUIT.length);
  const sign = random(4) < .5 ? 1 : -1;
  const spacing = 64 + random(5) * 12;
  for (let i = 0; i < count; i++) {
    const offset = i - (count - 1) / 2;
    const target = center + offset * spacing;
    const x = clamp(target + sign * (38 + 68 * random(10 + i)), 24, 376);
    const height = apex + offset * (random(6) * 22 - 11);
    const vy = -Math.sqrt(2 * gravity * (529 - height));
    round.fruit.push({
      kind:(base + i) % FRUIT.length, x, y:529, radius:24 + 3 * random(20 + i),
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
  return {kinds:new Set(), bonus:false};
}

export function cut(round, stroke, a, b) {
  if (round.finished || !stroke) return [];
  const hits = round.fruit.filter(fruit => meetsSlice(fruit, a, b));
  for (const fruit of hits) {
    stroke.kinds.add(fruit.kind);
    round.cuts++;
    round.score++;
  }
  if (hits.length) {
    round.fruit = round.fruit.filter(fruit => !hits.includes(fruit));
    if (stroke.kinds.size >= 3 && !stroke.bonus) {
      stroke.bonus = true;
      round.score += 5;
      round.drinks++;
    }
  }
  return hits;
}
