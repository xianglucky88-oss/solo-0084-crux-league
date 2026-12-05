import { hold } from './holds.js';
import { reachDistance, REACH_LIMIT } from './reach.js';
import { moveCost } from './load.js';
import { activeFoot, effectiveDistance, isAssisted } from './footwork.js';

export function options(wall, attempt) {
  const from = hold(wall, attempt.at);
  if (attempt.state !== 'climbing') return [];
  // 站姿已失效（例如抓到新点后撑不住原脚点）时 activeFoot 返回 null，按空脚判断。
  const foot = activeFoot(wall, attempt);
  return wall.holds
    .filter(point => point.role !== 'foot')
    .map(point => {
      const distance = foot ? effectiveDistance(from, point, foot) : reachDistance(from, point);
      const reachable = point.y > from.y && distance <= REACH_LIMIT;
      return {
        ...point,
        cost: moveCost(wall, from, point, foot),
        reachable,
        assisted: Boolean(foot && isAssisted(from, point, foot)),
        effectiveDistance: distance,
      };
    })
    .filter(point => point.reachable);
}

export function move(wall, attempt, target) {
  const option = options(wall, attempt).find(point => point.id === target);
  if (!option) throw new Error('目标需要向上且在可触范围内。');
  if (option.cost > attempt.stamina) throw new Error('握力不足，无法触达该点。');
  const landed = { ...attempt, at: target, stamina: attempt.stamina - option.cost,
    zone: attempt.zone || option.role === 'zone', path: [...attempt.path, target],
    state: option.role === 'top' ? 'topped' : 'climbing' };
  // 抓到新点后重新检验原脚点：撑不住就清除站姿，后续落点与耗力全部按无支撑判断。
  const supported = activeFoot(wall, landed);
  return { ...landed, stance: supported ? landed.stance : null };
}
