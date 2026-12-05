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
import { footCheck } from './foot-check.js';

function step(match, ...ids) { return ids.reduce((state, target) => play(state, { kind: 'move', target }), match); }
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
  foot() { return footCheck(); },
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key,cases[key]()]))));
