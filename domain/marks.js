import { hold } from './holds.js';
import { baseMoveCost } from './load.js';

function actualSpent(wall, attempt) {
  if (Number.isFinite(attempt.spent)) return attempt.spent;
  // 旧赛况仍按原来的规则读回。
  return attempt.path.slice(1).reduce((sum, id, index) => sum + baseMoveCost(wall, hold(wall, attempt.path[index]), hold(wall, id)), 0);
}

export function recordMark(turn, attempt) {
  return { wall: turn.wall.id, athlete: turn.athlete, number: attempt.number,
    top: attempt.state === 'topped', zone: attempt.zone, path: [...attempt.path],
    stamina: attempt.stamina, spent: actualSpent(turn.wall, attempt) };
}

export function marksFor(entries, athlete, wall) {
  const attempts = entries.filter(entry => entry.athlete === athlete && entry.wall === wall);
  return { attempts, firstTop: attempts.find(mark => mark.top)?.number ?? 0,
    firstZone: attempts.find(mark => mark.zone)?.number ?? 0 };
}
