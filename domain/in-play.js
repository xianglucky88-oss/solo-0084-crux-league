import { currentTurn, competitors } from './turns.js';
import { options } from './movement.js';
import { restGain } from './recovery.js';
import { gripName } from './holds.js';

function describe(choice) {
  if (!choice.window) return '';
  const when = choice.window.from === choice.window.to ? `${choice.window.to}` : `${choice.window.from}–${choice.window.to}`;
  return ` 接触时刻 ${when}，落点 (${choice.position.x}, ${choice.position.y})`;
}

export function currentView(match) {
  const current = currentTurn(match);
  if (!current) return { caption: '比赛结束', summary: '可下载整场记录，或重新开赛。' };
  const { wall, athlete, number } = current;
  const choices = options(wall, match.attempt).map(point => ({
    ...point, label: gripName[point.grip], hint: describe(point),
  }));
  const rotating = Boolean(wall.rotating);
  return { wall, caption: `${competitors[athlete]} · ${wall.name}`, choices,
    recovery: restGain(wall, match.attempt), allowWait: rotating,
    summary: `全场第 ${match.index + 1}/${match.walls.length * competitors.length * 2} 次出场，本站第 ${number} 次尝试`
      + (rotating ? ` · 下一动作第 ${match.attempt.beat} 拍 / 上限 ${wall.limit} 拍` : '') };
}
