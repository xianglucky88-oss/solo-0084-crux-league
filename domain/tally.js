import { walls } from './walls.js';
import { competitors } from './turns.js';
import { effort } from './path-summary.js';

export function attemptRows(marks) {
  return marks.map(mark => {
    const wall = walls.find(item => item.id === mark.wall);
    const totalEffort = typeof mark.effort === 'number'
      ? mark.effort
      : effort(wall, mark.path);
    let result;
    if (mark.top) result = mark.rules === 'two-hand' ? '双手并握登顶' : '登顶';
    else if (mark.zone) result = mark.rules === 'two-hand' ? '已确认区点' : '已取区点';
    else if (mark.oneHandTop) result = '单手触顶后下墙';
    else result = '未取点';
    return { ...mark, wallName: wall.name, athleteName: competitors[mark.athlete],
      effort: totalEffort, result };
  });
}
