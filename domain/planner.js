import { HANDS, handName } from './hands.js';
import { legalHandMoves, moveHand } from './two-hand-movement.js';
import { restGainV2, restHand } from './two-hand-recovery.js';

function stateKey(attempt) {
  return [attempt.state, attempt.hands.L, attempt.hands.R, attempt.stamina, attempt.topHand ?? '-'].join('|');
}

function stepDescription(step) {
  const via = step.viaReturn ? '（沿墙面回握边退回）' : '';
  return `${handName[step.hand]} ${step.from} → ${step.target}${via}（耗 ${step.cost} 握力）`;
}

export function describePlan(plan) {
  if (!plan) return [];
  return plan.steps.map((step, index) => `第 ${index + 1} 步 · ${stepDescription(step)}`);
}

// 核心提问：在“当前两只手的握持位置 + 剩余握力”预算内，最少再做几个有效手移动
// 才能让两只手都控制顶点。搜索目标是 moveHand 产出的 topped 状态；
// 只触顶一手的 topOne 不是终点，预算不足或无路可走时返回 null。
export function planDualTop(wall, attempt) {
  if (!attempt || attempt.generation !== 2) throw new Error('需要双手规则的进行中尝试。');
  if (attempt.state === 'topped') {
    return { moves: 0, cost: 0, remaining: attempt.stamina, steps: [], already: true };
  }
  if (attempt.state === 'dropped') return null;

  const root = attempt;
  const queue = [{ attempt: root, steps: [], cost: 0 }];
  const seen = new Set([stateKey(root)]);

  while (queue.length) {
    const node = queue.shift();
    for (const move of legalHandMoves(wall, node.attempt)) {
      // 不把休息计入这条走法：严格使用当前剩余握力。
      if (move.cost > node.attempt.stamina) continue;
      const next = moveHand(wall, node.attempt, { kind: 'move', hand: move.hand, target: move.target.id });
      const step = { hand: move.hand, from: node.attempt.hands[move.hand], target: move.target.id,
        cost: move.cost, viaReturn: Boolean(move.viaReturn) };
      const steps = [...node.steps, step];
      if (next.state === 'topped') {
        return { moves: steps.length, cost: node.cost + move.cost,
          remaining: next.stamina, steps, already: false };
      }
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ attempt: next, steps, cost: node.cost + move.cost });
    }
  }
  return null;
}

// 带休息的最短移动规划：休息不增加“有效动作”计数，但按恢复规则补充握力。
// 返回可照着执行的脚本（move 与 rest 交替），moves 仍是手移动的最少个数。
export function planDualTopWithRests(wall, attempt) {
  if (!attempt || attempt.generation !== 2) throw new Error('需要双手规则的进行中尝试。');
  if (attempt.state === 'topped') {
    return { moves: 0, cost: 0, steps: [], script: [], rests: [], already: true };
  }
  if (attempt.state === 'dropped') return null;

  // 状态键额外包含已休息岩点集合；Dijkstra 中移动边权 1、休息边权 0。
  const keyOf = a => `${stateKey(a)}#${[...a.rested].sort().join(',')}`;
  const best = new Map([[keyOf(attempt), 0]]);
  const queue = [{ attempt, script: [], moves: 0, cost: 0 }];

  const relax = (node, nextAttempt, entry, addMoves) => {
    const moves = node.moves + addMoves;
    const key = keyOf(nextAttempt);
    if (best.has(key) && best.get(key) <= moves) return;
    best.set(key, moves);
    queue.push({ attempt: nextAttempt, script: [...node.script, entry], moves,
      cost: node.cost + (entry.type === 'move' ? entry.cost : 0) });
  };

  while (queue.length) {
    queue.sort((a, b) => a.moves - b.moves);
    const node = queue.shift();
    if (node.attempt.state === 'topped') {
      const moves = node.script.filter(entry => entry.type === 'move').length;
      return {
        moves, cost: node.cost, remaining: node.attempt.stamina,
        steps: node.script.filter(entry => entry.type === 'move').map(entry => ({
          hand: entry.hand, from: entry.from, target: entry.target, cost: entry.cost, viaReturn: entry.viaReturn,
        })),
        rests: node.script.filter(entry => entry.type === 'rest').map(entry => ({ hand: entry.hand, hold: entry.hold, gain: entry.gain })),
        script: node.script, already: false,
      };
    }
    for (const hand of HANDS) {
      const gain = restGainV2(wall, node.attempt, hand);
      if (gain > 0) {
        const holdId = node.attempt.hands[hand];
        const next = restHand(wall, node.attempt, hand);
        relax(node, next, { type: 'rest', hand, hold: holdId, gain }, 0);
      }
      for (const move of legalHandMoves(wall, node.attempt).filter(m => m.hand === hand)) {
        if (move.cost > node.attempt.stamina) continue;
        const next = moveHand(wall, node.attempt, { kind: 'move', hand, target: move.target.id });
        relax(node, next, { type: 'move', hand, from: node.attempt.hands[hand], target: move.target.id,
          cost: move.cost, viaReturn: Boolean(move.viaReturn) }, 1);
      }
    }
  }
  return null;
}

export function formatPlanScript(plan) {
  if (!plan) return [];
  return plan.script.map((entry, index) => {
    if (entry.type === 'rest') return `第 ${index + 1} 步 · ${handName[entry.hand]}在 ${entry.hold} 休息，恢复 ${entry.gain} 格握力`;
    return `第 ${index + 1} 步 · ${stepDescription(entry)}`;
  });
}

// 语义别名：面向“在未结束尝试里询问最少动作走法”的调用方。
export const solveDualTop = planDualTop;
export const askDualTopPlan = planDualTop;
