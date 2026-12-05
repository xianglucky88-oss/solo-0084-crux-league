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
import { analyze, auditActions, solveRoute, shortestRouteToTop } from '../domain/publish.js';
import { forkWall, studioSamples, loadSample, setHoldGrip, moveHold, cloneWall } from '../domain/studio.js';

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
  publish() {
    // 一面分叉练习墙：左侧四跳直上是动作最少路线，右侧绕经 P6 大把手休息点。
    const wall = cloneWall(forkWall);
    const shortest = shortestRouteToTop(wall);
    assert.deepEqual(shortest.path, ['P0', 'P1', 'P2', 'P3', 'P4']);
    assert.equal(shortest.moves, 4);
    assert.ok(shortest.effort > 12, '最少动作路线的总耗力应超过上限握力 12');
    const shortAudit = auditActions(wall, 12, shortest.actions);
    assert.equal(shortAudit.ok, false);
    assert.match(shortAudit.error, /握力不足/);

    // 发布检查：给出最低起攀握力和一条可照走的绕道路线。
    const report = analyze(wall);
    assert.equal(report.publishable, true);
    assert.equal(report.minGrip, 9);
    assert.deepEqual(report.route.path, ['P0', 'P5', 'P6', 'P7', 'P8', 'P4']);
    const restAt = report.route.actions.findIndex(action => action.kind === 'rest');
    assert.ok(restAt > 0);
    assert.equal(report.route.actions[restAt - 1].target, 'P6', '休息必须发生在可休息的 P6 大把手上');
    assert.equal(report.audit.ok, true);
    assert.equal(report.audit.topped, true);
    assert.ok(report.audit.stamina >= 0, '检查路线实玩重放不得出现负握力');
    const trace = report.audit.steps.map(step => ({ at: step.at, stamina: step.stamina }));
    assert.ok(trace.every(step => step.stamina >= 0));

    // 一致性：每个候选起攀握力下，检查器给出的路线都必须能被同一套实玩引擎走完。
    const feasibleGrips = [];
    for (let grip = 1; grip <= 12; grip += 1) {
      const found = solveRoute(wall, grip);
      if (!found) continue;
      const audited = auditActions(wall, grip, found.actions);
      assert.ok(audited.ok && audited.topped && audited.stamina >= 0, `握力 ${grip} 的检查路线与试攀引擎不一致`);
      feasibleGrips.push(grip);
    }
    assert.equal(feasibleGrips[0], 9);

    // 把唯一休息点 P6 换成薄边（不可休息）：发布结论必须翻转。
    const changed = setHoldGrip(cloneWall(forkWall), 'P6', 'edge');
    const changedReport = analyze(changed);
    assert.equal(changedReport.publishable, false);
    assert.equal(changedReport.minGrip, null);
    const topBlocker = changedReport.diagnostics.blockers.find(blocker => blocker.holdId === 'P4');
    assert.ok(topBlocker);
    assert.equal(topBlocker.kind, 'insufficient-grip', '几何够得到但握力不够应分类为抓不住');
    assert.equal(changed.holds.find(point => point.id === 'P6').grip, 'edge', '未通过时编辑稿必须保留');

    // 把顶点移到可触范围之外：下一处应分类为“够不到”。
    const gapped = moveHold(cloneWall(forkWall), 'P4', 3, 12);
    const gappedReport = analyze(gapped);
    assert.equal(gappedReport.publishable, false);
    const gapBlocker = gappedReport.diagnostics.blockers.find(blocker => blocker.holdId === 'P4');
    assert.ok(gapBlocker);
    assert.equal(gapBlocker.kind, 'out-of-reach', '距离超上限应分类为够不到');

    // 所有可载入布线台的样本（含三面比赛墙副本与三种坡度）都必须给出可重放路线。
    const sampleChecks = studioSamples.map(sample => {
      const sampleWall = loadSample(sample.id);
      const sampleReport = analyze(sampleWall);
      if (sampleReport.route) {
        assert.ok(sampleReport.audit.ok && sampleReport.audit.topped && sampleReport.audit.stamina >= 0,
          `样本 ${sample.id} 的检查路线与试攀引擎不一致`);
      }
      return { id: sample.id, publishable: sampleReport.publishable, minGrip: sampleReport.minGrip };
    });

    return {
      ceiling: report.ceiling,
      shortest: { path: shortest.path, moves: shortest.moves, effort: shortest.effort,
        atCeiling: { reaches: shortAudit.failedAt, staminaLeft: shortAudit.stamina, blockedBy: 'grip' } },
      publish: { minGrip: report.minGrip, route: report.route.path, restStep: restAt + 1,
        replayFinalStamina: report.audit.stamina, trace },
      afterRestHoldChanged: { grip: 'edge', publishable: changedReport.publishable, minGrip: changedReport.minGrip,
        topBlocker: topBlocker.kind, topMessage: topBlocker.message,
        highestReachable: changedReport.diagnostics.highestReachable.slice(0, 3).map(point => `${point.id}@y${point.y}(${point.bestStamina})`) },
      afterTopMovedAway: { publishable: gappedReport.publishable, topBlocker: gapBlocker.kind, message: gapBlocker.message },
      consistency: { feasibleGrips, allRoutesReplayClean: true },
      sampleChecks,
    };
  },
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key,cases[key]()]))));
