import { hold } from './holds.js';
import { withinReach, reachDistance } from './reach.js';
import { moveCost } from './load.js';
import { assertHand, otherHand, topHold } from './hands.js';

// 墙面指定的回握边：顶点 -> 指定的退回岩点。
export function returnEdge(wall) {
  const top = topHold(wall);
  const toId = wall.returnEdge?.to ?? null;
  const to = toId ? hold(wall, toId) : null;
  return { from: top, to, viaReturn: Boolean(to && to.id !== top.id) };
}

function retreatAllowed(wall, attempt, hand, from, target) {
  if (attempt.state !== 'topOne' || attempt.topHand !== hand) return false;
  if (from.role !== 'top') return false;
  const edge = returnEdge(wall);
  return edge.to && edge.from.id === from.id && edge.to.id === target.id;
}

// 判定某只手从当前握持点移动到 target 是否合法（不含握力余额判断）。
// 返回 { legal, cost, viaReturn, reason }。
export function classifyHandMove(wall, attempt, hand, targetId) {
  assertHand(hand);
  if (!attempt || attempt.generation !== 2) throw new Error('当前尝试不是双手规则状态。');
  if (attempt.state === 'topped' || attempt.state === 'dropped') {
    return { legal: false, reason: '尝试已经结束，不能继续动作。' };
  }
  const target = hold(wall, targetId);
  const fromId = attempt.hands[hand];
  const from = hold(wall, fromId);
  const viaReturn = retreatAllowed(wall, attempt, hand, from, target);
  const upward = withinReach(from, target);
  if (!upward && !viaReturn) {
    return { legal: false, reason: '目标需要由这只手从当前握持点向上且在可触范围内；触顶手只能沿墙面指定的回握边退回。' };
  }
  // 另一只手移动期间留在原点：若目标正是另一只手所在点，只有允许并握的点可以容纳两只手。
  const occupiedBy = otherHand(hand);
  if (attempt.hands[occupiedBy] === target.id && !target.dual) {
    return { legal: false, reason: `P${target.id.slice(1)} 不允许并握，另一只手正握在该岩点。` };
  }
  const cost = moveCost(wall, from, target);
  return { legal: true, cost, viaReturn, from, target, distance: reachDistance(from, target) };
}

// 某只手当前所有合法移动选项（含消耗与是否走回握边）。
export function handChoices(wall, attempt, hand) {
  assertHand(hand);
  if (!attempt || attempt.generation !== 2 || (attempt.state !== 'climbing' && attempt.state !== 'topOne')) return [];
  return wall.holds
    .map(point => classifyHandMove(wall, attempt, hand, point.id))
    .filter(result => result.legal)
    .map(result => ({ ...result.target, cost: result.cost, viaReturn: result.viaReturn }));
}

// 全部手别的合法动作，供规划器与界面使用。
export function legalHandMoves(wall, attempt) {
  return ['L', 'R'].flatMap(hand => handChoices(wall, attempt, hand).map(choice => ({
    hand, target: choice, cost: choice.cost, viaReturn: choice.viaReturn,
  })));
}

// 执行一次明确手别的移动，返回新的尝试状态；任何校验失败都抛错且不写入。
export function moveHand(wall, attempt, action) {
  const hand = assertHand(action?.hand);
  const targetId = action?.target;
  const verdict = classifyHandMove(wall, attempt, hand, targetId);
  if (!verdict.legal) throw new Error(verdict.reason);
  if (verdict.cost > attempt.stamina) throw new Error('握力不足，无法完成这只手的移动。');

  const target = verdict.target;
  const hands = { ...attempt.hands, [hand]: target.id };
  const handPath = { ...attempt.handPath, [hand]: [...attempt.handPath[hand], target.id] };
  const zones = attempt.zones.includes(target.id) ? [...attempt.zones]
    : target.role === 'zone' ? [...attempt.zones, target.id] : [...attempt.zones];

  let state = attempt.state;
  let topHand = attempt.topHand;
  if (target.role === 'top') {
    if (hands[otherHand(hand)] === target.id) {
      // 两只手都控制住顶点：自动并握登顶。
      state = 'topped';
      topHand = null;
    } else {
      // 只有这一只手触顶：进入待并握时刻，不结算、不换人。
      state = 'topOne';
      topHand = hand;
    }
  } else if (state === 'topOne' && topHand === hand) {
    // 先触顶的手沿指定回握边离开顶点：回到普通攀爬，仍可再次触顶。
    state = 'climbing';
    topHand = null;
  }

  return {
    ...attempt,
    hands,
    at: target.id,
    stamina: attempt.stamina - verdict.cost,
    spent: attempt.spent + verdict.cost,
    zone: zones.length > 0,
    zones,
    path: [...attempt.path, target.id],
    handPath,
    state,
    topHand,
  };
}
