import { positionAt } from './timing.js';

export function reachDistance(from, to) {
  return Math.hypot(from.x - to.x, from.y - to.y);
}

export function withinReach(from, to) {
  return to.y > from.y && reachDistance(from, to) <= 3.25;
}

// 换抓判断用的位置：轮转墙按当前拍的实际握点。
export function gripPosition(wall, id, beat, tick = 64) {
  return wall.rotating ? positionAt(wall, id, beat, tick) : wall.holds.find(point => point.id === id);
}
