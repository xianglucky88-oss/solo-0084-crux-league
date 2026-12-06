import { startAttempt } from './attempt.js';
import { turn } from './turns.js';
import { move, wait, options } from './movement.js';
import { rest } from './recovery.js';
import { recordMark } from './marks.js';
import { walls } from './walls.js';

export function openMatch(wallSet = walls) {
  return { index: 0, attempt: startAttempt(turn(0, wallSet).wall, 1), marks: [], events: [],
    state: 'ongoing', walls: wallSet };
}

function nextTurn(match, current, attempt) {
  const marks = [...match.marks, recordMark(current, attempt)];
  const index = match.index + 1;
  const next = turn(index, match.walls);
  if (!next) return { ...match, marks, index, attempt: null, state: 'finished' };
  return { ...match, marks, index, attempt: startAttempt(next.wall, next.number) };
}

export function play(match, action) {
  if (match.state !== 'ongoing') throw new Error('比赛已经结束。');
  const current = turn(match.index, match.walls);
  const attempt = match.attempt;
  if (!attempt || attempt.state !== 'climbing') throw new Error('本次尝试已经结束。');
  let next;
  if (action.kind === 'move') {
    const option = options(current.wall, attempt).find(point => point.id === action.target);
    if (option && Number.isInteger(action.tick) && action.tick !== option.tick) {
      throw new Error('接触时刻必须与实际执行的最低耗力时刻一致。');
    }
    next = move(current.wall, attempt, action.target);
  }
  else if (action.kind === 'wait') next = wait(current.wall, attempt);
  else if (action.kind === 'rest') next = rest(current.wall, attempt);
  else if (action.kind === 'drop') next = { ...attempt, state: 'dropped' };
  else throw new Error('未知攀爬动作。');
  const event = { kind: action.kind };
  if (action.kind === 'move') event.target = action.target;
  if (Number.isInteger(attempt.beat)) event.beat = attempt.beat;
  const performed = Number.isInteger(next.moves?.length) && next.moves.length > (attempt.moves?.length ?? 0)
    ? next.moves[next.moves.length - 1] : null;
  if (performed?.tick) event.tick = performed.tick;
  if (performed?.position) event.position = [performed.position.x, performed.position.y];
  // 被拒绝的动作在抛错前不会推进拍位或成绩。
  const recorded = { ...match, attempt: next, events: [...match.events, event] };
  return next.state === 'climbing' ? recorded : nextTurn(recorded, current, next);
}
