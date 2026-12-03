import { withinReach } from './reach.js';

export function connections(wall) {
  return wall.holds.flatMap(from => wall.holds.filter(to => withinReach(from, to)).map(to => ({ from, to })));
}
