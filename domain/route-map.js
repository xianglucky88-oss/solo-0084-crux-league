import { withinReach } from './reach.js';

// 连线只描述手点之间的向上连边；脚点的踩放关系由 footwork 单独处理。
export function connections(wall) {
  const hands = wall.holds.filter(point => point.role !== 'foot');
  return hands.flatMap(from => hands.filter(to => withinReach(from, to)).map(to => ({ from, to })));
}
