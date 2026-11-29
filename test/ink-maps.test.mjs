import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInk, INK_RULES, wallAt } from '../src/ink.mjs';

// Flood the floor with the actual ball radius so openings too thin to use fail.
function walkableFloor(map, spacing) {
  const cells = new Set();
  for (let y = spacing / 2; y < INK_RULES.height; y += spacing) {
    for (let x = spacing / 2; x < INK_RULES.width; x += spacing) {
      if (!wallAt(map, x, y, INK_RULES.radius)) cells.add(`${x},${y}`);
    }
  }
  return cells;
}

for (const map of ['locks', 'atrium']) {
  test(`${map}: 每个出生点都能走到全部通路，没有封闭的可行走区域`, () => {
    const { players } = createInk({ map });
    const spacing = INK_RULES.cell;
    const floor = walkableFloor(map, spacing);
    const snap = value => (Math.floor(value / spacing) + 0.5) * spacing;
    const queue = [[snap(players[0].x), snap(players[0].y)]];
    const reached = new Set([queue[0].join(',')]);
    const steps = [[0, spacing], [0, -spacing], [spacing, 0], [-spacing, 0]];

    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      for (const [dx, dy] of steps) {
        const next = [x + dx, y + dy], key = next.join(',');
        if (!floor.has(key) || reached.has(key)) continue;
        reached.add(key);
        queue.push(next);
      }
    }
    assert.equal(reached.size, floor.size);
    for (const player of players) {
      assert.ok(reached.has([snap(player.x), snap(player.y)].join(',')));
    }
  });
}
