import { gripCost } from './holds.js';
import { reachDistance, SPAN_LIMIT } from './reach.js';
import { effectiveDistance } from './footwork.js';

export const capacity = 12;

// foot 为当前踩稳且仍可支撑的脚点对象；缺省时与原规则完全一致。
export function moveCost(wall, from, to, foot = null) {
  const distance = foot ? effectiveDistance(from, to, foot) : reachDistance(from, to);
  return gripCost[to.grip] + Number(distance > SPAN_LIMIT) + Number(wall.overhang > 0 && to.grip !== 'jug');
}
