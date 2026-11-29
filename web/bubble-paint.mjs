import {createBubbleBrush, drawBubbleField} from '../src/bubble-paint.mjs';
export {bubbleViewport, flightAt} from '../src/bubble-paint.mjs';

const bead = createBubbleBrush(() => document.createElement('canvas'));

export function paintBubble(canvas, game, view) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
  const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawBubbleField(context, {width: rect.width, height: rect.height}, game, view, bead);
}
