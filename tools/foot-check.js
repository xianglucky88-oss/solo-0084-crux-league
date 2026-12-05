import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { practiceWall } from '../domain/practice-wall.js';
import { openPractice, practicePlay } from '../domain/practice.js';
import { options } from '../domain/movement.js';
import { serializePractice, restorePractice } from '../domain/practice-record.js';
import { openMatch, play } from '../domain/match.js';
import { walls } from '../domain/walls.js';

// 与题目核对场景一一对应的验收检查；任一关系不成立都会抛错并使进程非零退出。
export function footCheck() {
  const wall = practiceWall;
  const at = attempt => Object.fromEntries(options(wall, attempt).map(choice => [choice.id, choice]));

  // —— 空脚基线：H0=(0,2) ——
  const empty = openPractice(wall);
  assert.equal(empty.attempt.at, 'H0');
  assert.equal(empty.attempt.stance, null);
  const base = at(empty.attempt);
  assert.ok(base.R1, '空脚时 (2,4) 应在向上可触范围内');
  assert.ok(base.L1, '空脚时 (-2,4) 应在向上可触范围内');
  assert.equal(base.R1.cost, 3, '空脚 R1：薄边 2 + 跨度超 2.8 加 1 = 3');
  assert.equal(base.L1.cost, 3, '空脚 L1 与 R1 同坐标跨度，耗力同为 3');
  assert.equal(base.R1.assisted, false);
  assert.equal(base.L1.assisted, false);
  assert.equal(base.R2, undefined, '空脚时 (3.2,3.2) 距离 3.418 > 3.25，应不可达');
  assert.equal(base.R3, undefined);

  // —— 踩上 F0=(-0.8,0.7)：不耗握力、不改路径、不拿区点/顶点 ——
  const stepped = practicePlay(empty, { kind: 'foot', target: 'F0' });
  assert.deepEqual(stepped.attempt.stance, { footId: 'F0' });
  assert.equal(stepped.attempt.stamina, 12, '踩脚不能消耗握力');
  assert.equal(stepped.attempt.zone, false, '踩脚不能取得区点');
  assert.deepEqual(stepped.attempt.path, ['H0'], '踩脚不是手点移动，不进手点路径');
  assert.equal(stepped.attempt.state, 'climbing');

  // —— 抬脚同样不增减握力 ——
  const lifted = practicePlay(stepped, { kind: 'unfoot' });
  assert.equal(lifted.attempt.stance, null);
  assert.equal(lifted.attempt.stamina, 12, '抬脚不能增加握力');
  assert.equal(at(lifted.attempt).R1.cost, 3, '抬脚后回到空脚耗力');

  // 重新踩稳，作为存档与后续出手的起点。
  const stable = practicePlay(lifted, { kind: 'foot', target: 'F0' });
  assert.deepEqual(stable.attempt.stance, { footId: 'F0' });

  // —— 踩稳后的方向性效果 ——
  const aided = at(stable.attempt);
  assert.ok(aided.R1, '踩脚后右侧 R1 仍可达');
  assert.ok(aided.L1, '踩脚后左侧 L1 仍可达');
  assert.ok(aided.R2, '踩脚后 (3.2,3.2) 应由够不到变为够得到');
  assert.equal(aided.R1.cost, 2, '右侧第一个普通点应比空脚省力（3 -> 2）');
  assert.ok(aided.R1.cost < base.R1.cost, 'R1 耗力严格小于空脚');
  assert.equal(aided.L1.cost, base.L1.cost, '左侧 (-2,4) 维持原耗力 3');
  assert.equal(aided.L1.assisted, false, '左脚点的向右借力不得作用到左侧');
  assert.equal(aided.R1.assisted, true, 'R1 位于借力方向，应标记为借力');
  assert.equal(aided.R2.assisted, true, 'R2 位于借力方向，应标记为借力');

  // —— 提示、实际动作、扣力三者一致：按提示的 R2 耗力执行 ——
  const r2Hint = aided.R2;
  const grabbed = practicePlay(stable, { kind: 'move', target: 'R2' });
  assert.equal(grabbed.attempt.at, 'R2');
  assert.equal(grabbed.attempt.stamina, 12 - r2Hint.cost, '实际扣除握力必须等于落点提示耗力');
  assert.deepEqual(grabbed.attempt.path, ['H0', 'R2']);
  assert.equal(grabbed.attempt.zone, false, '普通点不产生区点');

  // —— 抓到 R2=(3.2,3.2) 后，F0 距离 4.717 超出支撑范围 3.0：站姿失效 ——
  assert.equal(grabbed.attempt.stance, null, '身体已撑不住原脚点，站姿必须清除');
  const afterGrab = at(grabbed.attempt);
  assert.equal(afterGrab.R3, undefined, '不能再借同一个脚点够到 (6.5,4.4)');
  assert.throws(() => practicePlay(grabbed, { kind: 'move', target: 'R3' }), /可触范围/, '越距移动必须被拒绝且不写入动作');
  assert.equal(grabbed.attempt.stamina, 12 - r2Hint.cost, '被拒绝的动作不得扣握力');

  // —— 踩稳后存档重开：复现同一站姿与同一组可执行动作/耗力 ——
  const archive = serializePractice(stable);
  const restored = restorePractice(archive);
  assert.deepEqual(restored.attempt, stable.attempt, '存档重开后站姿与握力等状态一致');
  assert.deepEqual(restored.events, stable.events, '事件序列一致（含踩脚事件）');
  const snapshot = session => options(wall, session.attempt)
    .map(choice => [choice.id, choice.cost, choice.assisted, choice.reachable]);
  assert.deepEqual(snapshot(restored), snapshot(stable), '重开后的落点提示、耗力与可执行性一致');
  assert.equal(at(restored.attempt).R2 !== undefined, true, '重开后 (3.2,3.2) 仍可抓');

  // 完整序列存档（踩脚 + 抓 R2）重放后，R3 依旧不可借脚到达。
  const fullArchive = serializePractice(grabbed);
  const restoredFull = restorePractice(fullArchive);
  assert.equal(restoredFull.attempt.stance, null);
  assert.equal(at(restoredFull.attempt).R3, undefined);

  // —— 未启用脚点的比赛：原规则逐格不变 ——
  const match = openMatch();
  assert.deepEqual(options(walls[0], match.attempt).map(point => point.id), ['P1', 'P2']);
  let gripMatch = openMatch();
  for (const target of ['P2', 'P4']) gripMatch = play(gripMatch, { kind: 'move', target });
  assert.equal(gripMatch.attempt.stamina, 8, '首壁 P0->P2->P4 后握力剩余八格（原规则）');
  assert.throws(() => play(openMatch(), { kind: 'foot', target: 'F0' }), /未启用脚点/, '比赛岩壁不能执行踩脚');

  return {
    wall: wall.id,
    emptyFeet: { R1Cost: base.R1.cost, L1Cost: base.L1.cost, R2Reachable: Boolean(base.R2) },
    stepped: {
      stance: stable.attempt.stance.footId,
      stamina: stable.attempt.stamina,
      R1Cost: aided.R1.cost, R1Assisted: aided.R1.assisted,
      L1Cost: aided.L1.cost, L1Assisted: aided.L1.assisted,
      R2Cost: aided.R2.cost, R2Reachable: Boolean(aided.R2),
    },
    grabbedR2: { hintCost: r2Hint.cost, deducted: 12 - grabbed.attempt.stamina, stamina: grabbed.attempt.stamina, stance: grabbed.attempt.stance },
    R3AfterGrabReachable: Boolean(afterGrab.R3),
    saveRestore: 'stance and choices reproduced',
    competitionUnchanged: { reach: ['P1', 'P2'], gripStamina: gripMatch.attempt.stamina },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(footCheck(), null, 2));
}
