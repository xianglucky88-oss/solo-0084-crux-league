import { hold } from './holds.js';
import { moveCost } from './load.js';

export function effort(wall, path) {
  return path.slice(1).reduce((sum, id, index) => sum + moveCost(wall, hold(wall, path[index]), hold(wall, id)), 0);
}
