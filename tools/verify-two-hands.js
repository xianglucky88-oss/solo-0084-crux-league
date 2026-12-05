import assert from 'node:assert/strict';
import { walls } from '../domain/walls.js';
import { openMatchV2, playV2 } from '../domain/two-hand-match.js';
import { startTwoHandAttempt } from '../domain/two-hand-attempt.js';
import { moveHand } from '../domain/two-hand-movement.js';
import { planDualTop, planDualTopWithRests, describePlan } from '../domain/planner.js';
import { handChoices } from '../domain/two-hand-movement.js';
import { serialize, restore } from '../domain/record.js';
import { replayFrame } from '../domain/replay-frame.js';
import { connections } from '../domain/route-map.js';
import { standings } from '../domain/ranking.js';
import { turn } from '../domain/turns.js';

let passed = 0;
function check(name, fn) {
  try { fn(); passed += 1; console.log(`  ok - ${name}`); }
  catch (error) { console.error(`  FAIL - ${name}\n    ${error.message}`); process.exitCode = 1; }
}
function v2(match, ...actions) { return actions.reduce((state, action) => playV2(state, action), match); }
const fern = walls[0];
const L = (target) => ({ kind: 'move', hand: 'L', target });
const R = (target) => ({ kind: 'move', hand: 'R', target });

// 首壁完整脚本：左手沿 P1/P4/P5/P6 先触顶，休息后右手沿同一走廊并握登顶。
const canonical = [
  L('P1'), L('P4'), { kind: 'rest', hand: 'L' }, L('P5'), L('P6'),
  R('P1'), { kind: 'rest', hand: 'R' }, R('P4'), R('P5'), R('P6'),
];

console.log('双手控制规则验证');

check('墙面数据：顶点全部允许并握，首壁仍为七条向上连边，回握边指定 P6-P5', () => {
  for (const wall of walls) assert.equal(wall.holds.find(h => h.role === 'top').dual, true);
  assert.equal(connections(fern).length, 7);
  assert.equal(fern.returnEdge.from, 'P6');
  assert.equal(fern.returnEdge.to, 'P5');
  for (const wall of walls) assert.ok(wall.returnEdge.to);
});

check('开局：双手都在起点 P0，握力十二格', () => {
  const attempt = startTwoHandAttempt(fern, 1);
  assert.deepEqual(attempt.hands, { L: 'P0', R: 'P0' });
  assert.equal(attempt.stamina, 12);
  assert.equal(attempt.state, 'climbing');
});

check('移动必须明确手别，非法手别被拒绝且不写入', () => {
  const m = openMatchV2();
  assert.throws(() => playV2(m, { kind: 'move', target: 'P1' }), /必须明确是左手还是右手/);
  assert.throws(() => playV2(m, { kind: 'move', hand: 'X', target: 'P1' }), /必须明确/);
  assert.equal(m.attempt.hands.L, 'P0');
  assert.equal(m.events.length, 0);
});

check('可达性从移动手正在握住的位置计算；首手可选 P1、P2', () => {
  const m = openMatchV2();
  // 左手从 P0 的选项与旧规则一致。
  assert.deepEqual(handChoices(fern, m.attempt, 'L').map(p => p.id), ['P1', 'P2']);
  // 右手先到 P3 后，P3 没有任何向上可达点（距离从 P3 算，而非 P0）。
  const stranded = v2(openMatchV2(), R('P1'), R('P3'));
  assert.deepEqual(handChoices(fern, stranded.attempt, 'R').map(p => p.id), []);
});

check('移动过程中另一只手留在原点', () => {
  const m = v2(openMatchV2(), L('P1'));
  assert.equal(m.attempt.hands.L, 'P1');
  assert.equal(m.attempt.hands.R, 'P0');
});

check('非并握点不能同时放两只手：L 在 P5 时 R 移入 P5 被拒绝', () => {
  const m = v2(openMatchV2(), L('P1'), L('P4'), L('P5'), R('P1'), R('P4'));
  assert.equal(m.attempt.hands.L, 'P5');
  assert.equal(m.attempt.hands.R, 'P4');
  assert.equal(fern.holds.find(h => h.id === 'P5').dual, false);
  assert.throws(() => playV2(m, R('P5')), /不允许并握/);
  assert.equal(m.attempt.hands.R, 'P4');
  assert.equal(m.events.length, 5); // 被拒绝的动作不写入事件
});

check('允许并握的点（P4）可以同时放两只手', () => {
  assert.equal(fern.holds.find(h => h.id === 'P4').dual, true);
  const m = v2(openMatchV2(), L('P1'), L('P4'), R('P1'), R('P4'));
  assert.deepEqual(m.attempt.hands, { L: 'P4', R: 'P4' });
  assert.equal(m.attempt.state, 'climbing');
});

const m5 = v2(openMatchV2(), ...canonical.slice(0, 5));
check('只触顶一手不结算：停在 topOne，不产生成绩、不换人', () => {
  assert.equal(m5.attempt.state, 'topOne');
  assert.equal(m5.attempt.topHand, 'L');
  assert.deepEqual(m5.attempt.hands, { L: 'P6', R: 'P0' });
  assert.equal(m5.attempt.stamina, 6);
  assert.equal(m5.marks.length, 0);
  assert.equal(m5.index, 0);
  assert.equal(m5.state, 'ongoing');
});

