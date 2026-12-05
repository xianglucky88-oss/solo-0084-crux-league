import { startAttempt } from './attempt.js';
import { options } from './movement.js';
import { rest } from './recovery.js';
import { registerGrab } from './wear.js';
import { canBrushAt, brushesUsed } from './brush-policy.js';

// 按一套清刷安排，顺序模拟教练交来的试攀动作。
// 换人不归零磨损；起攀就位、休息、失败动作不累计；成功抓到才累计。
export function simulateTrial(scenario, plan) {
  const { wall, wearConfig, policy, appearances } = scenario;
  let wear = {};
  const results = [];

  appearances.forEach((appearance, index) => {
    const planned = plan.find(item => item.gap === index);
    if (planned) {
      if (!canBrushAt(policy, index, planned.target) || brushesUsed(plan) > policy.totalLimit) {
        throw new Error('清刷安排不符合出场间隙许可或全场次数上限。');
      }
      wear = { ...wear, [wall.id]: { ...(wear[wall.id] ?? {}), [planned.target]: 0 } };
    }
    let attempt = startAttempt(wall, index + 1);
    const steps = [];
    let failure = null;

    for (const action of appearance.actions) {
      if (action.kind === 'rest') {
        try { attempt = rest(wall, attempt); steps.push({ kind: 'rest' }); }
        catch (error) { failure = { kind: 'rest', reason: error.message }; break; }
        continue;
      }
      const choice = options(wall, attempt, wearConfig, wear).find(point => point.id === action.target);
      if (!choice) { failure = { kind: 'move', target: action.target, reason: '目标需要向上且在可触范围内。' }; break; }
      if (choice.cost > attempt.stamina) { failure = { kind: 'move', target: action.target, reason: '握力不足，无法触达该点。' }; break; }
      steps.push({ kind: 'move', target: choice.id, cost: choice.cost, baseCost: choice.baseCost, extraCost: choice.extraCost });
      attempt = { ...attempt,
        at: choice.id,
        stamina: attempt.stamina - choice.cost,
        zone: attempt.zone || choice.role === 'zone',
        path: [...attempt.path, choice.id],
        spent: attempt.spent + choice.cost,
        state: choice.role === 'top' ? 'topped' : 'climbing' };
      // 成功抓到该点后才累计一次。
      wear = registerGrab(wear, wall.id, choice.id);
      if (attempt.state === 'topped') break;
    }

    results.push({
      appearance: index + 1,
      topped: attempt.state === 'topped',
      failure,
      steps,
      path: [...attempt.path],
      stamina: attempt.stamina,
    });
  });

  const tops = results.filter(result => result.topped).length;
  return { plan: [...plan], results, tops };
}
