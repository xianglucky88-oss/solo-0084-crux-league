import { capacity } from './load.js';

export function startAttempt(wall, number) {
  const origin = wall.holds.find(point => point.role === 'start');
  return { number, at: origin.id, stamina: capacity, zone: false, rested: [], path: [origin.id], spent: 0, state: 'climbing' };
}
