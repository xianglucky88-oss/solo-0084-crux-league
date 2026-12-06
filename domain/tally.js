import { walls } from './walls.js';
import { competitors } from './turns.js';
import { effort } from './path-summary.js';

export function attemptRows(marks, wallSet = walls) {
  return marks.map(mark => {
    const wall = wallSet.find(value => value.id === mark.wall);
    const beatCost = Number.isInteger(mark.effort) ? mark.effort : effort(wall, mark.path);
    return { ...mark, wallName: wall.name, athleteName: competitors[mark.athlete], effort: beatCost,
      result: mark.top ? '登顶' : mark.zone ? '已取区点' : '未取点' };
  });
}
