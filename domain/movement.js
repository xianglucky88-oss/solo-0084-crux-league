import { hold } from './holds.js';
import { withinReach } from './reach.js';
import { moveCost } from './load.js';
import { beatLimit, exposedAtEnd, contactWindow, ticksIn, positionAt, ticksPerBeat } from './timing.js';

function fixedOptions(wall, attempt) {
  const from = hold(wall, attempt.at);
  return wall.holds.filter(point => withinReach(from, point)).map(point => ({
    ...point, cost: moveCost(wall, from, point),
  }));
}

// 当前拍开始时选手实际握住的位置：上一拍拍末所在的位置。
export function gripPosition(wall, attempt) {
  if (!wall.rotating) return hold(wall, attempt.at);
  return positionAt(wall, attempt.at, attempt.beat - 1, ticksPerBeat);
}

// 在可抓到的时刻中按最低耗力；同耗力取较早时刻。
export function planGrab(wall, from, point, beat) {
  let best = null;
  for (const tick of ticksIn(contactWindow(wall, point.id, beat))) {
    const position = positionAt(wall, point.id, beat, tick);
    if (!position || !withinReach(from, position)) continue;
    const cost = moveCost(wall, from, { ...position, grip: point.grip });
    if (!best || cost < best.cost || (cost === best.cost && tick < best.tick)) best = { tick, position, cost };
  }
  return best;
}

function rotatingOptions(wall, attempt) {
  const limit = beatLimit(wall);
  const from = gripPosition(wall, attempt);
  if (!from || attempt.beat > limit) return [];
  return wall.holds.flatMap(point => {
    if (point.role === 'start' || point.id === attempt.at) return [];
    if (!exposedAtEnd(wall, point.id, attempt.beat)) return [];
    if (point.role === 'top' && attempt.beat !== limit) return [];
    const best = planGrab(wall, from, point, attempt.beat);
    if (!best) return [];
    return [{
      ...point, beat: attempt.beat, tick: best.tick,
      window: contactWindow(wall, point.id, attempt.beat),
      position: best.position, cost: best.cost,
    }];
  });
}

export function options(wall, attempt) {
  if (attempt.state !== 'climbing') return [];
  return wall.rotating ? rotatingOptions(wall, attempt) : fixedOptions(wall, attempt);
}

// 动作若使本拍成为最后一拍，抓顶先记登顶；否则用完上限即结束尝试。
function executeRotating(wall, attempt, option) {
  const limit = beatLimit(wall);
  const nextBeat = attempt.beat + 1;
  const topped = option.role === 'top';
  const over = nextBeat > limit;
  return {
    ...attempt, at: option.id, stamina: attempt.stamina - option.cost,
    zone: attempt.zone || option.role === 'zone', path: [...attempt.path, option.id],
    effort: attempt.effort + option.cost, beat: nextBeat,
    state: topped ? 'topped' : over ? 'dropped' : 'climbing',
    moves: [...attempt.moves, { kind: 'move', target: option.id, beat: option.beat,
      tick: option.tick, position: option.position, result: topped ? 'topped' : over ? 'ended' : 'climbing' }],
  };
}

export function move(wall, attempt, target) {
  const option = options(wall, attempt).find(point => point.id === target);
  if (!option) throw new Error('目标需要向上且在可触范围内。');
  if (option.cost > attempt.stamina) throw new Error('握力不足，无法触达该点。');
  if (wall.rotating) return executeRotating(wall, attempt, option);
  return { ...attempt, at: target, stamina: attempt.stamina - option.cost,
    zone: attempt.zone || option.role === 'zone', path: [...attempt.path, target],
    state: option.role === 'top' ? 'topped' : 'climbing' };
}

// 原地等一拍：不换抓、不耗力。握点若在拍末收回则坠落，按已获区点结算。
export function wait(wall, attempt) {
  if (!wall.rotating) throw new Error('固定墙没有拍位，无法原地等一拍。');
  if (attempt.state !== 'climbing') throw new Error('本次尝试已经结束。');
  if (!exposedAtEnd(wall, attempt.at, attempt.beat)) {
    return { ...attempt, state: 'dropped',
      moves: [...attempt.moves, { kind: 'wait', beat: attempt.beat, tick: ticksPerBeat, result: 'fell' }] };
  }
  const nextBeat = attempt.beat + 1;
  const over = nextBeat > beatLimit(wall);
  return { ...attempt, beat: nextBeat, state: over ? 'dropped' : 'climbing',
    moves: [...attempt.moves, { kind: 'wait', beat: attempt.beat, tick: ticksPerBeat,
      result: over ? 'ended' : 'held' }] };
}
