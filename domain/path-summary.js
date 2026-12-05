import { hold } from './holds.js';
import { baseMoveCost } from './load.js';

// 路径汇总沿用旧规则：只统计基础握力消耗，与磨损附加耗力解耦。
export function effort(wall, path) {
  return path.slice(1).reduce((sum, id, index) => sum + baseMoveCost(wall, hold(wall, path[index]), hold(wall, id)), 0);
}
