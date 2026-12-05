import { hold } from './holds.js';
import { capacity } from './load.js';

export function restGain(wall, attempt) {
  const point = hold(wall, attempt.at);
  if (attempt.state !== 'climbing' || point.grip !== 'jug' || point.role === 'start' || attempt.rested.includes(point.id)) return 0;
  const cap = Number.isInteger(attempt.maxStamina) ? attempt.maxStamina : capacity;
  return Math.min(cap - attempt.stamina, 3 - wall.overhang);
}

export function rest(wall, attempt) {
  const gain = restGain(wall, attempt);
  if (!gain) throw new Error('当前岩点无法恢复握力。');
  return { ...attempt, stamina: attempt.stamina + gain, rested: [...attempt.rested, attempt.at] };
}
