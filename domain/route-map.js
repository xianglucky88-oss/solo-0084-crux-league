import { withinReach } from './reach.js';

export function connections(wall) {
  if (wall.rotating) return [];
  return wall.holds.flatMap(from => wall.holds.filter(to => withinReach(from, to)).map(to => ({ from, to })));
}
