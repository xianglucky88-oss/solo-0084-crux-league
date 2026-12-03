import { walls } from './walls.js';
import { competitors } from './turns.js';
import { effort } from './path-summary.js';

export function attemptRows(marks) {
  return marks.map(mark => ({ ...mark, wallName: walls.find(wall => wall.id === mark.wall).name,
    athleteName: competitors[mark.athlete], effort: effort(walls.find(wall => wall.id === mark.wall), mark.path),
    result: mark.top ? '登顶' : mark.zone ? '已取区点' : '未取点' }));
}
