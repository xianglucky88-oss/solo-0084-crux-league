import { hold } from './holds.js';
import { reachDistance } from './reach.js';

export const FOOT_ROLE = 'foot';
// 脚点与当前手点之间仍能维持支撑的最大距离（与手臂可触范围同一尺度）。
export const FOOT_SUPPORT_RANGE = 3;
// 脚点借力时，身体重心沿助力方向推出的坐标长度。
export const DEFAULT_LEVER = 0.5;

export function footHolds(wall) {
  return wall.holds.filter(point => point.role === FOOT_ROLE);
}

export function getFoot(wall, id) {
  const point = hold(wall, id);
  if (point.role !== FOOT_ROLE) throw new Error('该岩点不是脚点。');
  return point;
}

function assistAxis(foot) {
  const axis = foot.assist?.axis ?? { x: 1, y: 0 };
  const length = Math.hypot(axis.x ?? 0, axis.y ?? 0) || 1;
  return { x: (axis.x ?? 0) / length, y: (axis.y ?? 0) / length };
}

// 目标出手方向与脚点助力方向的同向程度：>0 表示目标在脚点帮得到的一侧。
export function assistAlignment(from, to, foot) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const axis = assistAxis(foot);
  return (dx / length) * axis.x + (dy / length) * axis.y;
}

// 只有同向一侧享受借力；异侧严格沿用原始距离，不会被连带降低耗力。
export function isAssisted(from, to, foot) {
  return Boolean(foot) && assistAlignment(from, to, foot) > 0;
}

// 借力后的有效跨度：同向时等效起点（重心）沿助力方向推出 lever；
// 反向或无脚点时返回原始距离，保证未启用脚点的规则逐格不变。
export function effectiveDistance(from, to, foot) {
  if (!foot || !isAssisted(from, to, foot)) return reachDistance(from, to);
  const axis = assistAxis(foot);
  const lever = Number.isFinite(foot.assist?.lever) ? foot.assist.lever : DEFAULT_LEVER;
  return Math.hypot(to.x - (from.x + axis.x * lever), to.y - (from.y + axis.y * lever));
}

// 脚在手下且距离在腿跨范围内，才算踩得上 / 撑得住。
export function footWithinRange(hand, foot) {
  return foot.y < hand.y && reachDistance(hand, foot) <= FOOT_SUPPORT_RANGE;
}

// 当前站姿在当前手点下是否仍然支撑得住；撑不住时返回 null（按无支撑判断）。
export function activeFoot(wall, attempt) {
  const footId = attempt?.stance?.footId;
  if (!footId || attempt.state !== 'climbing') return null;
  let foot;
  try {
    foot = getFoot(wall, footId);
  } catch {
    return null;
  }
  return footWithinRange(hold(wall, attempt.at), foot) ? foot : null;
}

// 当前手点可以换踩的脚点（用于提示与按钮）。
export function footChoices(wall, attempt) {
  if (wall.footwork !== true || attempt.state !== 'climbing') return [];
  const hand = hold(wall, attempt.at);
  const activeId = attempt.stance?.footId ?? null;
  return footHolds(wall)
    .filter(foot => footWithinRange(hand, foot))
    .map(foot => ({
      id: foot.id, x: foot.x, y: foot.y,
      active: foot.id === activeId,
      direction: foot.assist?.label ?? '单侧',
    }));
}

// 界面与领域共用的脚点视图。
export function footView(wall, attempt) {
  if (!wall || !attempt) return { wall: null, stanceFoot: null, footChoices: [] };
  return { wall, stanceFoot: activeFoot(wall, attempt)?.id ?? null, footChoices: footChoices(wall, attempt) };
}

// 踩上脚点：只改站姿，不改动握力、路径、区点或顶点。
export function stepFoot(wall, attempt, footId) {
  if (attempt.state !== 'climbing') throw new Error('尝试已经结束，不能再换脚。');
  if (wall.footwork !== true) throw new Error('当前岩壁未启用脚点，仍按原规则攀爬。');
  const foot = getFoot(wall, footId);
  const hand = hold(wall, attempt.at);
  if (!footWithinRange(hand, foot)) throw new Error('脚点离当前手点太远，无法在这个手点换站姿。');
  return { ...attempt, stance: { footId: foot.id } };
}

// 抬离脚点：回到空脚站姿，同样不增减握力。
export function liftFoot(attempt) {
  if (attempt.state !== 'climbing') throw new Error('尝试已经结束。');
  if (!attempt.stance) throw new Error('当前没有踩稳的脚点。');
  return { ...attempt, stance: null };
}
