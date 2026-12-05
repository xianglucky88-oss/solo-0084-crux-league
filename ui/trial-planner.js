import { node } from './dom.js';
import { recommendPlan } from '../domain/planner.js';
import { fernScenario } from '../domain/scenarios/fern-trial.js';
import { gripName } from '../domain/holds.js';

export function bindTrialPlanner(onAdopt) {
  const panel = node('section', '');
  panel.className = 'panel';
  panel.append(node('h2', '试攀清刷规划（蕨脊）'));
  const tip = node('p', '试攀结果不计入正式成绩；采纳后按实际抓握结算磨损和比赛成绩。');
  const planLine = node('p', '');
  const detail = node('div', '');
  const adopt = node('button', '采纳推荐安排', { type: 'button' });
  panel.append(tip, planLine, detail, adopt);

  function draw(canAdopt) {
    const recommendation = recommendPlan(fernScenario);
    const planText = recommendation.plan.length
      ? recommendation.plan.map(item => `第 ${item.gap + 1} 次出场前刷 ${item.target}`).join('；')
      : '不安排清刷';
    planLine.textContent = `推荐：${planText}；预计 ${recommendation.tops} 次登顶（共 ${fernScenario.appearances.length} 次出场）。`;
    detail.replaceChildren();
    const list = node('ol', '');
    for (const result of recommendation.results) {
      const head = `第 ${result.appearance} 次出场 · ${result.topped ? '登顶' : `止于 ${result.failure?.target ?? '休息'}（${result.failure?.reason ?? ''}）`}`;
      const line = node('li', head);
      const costs = node('ul', '');
      for (const step of result.steps) {
        if (step.kind !== 'move') continue;
        const grip = gripName[fernScenario.wall.holds.find(point => point.id === step.target).grip];
        costs.append(node('li', `${step.target} ${grip} · ${step.extraCost ? `基础 ${step.baseCost}＋磨损 ${step.extraCost} ＝ ` : ''}${step.cost} 握力`));
      }
      line.append(costs);
      list.append(line);
    }
    detail.append(list);
    adopt.disabled = !canAdopt;
    adopt.textContent = canAdopt ? '采纳推荐安排' : '比赛已开始，无法采纳';
    return recommendation;
  }

  adopt.onclick = () => {
    const recommendation = draw(true);
    onAdopt(recommendation.plan);
  };

  return { panel, refresh: draw };
}
