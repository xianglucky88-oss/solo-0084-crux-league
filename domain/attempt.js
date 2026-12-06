import { capacity } from './load.js';

// 固定墙的尝试记录保持原有形状。轮转墙从第零拍（起点拍）开始，
// beat 表示下一次动作所在的拍位；尝试上限从第一拍起算。
export function startAttempt(wall, number) {
  const origin = wall.holds.find(point => point.role === 'start');
  const base = { number, at: origin.id, stamina: capacity, zone: false, rested: [], path: [origin.id], state: 'climbing' };
  if (!wall.rotating) return base;
  return { ...base, beat: 1, effort: 0, moves: [] };
}

export function isRotatingAttempt(attempt) {
  return Number.isInteger(attempt?.beat);
}
