import { turn, competitors, scheduleLength } from './turns.js';
import { gripName } from './holds.js';
import { options } from './movement.js';
import { restGain } from './recovery.js';

export function currentView(match) {
  const current = turn(match.index);
  if (!current) return { caption: '比赛结束', summary: '可下载整场记录，或重新开赛。' };
  const { wall, athlete, number } = current;
  const choices = options(wall, match.attempt).map(point => ({ ...point, label: gripName[point.grip] }));
  return { wall, caption: `${competitors[athlete]} · ${wall.name}`, choices, recovery: restGain(wall, match.attempt),
    summary: `全场第 ${match.index + 1}/${scheduleLength} 次出场，本站第 ${number} 次尝试` };
}