check('第二只手并握顶点才自动交分换人，成绩为双手登顶', () => {
  const mFull = v2(openMatchV2(), ...canonical);
  assert.equal(mFull.state, 'ongoing'); // 赛事本身仍在进行，只是当前尝试已交分
  assert.equal(mFull.index, 1);
  assert.equal(mFull.marks.length, 1);
  const mark = mFull.marks[0];
  assert.equal(mark.top, true);
  assert.equal(mark.zone, true);
  assert.equal(mark.rules, 'two-hand');
  assert.deepEqual(mark.zones, ['P4']);
  assert.equal(mark.effort, 18);
  const scores = standings(mFull.marks);
  assert.equal(scores.find(s => s.athlete === 0).top, 1);
  // 交分后新尝试属于 turn(1)：青石/赭石交替为 赭石 在首壁第 1 次。
  assert.equal(turn(1).athlete, 1);
  assert.equal(mFull.attempt.number, 1);
});

check('先触顶的手可沿墙面指定回握边退回，且只能走该边', () => {
  const back = playV2(m5, L('P5'));
  assert.equal(back.attempt.state, 'climbing');
  assert.equal(back.attempt.topHand, null);
  assert.equal(back.attempt.hands.L, 'P5');
  assert.equal(back.attempt.stamina, 2); // P6->P5 按消耗公式为 4
  assert.throws(() => playV2(m5, L('P4')), /回握边|可触范围/);
  // 非先触顶的手不能使用回握边（R 在 P0，P0->P5 本就不合法）。
  assert.throws(() => moveHand(fern, m5.attempt, { kind: 'move', hand: 'R', target: 'P5' }), /可触范围/);
});

check('回退后可再次触顶（状态机回到 topOne）', () => {
  const topState = { ...startTwoHandAttempt(fern, 1), state: 'topOne', topHand: 'L',
    hands: { L: 'P6', R: 'P0' }, stamina: 12 };
  const back = moveHand(fern, topState, { kind: 'move', hand: 'L', target: 'P5' });
  assert.equal(back.state, 'climbing');
  assert.equal(back.topHand, null);
  assert.equal(back.stamina, 8); // 回退消耗 4
  const again = moveHand(fern, back, { kind: 'move', hand: 'L', target: 'P6' });
  assert.equal(again.state, 'topOne');
  assert.equal(again.topHand, 'L');
  assert.equal(again.stamina, 5); // P5->P6 消耗 3
});

check('握力不足时动作不写入', () => {
  assert.throws(() => v2(m5, L('P5'), L('P6')), /握力不足/);
  const still = playV2(m5, L('P5'));
  assert.equal(still.attempt.stamina, 2);
  assert.throws(() => playV2(still, L('P6')), /握力不足/);
  assert.equal(still.attempt.hands.L, 'P5');
});

check('主动下墙只结算已确认区点：topOne 下墙记区不记顶，并换人开新尝试', () => {
  const dropped = playV2(m5, { kind: 'drop' });
  assert.equal(dropped.index, 1);
  assert.equal(dropped.marks.length, 1);
  const mark = dropped.marks[0];
  assert.equal(mark.top, false);
  assert.equal(mark.zone, true);
  assert.equal(mark.oneHandTop, true);
  assert.deepEqual(mark.zones, ['P4']);
  // 交分后已轮换到下一选手的全新尝试（旧尝试不可再动作）。
  assert.equal(dropped.attempt.number, 1);
  assert.deepEqual(dropped.attempt.hands, { L: 'P0', R: 'P0' });
  assert.equal(turn(dropped.index).athlete, 1);
});

check('十二次尝试全部交分后赛事结束，拒绝继续动作', () => {
  let finished = openMatchV2();
  for (let i = 0; i < 12; i++) finished = playV2(finished, { kind: 'drop' });
  assert.equal(finished.state, 'finished');
  assert.equal(finished.marks.length, 12);
  assert.throws(() => playV2(finished, { kind: 'drop' }), /比赛已经结束/);
  assert.throws(() => playV2(finished, L('P1')), /比赛已经结束/);
});

check('未取区点直接下墙：区点与登顶都不记', () => {
  const dropped = playV2(openMatchV2(), { kind: 'drop' });
  assert.equal(dropped.marks[0].zone, false);
  assert.equal(dropped.marks[0].top, false);
  assert.equal(dropped.marks[0].oneHandTop, false);
});

check('赛中存档->读回：精确重现只触顶一手的那一刻', () => {
  const text = serialize(m5);
  assert.match(text, /crux-league-2/);
  const restored = restore(text);
  assert.deepEqual(restored, m5);
  assert.equal(restored.attempt.state, 'topOne');
  assert.equal(restored.attempt.topHand, 'L');
  assert.deepEqual(restored.attempt.hands, { L: 'P6', R: 'P0' });
});

