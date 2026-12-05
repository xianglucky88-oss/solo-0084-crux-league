import { node, byId } from './dom.js';
import { gripName } from '../domain/holds.js';

// 填报阶段看不到可达提示与握力消耗：按钮只列出编号与抓握类型。
export function showPlanMoves(panel, wall, plan, onPick) {
  panel.replaceChildren(...wall.holds
    .filter(point => point.id !== plan.at)
    .map(point => {
      const name = point.role === 'top' ? `${point.id} 顶点`
        : point.role === 'zone' ? `${point.id} 区点`
        : `${point.id} ${gripName[point.grip] ?? ''}`.trim();
      const button = node('button', name, { type: 'button' });
      button.onclick = () => onPick(point.id);
      return button;
    }));
}

export function showPlanActions(panel, plan) {
  byId('view-plan-list').replaceChildren(...plan.actions.map((action, index) => {
    const text = action.kind === 'move' ? `${index + 1}. 抓 ${action.target}`
      : action.kind === 'rest' ? `${index + 1}. 休息`
      : `${index + 1}. 下墙交分`;
    return node('li', text);
  }));
  byId('view-position').textContent = `当前停在 ${plan.at}，已排 ${plan.actions.length} 个动作`;
}
