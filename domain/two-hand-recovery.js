import { hold } from './holds.js';
import { capacity } from './load.js';
import { assertHand } from './hands.js';

// 双手规则下的休息：指定一只手在它当前握住的可恢复岩点休息。
// 规则沿用单手时代：仅大把手、非起点、同一岩点本次尝试未休息过才可恢复。
export function restGainV2(wall, attempt, hand) {
  assertHand(hand);
  if (!attempt || attempt.generation !== 2) return 0;
  if (attempt.state !== 'climbing' && attempt.state !== 'topOne') return 0;
  const point = hold(wall, attempt.hands[hand]);
  if (point.grip !== 'jug' || point.role === 'start' || attempt.rested.includes(point.id)) return 0;
  return Math.min(capacity - attempt.stamina, 3 - wall.overhang);
}

export function restHand(wall, attempt, hand) {
  const gain = restGainV2(wall, attempt, hand);
  if (!gain) throw new Error('当前手所在岩点无法恢复握力。');
  const pointId = attempt.hands[hand];
  return {
    ...attempt,
    stamina: attempt.stamina + gain,
    rested: [...attempt.rested, pointId],
  };
}