check('读回的只触顶时刻可以继续比赛', () => {
  const restored = restore(serialize(m5));
  const continued = playV2(restored, R('P1'));
  assert.equal(continued.attempt.state, 'topOne');
  assert.deepEqual(continued.attempt.hands, { L: 'P6', R: 'P1' });
  assert.equal(continued.events.length, 6);
});

check('逐步复盘：停在触顶那一步是 topOne，前一步仍在攀爬', () => {
  const atTop = replayFrame(m5, 5);
  assert.deepEqual(atTop.attempt.hands, m5.attempt.hands);
  assert.equal(atTop.attempt.state, 'topOne');
  const before = replayFrame(m5, 4);
  assert.equal(before.attempt.state, 'climbing');
  assert.equal(before.attempt.hands.L, 'P5');
  const first = replayFrame(m5, 1);
  assert.equal(first.attempt.hands.L, 'P1');
  assert.throws(() => replayFrame(m5, 99), /复盘位置/);
});

check('旧版单手记录按当时规则读回：P2-P4-P5-P6 即登顶换人', () => {
  const legacy = JSON.stringify({ format: 'crux-league-1', events: [
    { kind: 'move', target: 'P2' }, { kind: 'move', target: 'P4' },
    { kind: 'move', target: 'P5' }, { kind: 'move', target: 'P6' } ] });
  const old = restore(legacy);
  assert.equal(old.rules, undefined);
  assert.equal(old.marks[0].top, true);
  assert.equal(old.marks[0].zone, true);
  assert.equal(old.index, 1);
  assert.equal(old.attempt.at, 'P0'); // turn(1) 仍是首壁，新尝试起点 P0
  assert.equal(old.attempt.hands, undefined);
  assert.throws(() => restore('{"format":"crux-league-9"}'), /记录版本不受支持/);
  assert.throws(() => restore('not json'), /有效的 JSON/);
});

// 规划器使用的“右手已在 P1、握力 8”状态 =  canonical 前 7 步之后。
const mPlan = v2(openMatchV2(), ...canonical.slice(0, 7));
check('规划器：当前握持与剩余握力下最少 3 个有效动作并握登顶，并给出可走法', () => {
  assert.equal(mPlan.attempt.state, 'topOne');
  assert.deepEqual(mPlan.attempt.hands, { L: 'P6', R: 'P1' });
  assert.equal(mPlan.attempt.stamina, 8);
  const plan = planDualTop(fern, mPlan.attempt);
  assert.ok(plan, '应得到可行走法');
  assert.equal(plan.moves, 3);
  assert.deepEqual(plan.steps.map(s => [s.hand, s.target]), [['R', 'P4'], ['R', 'P5'], ['R', 'P6']]);
  assert.equal(plan.cost, 8);
  assert.equal(plan.remaining, 0);
  assert.ok(describePlan(plan)[0].includes('右手 P1 → P4'));
  // 照着走：用规划步骤驱动真实比赛，必须并握登顶交分。
  let run = mPlan;
  for (const step of plan.steps) run = playV2(run, { kind: 'move', hand: step.hand, target: step.target });
  assert.equal(run.marks[0].top, true);
  assert.equal(run.index, mPlan.index + 1);
});

check('规划器：握力不足时走不通返回 null，绝不把只触顶一手当作路线', () => {
  const plan = planDualTop(fern, m5.attempt); // R@P0 余 6，L 独顶
  assert.equal(plan, null);
  // 即便允许搜索两手，也不存在在 6 格预算内让 R 到顶的序列。
  const stranded = v2(openMatchV2(), R('P1'), R('P3'));
  assert.equal(planDualTop(fern, stranded.attempt), null);
});

check('带休息规划：全新尝试最少 8 个移动（含两次休息），脚本可直接照走登顶', () => {
  const plan = planDualTopWithRests(fern, startTwoHandAttempt(fern, 1));
  assert.ok(plan);
  assert.equal(plan.moves, 8);
  assert.ok(plan.rests.length >= 2);
  let run = openMatchV2();
  for (const entry of plan.script) {
    run = entry.type === 'rest'
      ? playV2(run, { kind: 'rest', hand: entry.hand })
      : playV2(run, { kind: 'move', hand: entry.hand, target: entry.target });
  }
  assert.equal(run.marks[0].top, true);
  assert.equal(run.marks[0].rules, 'two-hand');
});

check('休息规则：同一岩点不能重复休息，非大把手不可休息', () => {
  const m = v2(openMatchV2(), L('P1'));
  const rested = playV2(m, { kind: 'rest', hand: 'L' }); // P1 当时 11 格 -> 回 1 格到 12
  assert.equal(rested.attempt.stamina, 12);
  assert.throws(() => playV2(rested, { kind: 'rest', hand: 'L' }), /无法恢复/);
  const atPinch = v2(openMatchV2(), L('P1'), L('P4'), L('P5')); // L@P5 pinch
  assert.throws(() => playV2(atPinch, { kind: 'rest', hand: 'L' }), /无法恢复/);
});

console.log(`\n${passed} 组断言通过。`);
if (process.exitCode) process.exit(process.exitCode);
