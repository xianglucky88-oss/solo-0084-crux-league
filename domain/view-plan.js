import { hold } from './holds.js';

// 观线赛填报阶段只负责收集选手在收起标线后排好的动作，
// 不提供可达提示、握力消耗，也不试走，所有合规性留给裁判锁定后裁定。
export function emptyPlan(wall) {
  const origin = wall.holds.find(point => point.role === 'start');
  return { at: origin.id, actions: [] };
}

function findHold(wall, id) {
  try { return hold(wall, id); } catch { return null; }
}

export function planMove(plan, wall, target) {
  const point = findHold(wall, target);
  if (!point) throw new Error('目标岩点不在当前岩壁上。');
  if (target === plan.at) throw new Error('该岩点已是当前抓点。');
  return { at: target, actions: [...plan.actions, { kind: 'move', target }] };
}

export function planRest(plan) {
  return { at: plan.at, actions: [...plan.actions, { kind: 'rest' }] };
}

export function planUndo(plan, wall) {
  if (!plan.actions.length) throw new Error('走法还没有可撤销的动作。');
  const actions = plan.actions.slice(0, -1);
  const origin = wall.holds.find(point => point.role === 'start');
  return { at: actions.reduce((id, action) => (action.kind === 'move' ? action.target : id), origin.id), actions };
}

export function planDrop(plan) {
  return { at: plan.at, actions: [...plan.actions, { kind: 'drop' }] };
}
