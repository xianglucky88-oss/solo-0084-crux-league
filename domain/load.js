import { gripCost } from './holds.js';
import { reachDistance } from './reach.js';

export const capacity = 12;
export function moveCost(wall, from, to) {
  return gripCost[to.grip] + Number(reachDistance(from, to) > 2.8) + Number(wall.overhang > 0 && to.grip !== 'jug');
}
