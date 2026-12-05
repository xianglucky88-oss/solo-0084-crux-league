import { hold } from './holds.js';
import { withinReach } from './reach.js';
import { moveCost } from './load.js';
import { extraCost } from './wear.js';

export function options(wall, attempt, wearConfig = null, wear = null) {
  const from = hold(wall, attempt.at);
  if (attempt.state !== 'climbing') return [];
  return wall.holds.filter(point => withinReach(from, point)).map(point => {
    const extra = wearConfig && wear ? extraCost(wearConfig, wear, wall.id, point.id) : 0;
    return {
      ...point,
      baseCost: moveCost(wall, from, point),
      extraCost: extra,
      cost: moveCost(wall, from, point, wearConfig, wear),
    };
  });
}

export function move(wall, attempt, target, wearConfig = null, wear = null) {
  const option = options(wall, attempt, wearConfig, wear).find(point => point.id === target);
  if (!option) throw new Error('目标需要向上且在可触范围内。');
  if (option.cost > attempt.stamina) throw new Error('握力不足，无法触达该点。');
  return { ...attempt, at: target, stamina: attempt.stamina - option.cost,
    zone: attempt.zone || option.role === 'zone', path: [...attempt.path, target],
    spent: (attempt.spent ?? 0) + option.cost,
    state: option.role === 'top' ? 'topped' : 'climbing' };
}
