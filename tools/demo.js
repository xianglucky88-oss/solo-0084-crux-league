import assert from 'node:assert/strict';
import { openMatch, play } from '../domain/match.js';
import { turn, scheduleLength } from '../domain/turns.js';
import { walls } from '../domain/walls.js';
import { options } from '../domain/movement.js';
import { standings } from '../domain/ranking.js';
import { serialize, restore } from '../domain/record.js';
import { connections } from '../domain/route-map.js';
import { attemptRows } from '../domain/tally.js';
import { currentView } from '../domain/in-play.js';
import { replayFrame } from '../domain/replay-frame.js';
import { openMatchV2, playV2 } from '../domain/two-hand-match.js';
import { planDualTop } from '../domain/planner.js';

function step(match, ...ids) { return ids.reduce((state, target) => play(state, { kind: 'move', target }), match); }
function v2step(match, ...actions) { return actions.reduce((state, action) => playV2(state, action), match); }
// 首壁双手规范走法：L 先经 P1/P4(休息)/P5 触顶 P6，R 经 P1(休息)/P4/P5 并握登顶。
const v2Canonical = [
  { kind: 'move', hand: 'L', target: 'P1' }, { kind: 'move', hand: 'L', target: 'P4' },
  { kind: 'rest', hand: 'L' }, { kind: 'move', hand: 'L', target: 'P5' }, { kind: 'move', hand: 'L', target: 'P6' },
  { kind: 'move', hand: 'R', target: 'P1' }, { kind: 'rest', hand: 'R' },
  { kind: 'move', hand: 'R', target: 'P4' }, { kind: 'move', hand: 'R', target: 'P5' }, { kind: 'move', hand: 'R', target: 'P6' },
];
const cases = {
  schedule() { assert.equal(scheduleLength, 12); assert.equal(turn(0).athlete, 0); assert.equal(turn(4).athlete, 1); return turn(4).wall.name; },
  routes() { const wall = walls[0]; const edges = connections(wall); assert.equal(edges.length, 7); assert(edges.every(edge => edge.from.y < edge.to.y)); return edges.length; },
  reach() { const state = openMatch(); assert.deepEqual(options(walls[0], state.attempt).map(point => point.id), ['P1', 'P2']); assert.throws(() => step(state, 'P6')); return currentView(state).choices.length; },
  grip() { const state = step(openMatch(), 'P2', 'P4'); assert.equal(state.attempt.stamina, 8); return state.attempt.stamina; },
  rest() { const state = step(openMatch(), 'P1'); const rested = play(state, { kind: 'rest' }); assert.equal(rested.attempt.stamina, 12); assert.throws(() => play(rested, { kind: 'rest' })); return rested.attempt.rested; },
  zone() { const state = play(step(openMatch(), 'P1', 'P4'), { kind: 'drop' }); assert.equal(state.marks[0].zone, true); assert.equal(state.marks[0].top, false); return attemptRows(state.marks)[0].result; },
  top() { const state = step(openMatch(), 'P2', 'P4', 'P5', 'P6'); assert.equal(state.marks[0].top, true); assert.equal(state.index, 1); return state.marks[0].path; },
  ranking() { const state = step(play(openMatch(), { kind:'drop' }), 'P2', 'P4', 'P5', 'P6'); const scores = standings(state.marks); assert.equal(scores[0].athlete, 1); assert.equal(scores[0].top, 1); return scores; },
  records() { const state = step(openMatch(), 'P1', 'P4'); assert.deepEqual(restore(serialize(state)), state); assert.equal(replayFrame(state,1).attempt.at,'P1'); assert.throws(() => restore('{"format":"bad"}')); return state.events.length; },
  finish() { let state = openMatch(); for (let i = 0; i < scheduleLength; i++) state = play(state, { kind: 'drop' }); assert.equal(state.state, 'finished'); assert.throws(() => play(state, { kind: 'drop' })); return standings(state.marks).map(row => row.rank); },
  hands() { const state = v2step(openMatchV2(), { kind: 'move', hand: 'L', target: 'P1' }); assert.deepEqual(state.attempt.hands, { L: 'P1', R: 'P0' }); return state.attempt.hands; },
  'dual-top'() { const state = v2step(openMatchV2(), ...v2Canonical); assert.equal(state.marks[0].top, true); assert.equal(state.index, 1); return { result: attemptRows(state.marks)[0].result, effort: state.marks[0].effort, events: state.events.length }; },
  retreat() { const top = v2step(openMatchV2(), ...v2Canonical.slice(0, 5)); const back = playV2(top, { kind: 'move', hand: 'L', target: 'P5' }); assert.equal(back.attempt.state, 'climbing'); assert.throws(() => playV2(top, { kind: 'move', hand: 'L', target: 'P4' })); return { state: back.attempt.state, topHand: back.attempt.topHand, left: back.attempt.hands.L, stamina: back.attempt.stamina }; },
  'zone-two'() { const top = v2step(openMatchV2(), ...v2Canonical.slice(0, 5)); const dropped = playV2(top, { kind: 'drop' }); const row = attemptRows(dropped.marks)[0]; assert.equal(row.top, false); assert.equal(row.zone, true); return row.result; },
  'records-v2'() { const top = v2step(openMatchV2(), ...v2Canonical.slice(0, 5)); const restored = restore(serialize(top)); assert.deepEqual(restored, top); assert.equal(replayFrame(top, 5).attempt.state, 'topOne'); assert.equal(replayFrame(top, 4).attempt.state, 'climbing'); return { state: restored.attempt.state, topHand: restored.attempt.topHand, hands: restored.attempt.hands }; },
  'legacy-read'() { const old = restore(JSON.stringify({ format: 'crux-league-1', events: [ { kind: 'move', target: 'P2' }, { kind: 'move', target: 'P4' }, { kind: 'move', target: 'P5' }, { kind: 'move', target: 'P6' } ] })); assert.equal(old.marks[0].top, true); assert.equal(old.index, 1); return { top: old.marks[0].top, index: old.index, rules: old.rules ?? 'single' }; },
  plan() { const at = v2step(openMatchV2(), ...v2Canonical.slice(0, 7)); const answer = planDualTop(walls[0], at.attempt); assert.equal(answer.moves, 3); return { moves: answer.moves, steps: answer.steps.map(step => `${step.hand}:${step.from}->${step.target}`) }; },
  'plan-fail'() { const top = v2step(openMatchV2(), ...v2Canonical.slice(0, 5)); assert.equal(planDualTop(walls[0], top.attempt), null); return null; },
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key,cases[key]()]))));
