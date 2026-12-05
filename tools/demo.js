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
import { fernScenario } from '../domain/scenarios/fern-trial.js';
import { simulateTrial } from '../domain/trial.js';
import { recommendPlan, enumeratePlans, adoptPlan } from '../domain/planner.js';
import { holdCount } from '../domain/wear.js';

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
  wear() {
    const state = openMatch({ wearConfig: fernScenario.wearConfig });
    const first = options(walls[0], state.attempt, state.wearConfig, state.wear).find(point => point.id === 'P1');
    assert.equal(first.cost, 1);
    let after = play(state, { kind: 'move', target: 'P1' });
    assert.equal(holdCount(after.wear, 'fern', 'P1'), 1);
    const again = options(walls[0], after.attempt, after.wearConfig, after.wear).find(point => point.id === 'P4');
    assert.equal(again.extraCost, 0);
    after = play(after, { kind: 'drop' });
    // 换人不归零；不同墙面同编号岩点各自计数。
    assert.equal(holdCount(after.wear, 'fern', 'P1'), 1);
    assert.equal(holdCount(after.wear, 'chalk', 'P1'), 0);
    // 失败动作不累计：P4 当前握力不足时抛出且计数不变。
    const before = holdCount(after.wear, 'fern', 'P4');
    assert.throws(() => play(after, { kind: 'move', target: 'P4' }));
    assert.equal(holdCount(after.wear, 'fern', 'P4'), before);
    return { jugCount: holdCount(after.wear, 'fern', 'P1'), chalkCount: holdCount(after.wear, 'chalk', 'P1') };
  },
  fern() {
    const all = enumeratePlans(fernScenario);
    assert.equal(all.length, 3);
    const noBrush = simulateTrial(fernScenario, []);
    assert.deepEqual(noBrush.results.map(result => result.topped), [true, false, true, false]);
    assert.equal(noBrush.tops, 2);
    // 大把手门槛那次按原耗力，第二次抓要加收 12，第 2 次出场直接在 P1 力竭。
    assert.equal(noBrush.results[0].steps.find(step => step.target === 'P1').cost, 1);
    assert.equal(noBrush.results[1].failure.target, 'P1');
    const brushedJug = simulateTrial(fernScenario, [{ gap: 1, target: 'P1' }]);
    assert.equal(brushedJug.results[1].steps.find(step => step.target === 'P1').cost, 1);
    assert.equal(brushedJug.results[1].steps.find(step => step.target === 'P1').extraCost, 0);
    // 区点抓过两次后额外耗三点：第 3 次出场是第 2 次抓 P4（仍原耗力），第 4 次出场起加收 3。
    assert.equal(noBrush.results[2].steps.find(step => step.target === 'P4').extraCost, 0);
    assert.equal(noBrush.results[3].steps.find(step => step.target === 'P4').extraCost, 3);
    assert.equal(noBrush.results[3].failure.target, 'P6');
    const handleFirst = simulateTrial(fernScenario, [{ gap: 1, target: 'P1' }]);
    const zoneFourth = simulateTrial(fernScenario, [{ gap: 3, target: 'P4' }]);
    assert.equal(handleFirst.tops, 2);
    assert.deepEqual(handleFirst.results.map(result => result.topped), [true, true, false, false]);
    assert.equal(zoneFourth.tops, 3);
    assert.deepEqual(zoneFourth.results.map(result => result.topped), [true, false, true, true]);
    const best = recommendPlan(fernScenario);
    assert.deepEqual(best.plan, [{ gap: 3, target: 'P4' }]);
    assert.equal(best.tops, 3);
    // 采纳只能在开赛前。
    const adopted = adoptPlan(openMatch({ wearConfig: fernScenario.wearConfig, policy: fernScenario.policy }), best.plan, fernScenario);
    assert.deepEqual(adopted.adoptedPlan, best.plan);
    return { recommendation: best.plan, tops: best.tops, candidates: all.length };
  },
  brushing() {
    let state = openMatch({ wearConfig: fernScenario.wearConfig, policy: fernScenario.policy });
    // 第一个间隙没有清刷窗口。
    assert.throws(() => play(state, { kind: 'brush', target: 'P1' }));
    state = play(state, { kind: 'move', target: 'P1' });
    state = play(state, { kind: 'drop' });
    // 第二次出场前允许刷大把手。
    state = play(state, { kind: 'brush', target: 'P1' });
    assert.equal(holdCount(state.wear, 'fern', 'P1'), 0);
    assert.equal(state.events.filter(event => event.kind === 'brush').length, 1);
    // 全场只能刷一次：第四次前的窗口被上限拒绝。
    for (let i = 1; i < 4; i++) {
      state = play(state, { kind: 'drop' });
    }
    assert.throws(() => play(state, { kind: 'brush', target: 'P4' }));
    // 保存与逐步复盘：换人两侧可核对清刷已经发生。
    const saved = serialize(state);
    const restored = restore(saved);
    assert.deepEqual(restored.events, state.events);
    assert.deepEqual(restored.wear, state.wear);
    // 复盘停在清刷前一帧（换人刚完成）：清刷尚未发生。
    const beforeBrush = replayFrame(state, 2);
    assert.equal(beforeBrush.events.filter(event => event.kind === 'brush').length, 0);
    assert.equal(holdCount(beforeBrush.wear, 'fern', 'P1'), 1);
    // 再向前一帧：清刷已执行，计数清零，恢复到该位置后间隙已过、不能再刷。
    const afterBrush = replayFrame(state, 3);
    assert.equal(afterBrush.events.filter(event => event.kind === 'brush').length, 1);
    assert.equal(holdCount(afterBrush.wear, 'fern', 'P1'), 0);
    assert.throws(() => play(afterBrush, { kind: 'brush', target: 'P1' }));
    return { brushes: 1, restoredEvents: restored.events.length };
  },
  legacy() {
    const oldRecord = JSON.stringify({ format: 'crux-league-1', events: [{ kind: 'move', target: 'P2' }, { kind: 'move', target: 'P4' }], standings: [] });
    const restored = restore(oldRecord);
    assert.equal(restored.legacy, true);
    assert.equal(restored.attempt.stamina, 8);
    assert.throws(() => play(restored, { kind: 'brush', target: 'P1' }));
    return { legacy: restored.legacy, stamina: restored.attempt.stamina };
  },
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key,cases[key]()]))));
