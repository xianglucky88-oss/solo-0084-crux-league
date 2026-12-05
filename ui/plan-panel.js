import { node } from './dom.js';
import { describePlan, formatPlanScript } from '../domain/planner.js';

export function clearPlanOutput(panel) {
  panel.replaceChildren();
  panel.hidden = true;
}

// pure: planDualTop 的严格预算结果；rested: 纯移动走不通时的含休息备选；null 表示彻底走不通。
export function renderPlanOutput(panel, { pure = null, rested = null } = {}) {
  panel.replaceChildren();
  panel.hidden = false;
  if (pure) {
    panel.append(node('div', `最少再做 ${pure.moves} 个有效动作即可双手并握登顶（预计耗 ${pure.cost} 握力，剩余 ${pure.remaining}）。按下面顺序切换手别并点击岩点：`, { class: 'plan-title' }));
    for (const line of describePlan(pure)) panel.append(node('div', line, { class: 'plan-line' }));
    return;
  }
  if (rested) {
    panel.append(node('div', `当前剩余握力不足以连续完成；允许在可恢复点休息后，最少再做 ${rested.moves} 个移动（含 ${rested.rests.length} 次休息）。照着执行即可并握登顶：`, { class: 'plan-title' }));
    for (const line of formatPlanScript(rested)) panel.append(node('div', line, { class: 'plan-line' }));
    return;
  }
  panel.append(node('div', '按当前握持与剩余握力无法完成双手并握登顶。只触顶一手不是可行路线；可先休息、换线，或主动下墙结算已确认区点。', { class: 'plan-fail' }));
}
