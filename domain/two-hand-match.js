import { startTwoHandAttempt } from './two-hand-attempt.js';
import { moveHand } from './two-hand-movement.js';
import { restHand } from './two-hand-recovery.js';
import { recordMark } from './marks.js';
import { turn } from './turns.js';

export const RECORD_FORMAT_TWO_HAND = 'crux-league-2';
export const RULES_TWO_HAND = 'two-hand';

export function openMatchV2() {
  return {
    format: RECORD_FORMAT_TWO_HAND,
    rules: RULES_TWO_HAND,
    index: 0,
    attempt: startTwoHandAttempt(turn(0).wall, 1),
    marks: [],
    events: [],
    state: 'ongoing',
  };
}

function nextTurnV2(match, current, attempt) {
  const marks = [...match.marks, recordMark(current, attempt)];
  const index = match.index + 1;
  const next = turn(index);
  if (!next) return { ...match, marks, index, attempt: null, state: 'finished' };
  return { ...match, marks, index, attempt: startTwoHandAttempt(next.wall, next.number) };
}

// 双手规则下的比赛动作入口。
// move 必须带 hand；rest 可带 hand（缺省时拒绝，避免歧义）；drop 主动下墙只结算已确认区点。
export function playV2(match, action) {
  if (match.state !== 'ongoing') throw new Error('比赛已经结束。');
  const current = turn(match.index);
  let attempt;
  let event;
  if (action.kind === 'move') {
    attempt = moveHand(current.wall, match.attempt, action);
    event = { kind: 'move', hand: action.hand, target: action.target };
  } else if (action.kind === 'rest') {
    attempt = restHand(current.wall, match.attempt, action.hand);
    event = { kind: 'rest', hand: action.hand };
  } else if (action.kind === 'drop') {
    // 下墙不改变双手位置与“只触顶一手”的标记，结算时据此只认区点、不认登顶。
    attempt = { ...match.attempt, state: 'dropped' };
    event = { kind: 'drop' };
  } else {
    throw new Error('未知攀爬动作。');
  }
  const recorded = { ...match, attempt, events: [...match.events, event] };
  // climbing 与 topOne 都是未结束尝试：尤其 topOne（仅一手触顶）必须留在赛中。
  if (attempt.state === 'climbing' || attempt.state === 'topOne') return recorded;
  return nextTurnV2(recorded, current, attempt);
}
