import { simulateTrial } from './trial.js';
import { canBrushAt } from './brush-policy.js';

// 同间隙可选项按岩点编号排序，保证「同间隙按岩点编号择先」。
function sortedHolds(ids) {
  return [...ids].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN', { numeric: true }));
}

// 枚举所有可行清刷安排：每个间隙至多一颗、必须在允许清单内、总数不超全场上限。
export function enumeratePlans(scenario) {
  const { policy, appearances } = scenario;
  const choices = [];
  for (let gap = 0; gap < appearances.length; gap++) {
    const window = policy.windows.find(item => item.gap === gap);
    if (window) for (const target of sortedHolds(window.allow)) choices.push({ gap, target });
  }
  const plans = [[]];
  const seen = new Set(['']);
  for (let size = 1; size <= policy.totalLimit; size++) {
    const previous = plans.filter(plan => plan.length === size - 1);
    for (const plan of previous) {
      const lastGap = plan.length ? plan[plan.length - 1].gap : -1;
      for (const choice of choices) {
        if (choice.gap <= lastGap) continue;
        const next = [...plan, choice];
        const key = next.map(item => `${item.gap}:${item.target}`).join('|');
        if (!seen.has(key)) { seen.add(key); plans.push(next); }
      }
    }
  }
  return plans.filter(plan => plan.every(item => canBrushAt(policy, item.gap, item.target)));
}

// 并列时按出场间隙从早到晚、同间隙按岩点编号择先。
function planKey(plan) {
  return plan.map(item => `${item.gap}:${item.target}`).join('|');
}

export function recommendPlan(scenario) {
  const ranked = enumeratePlans(scenario)
    .map(plan => simulateTrial(scenario, plan))
    .sort((a, b) =>
      b.tops - a.tops ||
      a.plan.length - b.plan.length ||
      planKey(a.plan).localeCompare(planKey(b.plan), 'zh-Hans-CN', { numeric: true }));
  return ranked[0];
}

// 采纳安排只能在开赛前（还没有任何出场动作）。
export function adoptPlan(match, plan, scenario) {
  if (match.events.length !== 0 || match.index !== 0) throw new Error('比赛已经开始，不能再采纳清刷安排。');
  if (!match.policy) throw new Error('本场赛事没有安排清刷。');
  simulateTrial(scenario, plan); // 校验计划可行。
  return { ...match, adoptedPlan: plan.map(item => ({ ...item })) };
}
