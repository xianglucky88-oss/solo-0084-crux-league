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
import { routeLines } from '../domain/route-lines.js';
import {
  openViewMatch, beginPlanning, editPlan, lockPlan, resumeHandoff,
  beginSecondPlanning, viewReplayFrame, advanceWall,
} from '../domain/view-match.js';
import { planMove, planRest, planDrop } from '../domain/view-plan.js';
import { judgePlan } from '../domain/view-judge.js';
import { serializeView, restoreView } from '../domain/view-record.js';

function step(match, ...ids) { return ids.reduce((state, target) => play(state, { kind: 'move', target }), match); }

// 观线赛辅助：某选手按动作序列排好走法并锁定。
function submitView(state, athlete, sequence) {
  let plan = state.plans[athlete];
  for (const item of sequence) {
    state = editPlan(state, athlete, (current, wall) =>
      item === 'rest' ? planRest(current) : item === 'drop' ? planDrop(current) : planMove(current, wall, item));
  }
  return lockPlan(state, athlete);
}

const cases = {
  schedule() { assert.equal(scheduleLength, 12); assert.equal(turn(0).athlete, 0); assert.equal(turn(4).athlete, 1); return turn(4).wall.name; },
  routes() { const wall = walls[0]; const edges = connections(wall); assert.equal(edges.length, 10); assert(edges.every(edge => edge.from.y < edge.to.y)); return edges.length; },
  reach() { const state = openMatch(); assert.deepEqual(options(walls[0], state.attempt).map(point => point.id), ['P1', 'P2']); assert.throws(() => step(state, 'P6')); return currentView(state).choices.length; },
  grip() { const state = step(openMatch(), 'P2', 'P4'); assert.equal(state.attempt.stamina, 8); return state.attempt.stamina; },
  rest() { const state = step(openMatch(), 'P1'); const rested = play(state, { kind: 'rest' }); assert.equal(rested.attempt.stamina, 12); assert.throws(() => play(rested, { kind: 'rest' })); return rested.attempt.rested; },
  zone() { const state = play(step(openMatch(), 'P1', 'P4'), { kind: 'drop' }); assert.equal(state.marks[0].zone, true); assert.equal(state.marks[0].top, false); return attemptRows(state.marks)[0].result; },
  top() { const state = step(openMatch(), 'P2', 'P4', 'P5', 'P6'); assert.equal(state.marks[0].top, true); assert.equal(state.index, 1); return state.marks[0].path; },
  ranking() { const state = step(play(openMatch(), { kind:'drop' }), 'P2', 'P4', 'P5', 'P6'); const scores = standings(state.marks); assert.equal(scores[0].athlete, 1); assert.equal(scores[0].top, 1); return scores; },
  records() { const state = step(openMatch(), 'P1', 'P4'); assert.deepEqual(restore(serialize(state)), state); assert.equal(replayFrame(state,1).attempt.at,'P1'); assert.throws(() => restore('{"format":"bad"}')); return state.events.length; },
  finish() { let state = openMatch(); for (let i = 0; i < scheduleLength; i++) state = play(state, { kind: 'drop' }); assert.equal(state.state, 'finished'); assert.throws(() => play(state, { kind: 'drop' })); return standings(state.marks).map(row => row.rank); },

  // 观线赛：蕨脊分叉墙，新增点 (4,6)=P7 的连线不标，通往顶点的右线保留。
  viewlines() {
    const fern = walls.find(wall => wall.id === 'fern');
    const marked = routeLines(fern);
    assert.equal(marked.length, 7);
    assert.equal(connections(fern).length, 10);
    assert(marked.every(edge => edge.from.id !== 'P7' && edge.to.id !== 'P7'));
    assert(marked.some(edge => edge.from.id === 'P5' && edge.to.id === 'P6'));
    const extra = fern.holds.find(point => point.x === 4 && point.y === 6);
    assert.equal(extra.id, 'P7');
    return { marked: marked.length, all: connections(fern).length };
  },

  // 第一人尝试抓未标线的新增点，在违规前保留区点；第二人合法休息后沿右线登顶。
  // 第一人交卷后关闭（序列化）并恢复，再锁定第二份。
  viewfork() {
    let state = openViewMatch();
    const fern = walls[0];
    state = beginPlanning(state);
    state = submitView(state, 0, ['P2', 'P4', 'P7']);
    assert.equal(state.phase, 'handoff');
    const first = state.results[0];
    assert.equal(first.attempt.zone, true);
    assert.equal(first.attempt.state, 'failed');
    assert.equal(first.stoppedAt, 'P4');
    assert(first.endReason.includes('不在本场标线内'));
    // 交接暂停时公开区为空，不透露第一人走法、失败原因或比分。
    assert.equal(state.wallRounds.length, 0);
    assert.deepEqual(state.plans[1], null);
    // 保存暂停的比赛并恢复：第一份走法仍锁定，不要求第一人重交。
    state = restoreView(serializeView(state));
    assert.equal(state.phase, 'handoff');
    assert.equal(state.results[0].locked, true);
    state = resumeHandoff(state);
    assert.equal(state.activeAthlete, 1);
    state = beginSecondPlanning(state);
    state = submitView(state, 1, ['P2', 'P4', 'rest', 'P5', 'P6']);
    // 两人都锁定后同一面墙两份成绩一并进入原顶区榜。
    assert.equal(state.wallRounds.length, 1);
    const published = state.wallRounds[0].results;
    assert.equal(published[1].state, 'topped');
    assert.equal(published[1].zone, true);
    assert.deepEqual(published[1].path, ['P0', 'P2', 'P4', 'P5', 'P6']);
    const board = standings(state.marks);
    assert.equal(board[0].athlete, 1);
    assert.equal(board[0].top, 1);
    assert.equal(board.find(row => row.athlete === 0).zone, 1);
    // 公开记录可逐步核对动作、剩余握力与终止原因。
    const frame = viewReplayFrame(state, 0, 3);
    assert.equal(frame.frame[0].at, 'P4');
    assert.equal(frame.frame[1].at, 'P4');
    const finalFrame = viewReplayFrame(state, 0, frame.maxSteps);
    assert(finalFrame.frame[0].endReason.includes('不在本场标线内'));
    assert.equal(finalFrame.frame[1].at, 'P6');
    assert.equal(finalFrame.frame[1].state, 'topped');
    return { first: first.stoppedAt, second: published[1].path, board: board.map(row => row.athlete) };
  },

  // 另开一场：第一人的违规换成在区点连续休息两次，仍在第二次休息处结束。
  viewdoublerest() {
    let state = openViewMatch();
    state = beginPlanning(state);
    state = submitView(state, 0, ['P2', 'P4', 'rest', 'rest']);
    const result = state.results[0];
    assert.equal(result.attempt.zone, true);
    assert.equal(result.attempt.state, 'failed');
    assert.equal(result.stoppedAt, 'P4');
    assert(result.endReason.includes('重复休息'));
    // 最后一个被采信的步骤就是第二次休息的违规裁定，路径不含违规动作。
    assert.deepEqual(result.attempt.path, ['P0', 'P2', 'P4']);
    assert.equal(result.steps.at(-1).legal, false);
    return { stoppedAt: result.stoppedAt, reason: result.endReason };
  },

  // 锁定后不能改走法或补看标线；走法用尽按已取得成绩结算。
  viewlock() {
    let state = openViewMatch();
    state = beginPlanning(state);
    state = submitView(state, 0, ['P2', 'P4', 'drop']);
    assert.equal(state.phase, 'handoff');
    assert.throws(() => editPlan(state, 0, current => planRest(current)));
    // 走法用尽（无下墙、无登顶、无违规）也正常结算，保留已取得区点。
    const exhausted = judgePlan(walls[0], { at: 'P4', actions: [{ kind: 'move', target: 'P2' }, { kind: 'move', target: 'P4' }] });
    assert.equal(exhausted.attempt.zone, true);
    assert.equal(exhausted.attempt.state, 'climbing');
    assert(exhausted.endReason.includes('走法用尽'));
    return exhausted.endReason;
  },

  // 整场观线赛三面墙完成后终场，记录可往返保存恢复。
  viewfull() {
    let state = openViewMatch();
    while (state.phase !== 'finished') {
      if (state.phase === 'handoff') state = resumeHandoff(state);
      else if (state.phase === 'review') { state = advanceWall(state); continue; }
      const athlete = state.activeAthlete;
      state = athlete === 1 ? beginSecondPlanning(state) : beginPlanning(state);
      state = submitView(state, athlete, ['drop']);
    }
    assert.equal(state.wallRounds.length, walls.length);
    assert.equal(state.marks.length, walls.length * 2);
    const revived = restoreView(serializeView(state));
    assert.equal(revived.phase, 'finished');
    assert.deepEqual(revived.marks.map(mark => mark.path), state.marks.map(mark => mark.path));
    assert.throws(() => restoreView('{"format":"bad"}'));
    return state.wallRounds.length;
  },
};

const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key, cases[key]()]))));
