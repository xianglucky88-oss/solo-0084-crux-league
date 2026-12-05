import { node } from './dom.js';
import { byId } from './dom.js';
import { competitors } from '../domain/turns.js';
import { standings } from '../domain/ranking.js';

export function showViewScores(marks) {
  const body = byId('view-scores');
  body.replaceChildren(...standings(marks).map(row => {
    const tr = node('tr', '');
    for (const cell of [row.rank, row.name, row.top, row.zone, row.topAttempts, row.zoneAttempts]) {
      tr.append(node('td', cell));
    }
    return tr;
  }));
}

function resultLine(result, athlete) {
  const outcome = result.top ? '登顶' : result.zone ? '已取区点' : '未取点';
  return `${competitors[athlete]}：${outcome}，停在 ${result.stoppedAt}，剩余握力 ${result.remaining}。${result.endReason}`;
}

export function showViewRounds(panel, wallRounds, onReplay) {
  panel.replaceChildren(...wallRounds.map((round, roundIndex) => {
    const block = node('div', '');
    block.append(node('h3', round.wallName));
    round.results.forEach((result, athlete) => block.append(node('p', resultLine(result, athlete))));
    const button = node('button', '逐步核对本场', { type: 'button' });
    button.onclick = () => onReplay(roundIndex);
    block.append(button);
    return block;
  }));
}

export function showViewReplay(container, frame, stepIndex, onClose) {
  container.hidden = false;
  const body = byId('view-replay-body');
  body.replaceChildren();
  body.append(node('h3', `${frame.wall.name} · 第 ${stepIndex}/${frame.maxSteps} 步`));
  frame.frame.forEach((step, athlete) => {
    const card = node('div', '');
    card.append(node('h4', competitors[athlete]));
    if (!step) {
      card.append(node('p', '该选手在此步之前已结束或尚无动作。'));
    } else {
      card.append(node('p', `位置 ${step.at} · 剩余握力 ${step.stamina} · ${step.zone ? '已过区点' : '未过区点'}`));
      card.append(node('p', step.detail));
      if (step.endReason) card.append(node('p', `终止原因：${step.endReason}`));
      card.append(node('p', `实际路径：${step.path.join(' → ')}`));
    }
    body.append(card);
  });
  byId('view-replay-close').onclick = () => { container.hidden = true; onClose(); };
}
