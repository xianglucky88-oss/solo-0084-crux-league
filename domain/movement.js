import { hold } from './holds.js';
import { withinReach } from './reach.js';
import { moveCost } from './load.js';

export function options(wall, attempt) {
  const from = hold(wall, attempt.at);
  if (attempt.state !== 'climbing') return [];
  return wall.holds.filter(point => withinReach(from, point)).map(point => ({
    ...point, cost: moveCost(wall, from, point),
  }));
}

export function move(wall, attempt, target) {
  const option = options(wall, attempt).find(point => point.id === target);
  if (!option) throw new Error('目标需要向上且在可触范围内。');
  if (option.cost > attempt.stamina) throw new Error('握力不足，无法触达该点。');
  return { ...attempt, at: target, stamina: attempt.stamina - option.cost,
    zone: attempt.zone || option.role === 'zone', path: [...attempt.path, target],
    state: option.role === 'top' ? 'topped' : 'climbing' };
}
