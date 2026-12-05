import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footCheck } from '../tools/foot-check.js';
import { practiceWall } from '../domain/practice-wall.js';
import { openPractice, practicePlay } from '../domain/practice.js';
import { options } from '../domain/movement.js';
import { serializePractice, restorePractice } from '../domain/practice-record.js';
import { restoreAny, serialize } from '../domain/record.js';
import { openMatch, play } from '../domain/match.js';
import { walls } from '../domain/walls.js';
import { stepFoot, liftFoot } from '../domain/footwork.js';

test('题目给定的练习墙核对关系全部成立', () => {
  const summary = footCheck();
  assert.equal(summary.emptyFeet.R1Cost, 3);
  assert.equal(summary.emptyFeet.L1Cost, 3);
  assert.equal(summary.emptyFeet.R2Reachable, false);
  assert.equal(summary.stepped.stance, 'F0');
  assert.equal(summary.stepped.R1Cost, 2);
  assert.equal(summary.stepped.L1Cost, 3);
  assert.equal(summary.stepped.R2Reachable, true);
  assert.equal(summary.grabbedR2.hintCost, summary.grabbedR2.deducted);
  assert.equal(summary.grabbedR2.stance, null);
  assert.equal(summary.R3AfterGrabReachable, false);
  assert.deepEqual(summary.competitionUnchanged.reach, ['P1', 'P2']);
  assert.equal(summary.competitionUnchanged.gripStamina, 8);
});

test('踩脚与抬脚都不改变握力、路径和区点', () => {
  const session = openPractice();
  const stepped = practicePlay(session, { kind: 'foot', target: 'F0' });
  assert.equal(stepped.attempt.stamina, 12);
  assert.deepEqual(stepped.attempt.path, ['H0']);
  assert.equal(stepped.attempt.zone, false);
  const lifted = practicePlay(stepped, { kind: 'unfoot' });
  assert.equal(lifted.attempt.stamina, 12);
  assert.equal(lifted.attempt.stance, null);
});

test('抓新点后撑不住原脚点时，后续按无支撑判断', () => {
  let session = openPractice();
  session = practicePlay(session, { kind: 'foot', target: 'F0' });
  session = practicePlay(session, { kind: 'move', target: 'R2' });
  assert.equal(session.attempt.at, 'R2');
  assert.equal(session.attempt.stance, null);
  assert.deepEqual(options(practiceWall, session.attempt).map(o => o.id), ['R1']);
  assert.throws(() => practicePlay(session, { kind: 'move', target: 'R3' }));
});

test('踩稳后存档重开复现站姿与可执行动作', () => {
  let session = openPractice();
  session = practicePlay(session, { kind: 'foot', target: 'F0' });
  const restored = restorePractice(serializePractice(session));
  assert.deepEqual(restored.attempt, session.attempt);
  const ids = s => options(practiceWall, s.attempt).map(o => [o.id, o.cost, o.assisted]);
  assert.deepEqual(ids(restored), ids(session));
});

test('未启用脚点的比赛拒绝脚点动作且原规则不变', () => {
  const match = openMatch();
  assert.throws(() => play(match, { kind: 'foot', target: 'F0' }), /未启用脚点/);
  assert.throws(() => stepFoot(practiceWall, openPractice().attempt, 'H0'), /不是脚点/);
  assert.throws(() => liftFoot(match.attempt), /没有踩稳的脚点/);
  assert.deepEqual(options(walls[0], match.attempt).map(o => o.id), ['P1', 'P2']);
});

test('非法练习记录被拒绝', () => {
  assert.throws(() => restorePractice('{"format":"crux-league-1"}'), /练习记录版本不受支持/);
  assert.throws(() => restorePractice('not-json'), /有效的 JSON/);
  assert.throws(() => restorePractice(JSON.stringify({ format: 'crux-practice-1', events: [] })), /对应的岩壁不存在/);
});

test('统一加载入口按格式还原比赛或练习会话', () => {
  let match = openMatch();
  match = play(match, { kind: 'move', target: 'P1' });
  match = play(match, { kind: 'move', target: 'P4' });
  const matchRestored = restoreAny(serialize(match));
  assert.equal(matchRestored.kind, 'match');
  assert.deepEqual(matchRestored.match, match);

  let practice = openPractice();
  practice = practicePlay(practice, { kind: 'foot', target: 'F0' });
  const practiceRestored = restoreAny(serializePractice(practice));
  assert.equal(practiceRestored.kind, 'practice');
  assert.deepEqual(practiceRestored.session.attempt, practice.attempt);
  assert.throws(() => restoreAny('{"format":"unknown"}'), /记录版本不受支持/);
});
