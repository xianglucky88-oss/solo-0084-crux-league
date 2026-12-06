import { hold } from './holds.js';
import { capacity } from './load.js';
import { isRotatingAttempt } from './attempt.js';
import { beatLimit, exposedThroughout, ticksPerBeat } from './timing.js';

export function restGain(wall, attempt) {
  if (!wall.rotating) {
    const point = hold(wall, attempt.at);
    if (attempt.state !== 'climbing' || point.grip !== 'jug' || point.role === 'start' || attempt.rested.includes(point.id)) return 0;
    return Math.min(capacity - attempt.stamina, 3 - wall.overhang);
  }
  if (attempt.state !== 'climbing' || attempt.beat > beatLimit(wall)) return 0;
  const point = hold(wall, attempt.at);
  if (point.grip !== 'jug' || point.role === 'start' || attempt.rested.includes(point.id)) return 0;
  if (!exposedThroughout(wall, point.id, attempt.beat)) return 0;
  return Math.min(capacity - attempt.stamina, 3 - wall.overhang);
}

export function rest(wall, attempt) {
  const gain = restGain(wall, attempt);
  if (!gain) throw new Error('当前岩点无法恢复握力。');
  const rested = [...attempt.rested, attempt.at];
  if (!wall.rotating) return { ...attempt, stamina: attempt.stamina + gain, rested };
  const moved = attempt.beat + 1;
  return { ...attempt, stamina: Math.min(capacity, attempt.stamina + gain), rested, beat: moved,
    state: moved > beatLimit(wall) ? 'dropped' : 'climbing',
    moves: [...attempt.moves, { kind: 'rest', beat: attempt.beat, tick: ticksPerBeat, gain, result: 'rested' }] };
}
