import { startAttempt } from './attempt.js';
import { turn } from './turns.js';
import { move } from './movement.js';
import { rest } from './recovery.js';
import { recordMark } from './marks.js';
import { emptyWear, registerGrab, brushHold, holdCount } from './wear.js';
import { canBrushAt, brushesUsed } from './brush-policy.js';

export function openMatch(options = {}) {
  const policy = options.policy ?? null;
  const wearConfig = options.wearConfig ?? null;
  const adoptedPlan = options.adoptedPlan ?? [];
  return {
    index: 0,
    attempt: startAttempt(turn(0).wall, 1),
    marks: [],
    events: [],
    state: 'ongoing',
    wearConfig,
    policy,
    wear: emptyWear(),
    adoptedPlan,
    legacy: Boolean(options.legacy),
  };
}

// 间隙是否还没有任何本出场动作（清刷只能发生在出场间隙、第一抓之前）。
function gapIsFresh(match) {
  const movesInAttempt = match.events.filter(event => event.gap === match.index).length;
  return movesInAttempt === 0;
}

function applyBrush(match, action) {
  const current = turn(match.index);
  const { target } = action;
  if (match.legacy || !match.policy) throw new Error('本场赛事没有安排清刷。');
  if (!gapIsFresh(match)) throw new Error('出场间隙已过，不能再刷这颗岩点。');
  if (!canBrushAt(match.policy, match.index, target)) throw new Error('当前间隙不允许清刷该岩点。');
  if (brushesUsed(match.events) >= match.policy.totalLimit) throw new Error('全场清刷次数已用完。');
  const event = { kind: 'brush', target, gap: match.index };
  return {
    ...match,
    wear: brushHold(match.wear, current.wall.id, target),
    events: [...match.events, event],
  };
}

// 采纳计划后，在进入新出场间隙时自动执行计划里该间隙的清刷。
function runAdoptedPlan(match) {
  if (!match.adoptedPlan.length) return match;
  const planned = match.adoptedPlan.find(item => item.gap === match.index);
  if (!planned || brushesUsed(match.events) >= match.policy.totalLimit) return match;
  return applyBrush(match, { kind: 'brush', target: planned.target });
}

function nextTurn(match, current, attempt) {
  const marks = [...match.marks, recordMark(current, attempt)];
  const index = match.index + 1;
  const next = turn(index);
  if (!next) return { ...match, marks, index, attempt: null, state: 'finished' };
  const advanced = { ...match, marks, index, attempt: startAttempt(next.wall, next.number) };
  const planned = runAdoptedPlan(advanced);
  return planned;
}

export function play(match, action) {
  if (match.state !== 'ongoing') throw new Error('比赛已经结束。');
  const current = turn(match.index);

  if (action.kind === 'brush') return applyBrush(match, action);

  let attempt;
  if (action.kind === 'move') attempt = move(current.wall, match.attempt, action.target, match.wearConfig, match.wear);
  else if (action.kind === 'rest') attempt = rest(current.wall, match.attempt);
  else if (action.kind === 'drop') attempt = { ...match.attempt, state: 'dropped' };
  else throw new Error('未知攀爬动作。');

  // 成功抓到该点后才累计一次；休息和下墙不累计；失败动作在 move 内已抛错，不会到这里。
  let wear = match.wear;
  if (action.kind === 'move' && match.wearConfig) {
    wear = registerGrab(wear, current.wall.id, action.target);
  }
  const event = action.kind === 'move' ? { kind: action.kind, target: action.target, gap: match.index }
    : { kind: action.kind, gap: match.index };
  const recorded = { ...match, attempt, wear, events: [...match.events, event] };
  return attempt.state === 'climbing' ? recorded : nextTurn(recorded, current, attempt);
}

export { holdCount };
