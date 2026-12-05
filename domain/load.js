import { gripCost } from './holds.js';
import { reachDistance } from './reach.js';
import { extraCost } from './wear.js';

export const capacity = 12;
export function moveCost(wall, from, to, wearConfig = null, wear = null) {
  const base = gripCost[to.grip] + Number(reachDistance(from, to) > 2.8) + Number(wall.overhang > 0 && to.grip !== 'jug');
  const extra = wearConfig && wear ? extraCost(wearConfig, wear, wall.id, to.id) : 0;
  return base + extra;
}

// 旧赛况按原来的规则读回：只算基础耗力。
export function baseMoveCost(wall, from, to) {
  return gripCost[to.grip] + Number(reachDistance(from, to) > 2.8) + Number(wall.overhang > 0 && to.grip !== 'jug');
}
