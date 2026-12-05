import { hold } from './holds.js';
import { withinReach } from './reach.js';
import { moveCost } from './load.js';
import { restGain } from './recovery.js';
import { capacity } from './load.js';
import { isMarkedLine } from './route-lines.js';

// 裁判在选手锁定走法后，按本场标线与原跨距、握力、休息规则逐步裁定。
// 第一处不合规动作或登顶立即结束本次尝试；已实际取得的区点保留，余下动作不计。
export function judgePlan(wall, plan) {
  const origin = wall.holds.find(point => point.role === 'start');
  const attempt = { number: 1, at: origin.id, stamina: capacity, zone: false, rested: [], path: [origin.id], state: 'climbing' };
  const steps = [];
  let endReason = '走法用尽，按已取得的成绩结算。';

  for (const action of plan.actions) {
    if (attempt.state !== 'climbing') break;
    if (action.kind === 'drop') {
      attempt.state = 'dropped';
      endReason = '选手下墙交分，尝试结束。';
      steps.push({ ...snapshot(attempt), legal: true, detail: '下墙交分' });
      break;
    }
    if (action.kind === 'rest') {
      const gain = restGain(wall, attempt);
      if (!gain) {
        attempt.state = 'failed';
        endReason = `在 ${attempt.at} 的休息不合规：非大把手、起点或重复休息，本次尝试终止。`;
        steps.push({ ...snapshot(attempt), legal: false, detail: endReason });
        break;
      }
      attempt.stamina += gain;
      attempt.rested = [...attempt.rested, attempt.at];
      steps.push({ ...snapshot(attempt), legal: true, detail: `在 ${attempt.at} 休息，恢复 ${gain} 格握力` });
      continue;
    }
    if (action.kind === 'move') {
      const target = findPoint(wall, action.target);
      const from = hold(wall, attempt.at);
      if (!target) {
        attempt.state = 'failed';
        endReason = `目标 ${action.target} 不在当前岩壁上，本次尝试终止。`;
        steps.push({ ...snapshot(attempt), legal: false, detail: endReason });
        break;
      }
      if (!withinReach(from, target)) {
        attempt.state = 'failed';
        endReason = `从 ${from.id} 到 ${target.id} 向下或超出跨距，本次尝试终止。`;
        steps.push({ ...snapshot(attempt), legal: false, detail: endReason });
        break;
      }
      if (!isMarkedLine(wall, from.id, target.id)) {
        attempt.state = 'failed';
        endReason = `从 ${from.id} 到 ${target.id} 的连线不在本场标线内，本次尝试终止。`;
        steps.push({ ...snapshot(attempt), legal: false, detail: endReason });
        break;
      }
      const cost = moveCost(wall, from, target);
      if (cost > attempt.stamina) {
        attempt.state = 'failed';
        endReason = `抓 ${target.id} 需要 ${cost} 格握力，剩余 ${attempt.stamina} 格不足，本次尝试终止。`;
        steps.push({ ...snapshot(attempt), legal: false, detail: endReason });
        break;
      }
      attempt.at = target.id;
      attempt.stamina -= cost;
      attempt.zone = attempt.zone || target.role === 'zone';
      attempt.path = [...attempt.path, target.id];
      if (target.role === 'top') {
        attempt.state = 'topped';
        endReason = '成功登顶，尝试结束。';
      }
      steps.push({ ...snapshot(attempt), legal: true, detail: `抓 ${target.id}，消耗 ${cost} 格握力` });
      if (attempt.state === 'topped') break;
      continue;
    }
    attempt.state = 'failed';
    endReason = '走法包含未知动作，本次尝试终止。';
    steps.push({ ...snapshot(attempt), legal: false, detail: endReason });
    break;
  }

  return { attempt, steps, endReason, stoppedAt: attempt.at, remaining: attempt.stamina };
}

function findPoint(wall, id) {
  return wall.holds.find(point => point.id === id) ?? null;
}

function snapshot(attempt) {
  return { at: attempt.at, stamina: attempt.stamina, zone: attempt.zone,
    path: [...attempt.path], rested: [...attempt.rested], state: attempt.state };
}
