import { beatLimit, exposedAtEnd, contactWindow, ticksIn, positionAt, ticksPerBeat } from './timing.js';

// 在墙上所有可抓到的时刻里挑最低耗力；同耗力时取较早时刻。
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
  const position = positionAt(wall, attempt.at, attempt.beat - 1, ticksPerBeat);
  if (!position || attempt.beat > limit) return [];
  const from = position;
  const results = [];
  for (const point of wall.holds) {
    if (point.role === 'start' || point.id === attempt.at) continue;
    if (!exposedAtEnd(wall, point.id, attempt.beat)) continue;
    if (point.role === 'top' && attempt.beat !== limit) continue;
    const best = planGrab(wall, from, point, attempt.beat);
    if (!best) continue;
    results.push({ ...point, beat: attempt.beat, tick: best.tick, position: best.position, cost: best.cost });
  }
  return results;
}

function fixedOptions(wall, attempt) {
  const from = hold(wall, attempt.at);
  return wall.holds.filter(point => withinReach(from, point)).map(point => ({
    ...point, cost: moveCost(wall, from, point),
  }));
}

export function options(wall, attempt) {
  if (attempt.state !== 'climbing') return [];
  return wall.rotating ? rotatingOptions(wall, attempt) : fixedOptions(wall, attempt);
}

// 从当前实际握点出发的可抓目标。对于轮转墙，若本拍找不到任何可抓目标，
// 原地等一拍；握点拍末收回则坠落。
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
    moves: [...attempt.moves, { kind: 'move', target: option.id, beat: option.beat, tick: option.tick,
      cost: option.cost, position: option.position, result: topped ? 'topped' : over ? 'ended' : 'climbing' }],
  };
}
