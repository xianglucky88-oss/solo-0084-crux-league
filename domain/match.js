import { startAttempt } from './attempt.js';
import { turn } from './turns.js';
import { move } from './movement.js';
import { rest } from './recovery.js';
import { recordMark } from './marks.js';
import { stepFoot, liftFoot } from './footwork.js';

export function openMatch() {
  return { index: 0, attempt: startAttempt(turn(0).wall, 1), marks: [], events: [], state: 'ongoing' };
}

function nextTurn(match, current, attempt) {
  const marks = [...match.marks, recordMark(current, attempt)];
  const index = match.index + 1;
  const next = turn(index);
  if (!next) return { ...match, marks, index, attempt: null, state: 'finished' };
  return { ...match, marks, index, attempt: startAttempt(next.wall, next.number) };
}

export function play(match, action) {
  if (match.state !== 'ongoing') throw new Error('比赛已经结束。');
  const current = turn(match.index);
  let attempt;
  if (action.kind === 'move') attempt = move(current.wall, match.attempt, action.target);
  else if (action.kind === 'foot') attempt = stepFoot(current.wall, match.attempt, action.target);
  else if (action.kind === 'unfoot') attempt = liftFoot(match.attempt);
  else if (action.kind === 'rest') attempt = rest(current.wall, match.attempt);
  else if (action.kind === 'drop') attempt = { ...match.attempt, state: 'dropped' };
  else throw new Error('未知攀爬动作。');
  const event = action.kind === 'move' || action.kind === 'foot'
    ? { kind: action.kind, target: action.target }
    : { kind: action.kind };
  const recorded = { ...match, attempt, events: [...match.events, event] };
  return attempt.state === 'climbing' ? recorded : nextTurn(recorded, current, attempt);
}
