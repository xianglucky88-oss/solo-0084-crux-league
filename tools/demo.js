import assert from 'node:assert/strict';
import { openMatch, play } from '../domain/match.js';
import { turn, scheduleLength } from '../domain/turns.js';
import { walls, turningWall } from '../domain/walls.js';
import { options } from '../domain/movement.js';
import { standings } from '../domain/ranking.js';
import { serialize, restore } from '../domain/record.js';
import { connections } from '../domain/route-map.js';
import { attemptRows } from '../domain/tally.js';
import { currentView } from '../domain/in-play.js';
import { replayFrame } from '../domain/replay-frame.js';
import { restGain } from '../domain/recovery.js';
import { rotatingWall } from '../domain/walls.js';

function step(match, ...ids) { return ids.reduce((state, target) => play(state, { kind: 'move', target }), match); }
const turning = () => openMatch([turningWall]);
const cases = {
  schedule() { assert.equal(scheduleLength(), 12); assert.equal(turn(0).athlete, 0); assert.equal(turn(4).athlete, 1); return turn(4).wall.name; },
  routes() { const wall = walls[0]; const edges = connections(wall); assert.equal(edges.length, 7); assert(edges.every(edge => edge.from.y < edge.to.y)); return edges.length; },
  reach() { const state = openMatch(); assert.deepEqual(options(walls[0], state.attempt).map(point => point.id), ['P1', 'P2']); assert.throws(() => step(state, 'P6')); return currentView(state).choices.length; },
  grip() { const state = step(openMatch(), 'P2', 'P4'); assert.equal(state.attempt.stamina, 8); return state.attempt.stamina; },
  rest() { const state = step(openMatch(), 'P1'); const rested = play(state, { kind: 'rest' }); assert.equal(rested.attempt.stamina, 12); assert.throws(() => play(rested, { kind: 'rest' })); return rested.attempt.rested; },
  zone() { const state = play(step(openMatch(), 'P1', 'P4'), { kind: 'drop' }); assert.equal(state.marks[0].zone, true); assert.equal(state.marks[0].top, false); return attemptRows(state.marks)[0].result; },
  top() { const state = step(openMatch(), 'P2', 'P4', 'P5', 'P6'); assert.equal(state.marks[0].top, true); assert.equal(state.index, 1); return state.marks[0].path; },
  ranking() { const state = step(play(openMatch(), { kind:'drop' }), 'P2', 'P4', 'P5', 'P6'); const scores = standings(state.marks); assert.equal(scores[0].athlete, 1); assert.equal(scores[0].top, 1); return scores; },
  records() { const state = step(openMatch(), 'P1', 'P4'); assert.deepEqual(restore(serialize(state)), state); assert.equal(replayFrame(state,1).attempt.at,'P1'); assert.throws(() => restore('{"format":"bad"}')); return state.events.length; },
  finish() { let state = openMatch(); for (let i = 0; i < scheduleLength(); i++) state = play(state, { kind: 'drop' }); assert.equal(state.state, 'finished'); assert.throws(() => play(state, { kind: 'drop' })); return standings(state.marks).map(row => row.rank); },
  // 轮转墙：第零拍起攀，第一拍抓移动中的区点。
  rotateGrab() {
    const first = options(turningWall, turning().attempt);
    assert.deepEqual(first.map(point => [point.id, point.cost, point.tick]), [['P1', 1, 17]]);
    const state = play(turning(), { kind: 'move', target: 'P1' });
    assert.equal(state.attempt.at, 'P1'); assert.equal(state.attempt.beat, 2); assert.equal(state.attempt.stamina, 11);
    assert.equal(state.attempt.zone, true); assert.equal(state.events[0].tick, 17);
    return `抓区耗 1，接触时刻 ${state.events[0].tick}`;
  },
  rotateWindow() {
    const narrow = { ...turningWall, timing: { ...turningWall.timing, P1: { 1: [48, 49] } } };
    const choice = options(narrow, openMatch([narrow]).attempt)[0];
    assert.equal(choice.cost, 2); assert.equal(choice.tick, 48);
    const state = play(openMatch([narrow]), { kind: 'move', target: 'P1' });
    assert.equal(state.attempt.stamina, 10);
    return `限定 48–49 仍可抓，扣 ${state.attempt.effort} 点`;
  },
  rotateZoneRetract() {
    const state = play(turning(), { kind: 'move', target: 'P1' });
    assert.deepEqual(options(turningWall, state.attempt).map(point => [point.id, point.cost]), [['P2', 3]]);
    const waited = play(state, { kind: 'wait' });
    assert.equal(waited.marks[0].zone, true); assert.equal(waited.marks[0].top, false);
    return attemptRows(waited.marks)[0].result;
  },
  rotateTop() {
    const state = step(turning(), 'P1', 'P2');
    assert.equal(state.marks[0].top, true); assert.equal(state.marks[0].zone, true);
    assert.equal(state.marks[0].moves[1].tick, 64); assert.equal(state.marks[0].path.length, 3);
    return `末拍登顶，耗 ${state.marks[0].effort}`;
  },
  rotateRecord() {
    const state = play(turning(), { kind: 'move', target: 'P1' });
    const saved = serialize(state);
    const far = { ...turningWall, holds: turningWall.holds.map(point => point.role === 'top'
      ? { ...point, positions: [null, null, { x: 40, y: 40 }] } : point) };
    assert.equal(options(far, replayFrame(state, 1).attempt).length, 0);
    assert.notDeepEqual(far.holds[2].positions[2], turningWall.holds[2].positions[2]);
    const back = restore(saved);
    assert.equal(back.events.length, state.events.length);
    assert.equal(back.marks.length, state.marks.length);
    assert.equal(replayFrame(back, 1).attempt.beat, 2);
    return '存档保留接触时刻与拍位';
  },
  rotateRest() {
    assert.equal(restGain(turningWall, turning().attempt), 0);
    const state = play(turning(), { kind: 'move', target: 'P1' });
    assert.equal(restGain(turningWall, state.attempt), 0);
    return '不可休息点不恢复';
  },
  rotateRestOnce() {
    const wall = rotatingWall('rest', '歇台', [
      { grip: 'jug', role: 'start', positions: [[0, 0]] },
      { grip: 'jug', positions: [[2, 2], [2, 2], [2, 2], [2, 2]], timing: { 1: [1, 64], 2: [1, 64], 3: [1, 64] } },
      { grip: 'edge', role: 'top', positions: [null, null, null, [3, 4]], timing: { 3: [64, 64] } },
    ], 0, 3);
    let state = play(openMatch([wall]), { kind: 'move', target: 'P1' });
    const before = state.attempt.beat;
    const rested = play(state, { kind: 'rest' });
    assert.equal(rested.attempt.beat, before + 1);
    assert.equal(rested.attempt.stamina, 12);
    assert.throws(() => play(rested, { kind: 'rest' }));
    state = step(rested, 'P2');
    assert.equal(state.marks[0].top, true);
    return `休息占一拍，同一岩点只可恢复一次，耗 ${state.marks[0].effort}`;
  },
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key, cases[key]()]))));
