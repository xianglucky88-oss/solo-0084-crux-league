import { capacity } from './load.js';

export function startAttempt(wall, number, maxStamina = capacity) {
  const origin = wall.holds.find(point => point.role === 'start');
  return { number, at: origin.id, stamina: maxStamina, maxStamina, zone: false, rested: [], path: [origin.id], state: 'climbing' };
}
